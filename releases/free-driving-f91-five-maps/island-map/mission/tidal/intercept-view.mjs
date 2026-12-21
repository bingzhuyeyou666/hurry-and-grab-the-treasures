import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import barrier from './interaction-assets/float-barrier.glb';
import lantern from './interaction-assets/pulse-lantern.glb';
import {HAZARD} from './intercept.mjs';
import {interceptRead,propMotion} from './intercept-presentation.mjs';
import {previewTag} from './rival-inset.mjs';

const NAME={barrier:'横梁浮障',pulse:'低光缓流灯'};
const COLORS={barrier:0xf5e2b2,pulse:0xc4edff};
function billboard(kind,side){
 const c=document.createElement('canvas');c.width=448;c.height=112;
 const g=c.getContext('2d'),kin=kind==='barrier'?'╫':'◇',color='#'+COLORS[kind].toString(16);
 g.fillStyle='#071725ef';g.roundRect(4,4,440,104,14);g.fill();
 g.strokeStyle=color;g.lineWidth=5;g.stroke();
 g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';
 g.font='700 43px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';
 g.fillText(side<0?kin+' '+NAME[kind]+'  右绕':kin+' '+NAME[kind]+'  左绕',224,58,417);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 const label=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false,depthTest:true,transparent:true,toneMapped:false,fog:false}));
 label.scale.set(6.55,1.64,1);label.position.y=1.92;return label;
}
function stencil(geometry,kind,y){
 const m=new T.Mesh(geometry.rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:COLORS[kind],transparent:true,opacity:.8,
  side:T.DoubleSide,depthWrite:false,toneMapped:false}));
 m.position.y=y;m.renderOrder=4;return m;
}
function arrow(t,dir,col){
 const a=new T.Shape();a.moveTo(-.55*dir,.26);a.lineTo(.15*dir,.26);a.lineTo(.15*dir,.56);a.lineTo(.79*dir,0);
 a.lineTo(.15*dir,-.56);a.lineTo(.15*dir,-.26);a.lineTo(-.55*dir,-.26);a.closePath();
 const mark=stencil(new T.ShapeGeometry(a),t,.11);mark.material.color.setHex(col);return mark;
}
export async function interceptView(scene){
 const loader=new GLTFLoader();
 const rows=await Promise.all([['barrier',barrier],['pulse',lantern]].map(async ([kind,src])=>{
  const g=(await loader.parseAsync(embeddedBytes(src),'')).scene;
  for(const id of ['WarningAnchor','SpawnWaterline','VisualRoot'])if(!g.getObjectByName(id))throw Error(NAME[kind]+' 缺约定锚点 '+id);
  return [kind,g]
 }));
 const root=new T.Group(),ghost=new T.Group(),marks=new T.Group(),wake=new T.Group();
 const castText=document.createElement('canvas');castText.width=288;castText.height=72;
 const context=castText.getContext('2d');context.fillStyle='#0a1c2df4';context.roundRect(4,5,280,61,11);context.fill();
 context.strokeStyle='#f6e5bb';context.lineWidth=3;context.stroke();
 context.font='bold 32px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';context.textAlign='center';context.textBaseline='middle';
 context.fillStyle='#fffaf0';context.fillText('对手在放浮具',144,35,253);
 const castTexture=new T.CanvasTexture(castText);castTexture.colorSpace=T.SRGBColorSpace;
 const castLabel=new T.Sprite(new T.SpriteMaterial({map:castTexture,depthWrite:false,depthTest:true,transparent:true,toneMapped:false,fog:false}));
 castLabel.scale.set(8.6,2.15,1);
 const wakeGeo=()=>new T.RingGeometry(.43,.50,28,1,Math.PI*.98,Math.PI*1.04);
 const wakeA=stencil(wakeGeo(),'pulse',0),wakeB=stencil(wakeGeo(),'barrier',.002);
 wakeA.material.color.setHex(0xb9eaf5);wakeB.material.color.setHex(0xe2f2f0);
 wakeA.material.opacity=.65;wakeB.material.opacity=.34;
 wakeA.rotation.z=Math.PI;wakeB.rotation.z=Math.PI;
 wakeB.position.z=-.55;wakeB.scale.set(1.25,1,.77);wake.add(wakeA,wakeB);
 root.name='Tidal intercept models, one hazard per try';root.visible=false;scene.add(root);root.add(ghost,marks,wake,castLabel);
 const things=Object.fromEntries(rows);let active=null;
 for(const [kind,p] of rows){p.name=kind==='barrier'?'Float barrier original GLB':'Pulse lantern original GLB';p.visible=false;ghost.add(p);}
 previewTag(ghost);
 const markers={};
 for(const kind of Object.keys(things)){
  for(const side of [-1,1]){
   const g=new T.Group(),tag=billboard(kind,side),outlines=new T.Group();
   g.visible=false;marks.add(g);g.add(tag,outlines);
   if(kind==='pulse')outlines.add(stencil(new T.RingGeometry(HAZARD.pulse.radius-.074,HAZARD.pulse.radius,44),kind,.07));
   else{
    const thick=.066,w=HAZARD.barrier.halfX*2+.072,l=HAZARD.barrier.halfZ*2+.10;
    for(const z of [-l*.5,l*.5]){const edge=stencil(new T.PlaneGeometry(w,thick),kind,.075);edge.position.z=z;outlines.add(edge);}
    for(const x of [-w*.5,w*.5]){const edge=stencil(new T.PlaneGeometry(thick,l),kind,.075);edge.position.x=x;outlines.add(edge);}
   }
   const hint=arrow(kind,-side,0xf5faff);hint.position.set(-side*2.05,.13,1.55);outlines.add(hint);
   markers[kind+side]={g,tag,outlines};
  }
 }
 let state={shown:false};
 const p0=new T.Vector3(),p1=new T.Vector3(),fallback=new T.Vector3();
 function update(r,_clock,reduce,handoff=null,act=null){
  const k=interceptRead(r,reduce),show=!!k;
  root.visible=show;
  if(!show){state={shown:false};return}
  const {h:{kind,side},warning,station,phase}=k,b=things[kind],mark=markers[kind+side];
  if(active!==kind+side){
   for(const o of Object.values(things))o.visible=false;
   for(const o of Object.values(markers))o.g.visible=false;
   b.visible=true;mark.g.visible=true;active=kind+side;
  }
  marks.position.set(station.x,.035,station.z);
  marks.rotation.y=station.yaw;
  // Existing forecast outlines are fixed to the real contact station the entire time.
  // The model has one continuous presentation, never two collidable objects.
  const f=handoff?.launch||fallback.set(k.handoff.x,.45,-k.handoff.s);
  const m=phase==='carried'&&!handoff?.showHeld?null:propMotion(p0,k,f,handoff?.hand,handoff?.previewScale);
  ghost.visible=!!m;
  if(m){ghost.position.copy(p0);ghost.rotation.set(0,m.heading,0);ghost.scale.setScalar(m.scale);}
  castLabel.visible=!!(act&&!act.end&&warning&&!reduce);
  if(castLabel.visible)castLabel.position.set(act.boat[0],act.boat[1]+2.86,act.boat[2]);
  wake.visible=!!(m?.wet&&warning&&!reduce);
  if(wake.visible){wake.position.set(p0.x,.052,p0.z+.20);wake.rotation.y=m.heading;}
  mark.tag.visible=true;mark.outlines.scale.setScalar(1);
  p1.set(station.x,station.y,station.z);
  state={shown:true,phase:k.h.phase,kind,model:b.name,lead:m?p0.distanceTo(p1):0,side,station:p1.toArray(),
   anchor:!!b.getObjectByName('WarningAnchor'),visibleModel:ghost.visible,quiet:reduce,act:phase,leadModel:m?p0.toArray():null,
   ghostCount:m?1:0,scale:m?.scale??null,source:warning&&!reduce?f.toArray():null,token:k.h.serial,arrow:-side,worldLabel:castLabel.visible};
 }
 return {update,snapshot:()=>state};
}
