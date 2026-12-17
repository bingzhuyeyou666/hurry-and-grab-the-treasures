import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import barrier from './interaction-assets/float-barrier.glb';
import lantern from './interaction-assets/pulse-lantern.glb';
import {interceptState,HAZARD} from './intercept.mjs';
import {point,target,ease} from './routes.mjs';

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
 const root=new T.Group(),ghost=new T.Group(),marks=new T.Group();
 root.name='Tidal intercept models, one hazard per try';root.visible=false;scene.add(root);root.add(ghost,marks);
 const things=Object.fromEntries(rows);let active=null;
 for(const [kind,p] of rows){p.name=kind==='barrier'?'Float barrier original GLB':'Pulse lantern original GLB';p.visible=false;ghost.add(p);}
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
 const p0=new T.Vector3(),p1=new T.Vector3();
 function update(r,clock,reduce){
  const h=interceptState(r),show=r.stage==='sea'&&(h?.phase==='warning'||h?.phase==='live');
  root.visible=show;
  if(!show){state={shown:false};return}
  const {kind,side}=h,b=things[kind],mark=markers[kind+side];
  if(active!==kind+side){
   for(const o of Object.values(things))o.visible=false;
   for(const o of Object.values(markers))o.g.visible=false;
   b.visible=true;mark.g.visible=true;active=kind+side;
  }
  marks.position.set(h.x,.035,-h.s);
  marks.rotation.y=point('ocean',h.s).yaw;
  const f=target(r.t),u=h.phase==='live'||reduce?1:ease((h.focus-.08)/.80);
  p0.set(f.x,.43,-f.s);p1.set(h.x,.036,-h.s);
  ghost.position.copy(p0).lerp(p1,u);
  if(!reduce)ghost.position.y+=.36*Math.sin(Math.PI*u)+.024*Math.sin(clock*4.2);
  ghost.rotation.set(0,point('ocean',h.s).yaw,0);
  ghost.visible=h.phase==='live'||reduce||h.focus>.09;
  mark.tag.visible=true;
  // Same shape in low motion. This is not a flash, damage, or explosion.
  mark.outlines.scale.setScalar(h.phase==='warning'&&!reduce?1.085-.085*u:1);
  state={shown:true,phase:h.phase,kind,model:b.name,lead:ghost.position.distanceTo(p1),side,
   anchor:!!b.getObjectByName('WarningAnchor'),visibleModel:ghost.visible,quiet:reduce};
 }
 return {update,snapshot:()=>state};
}
