import {terrainMaterial} from '../../render/cinematic.mjs';
import {makeRoadReceiver58} from './pickup-light-r58.mjs'
import {tunnelRoof,columnKnee} from './tunnel-structure.mjs'
import {buildHarborWorks} from './harbor-works.mjs'
import {banks} from '../relief/banks.mjs';
import * as T from 'three'
import {V,clamp,ease,deck,POLAR_RUNWAY_SLAB,POLAR_AIRPORT_SHEDS,width,point,rings,solids,rampY,course,anchor,tunnel,lantern} from './routes.mjs'
import {observePolarLookback} from './lookback.mjs'
import {polarWaterGlyphs} from './visual-water-glyphs.mjs'
import {environment} from './environment.mjs'
import {buildGround} from './terrain.mjs'
import {meshHeight as ground} from './terrain-data.mjs'
import asphaltSrc from './assets/asphalt_02.jpg'
const v=(...p)=>new T.Vector3(...p),UP=v(0,1,0),P=Math.PI
const graphite=0x273249,steel=0x60768c,snow=0xc9d6e1,light=0xffdc99,blue=0x9eddff,green=0x57e0c3
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.82,...o})
const lit=new Map(),glow=c=>lit.get(c)??(lit.set(c,new T.MeshBasicMaterial({color:c})),lit.get(c));
const shape={b:new T.BoxGeometry(1,1,1),f:new T.ConeGeometry(.52,1,6),d:new T.DodecahedronGeometry(.5),c:new T.CylinderGeometry(.5,.5,1,14),k:new T.CylinderGeometry(.28,.58,1,10)}
export function instanced(scene){
 const groups=new Map,M=new T.Matrix4,Q=new T.Quaternion,material=mat(0xffffff);
 const add=(key,color,p,size,rot)=>{
  const tag=key+'_'+Math.floor(p.x/125)+'_'+Math.floor(p.z/134)
  if(!groups.has(tag))groups.set(tag,{key,items:[]})
  const q=typeof rot==='number'?Q.setFromAxisAngle(UP,rot):rot||Q.identity()
  groups.get(tag).items.push([M.compose(p,q,size).clone(),color])
 };
 const box=(c,x,y,s,w,h,d,yaw=0)=>add('b',c,v(x,y,-s),v(w,h,d),yaw)
 return {add,box,flush(){
  for(const {key,items} of groups.values()){
   const m=new T.InstancedMesh(shape[key],terrainMaterial(material,'road'),items.length);
   items.forEach(([q,c],i)=>{m.setMatrixAt(i,q);m.setColorAt(i,new T.Color(c))});scene.add(m)
  }
 }}
}
function cube(root,p,size,c,yaw=0){
 const m=new T.Mesh(shape.b,typeof c==='number'?glow(c):c);m.position.copy(p);m.scale.copy(size);m.rotation.y=yaw;root.add(m);return m
}
function line(root,a,b,w,c){
 const m=new T.Mesh(shape.b,glow(c)),d=b.clone().sub(a);m.scale.set(w,d.length()+w*.62,w);m.position.copy(a).addScaledVector(d,.5);
 m.quaternion.setFromUnitVectors(UP,d.normalize());root.add(m);return m
}
function sign(text,color=light,width=3.5){
 const c=document.createElement('canvas');c.width=512;c.height=136;const ctx=c.getContext('2d'),hex='#'+color.toString(16).padStart(6,'0');
 ctx.fillStyle='#071a2dec';ctx.roundRect(4,4,504,128,17);ctx.fill();ctx.strokeStyle=hex;ctx.lineWidth=5;ctx.stroke()
 ctx.fillStyle=hex;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 53px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';ctx.fillText(text,256,69,470);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sp.scale.set(width,width*.27,1);return sp
}
function gate(scene,mark,falseLight=false){
 const q=point('air',mark.s,falseLight?mark.decoy:mark.lane,mark.h),root=new T.Group()
 root.position.set(q.x,q.y,q.z);root.rotation.y=q.yaw;scene.add(root)
 const outline=mark.shape==='diamond'?[[0,2.97],[3.54,0],[0,-2.97],[-3.54,0]]:mark.shape==='bars'?[[-3.27,2.63],[3.27,2.63],[3.27,-2.57],[-3.27,-2.57]]:[[-3.14,2.60],[3.14,2.60],[3.14,-2.60],[-3.14,-2.60]];
 const c=falseLight?0xdca27d:0xbceaff
 outline.forEach((p,i)=>{
  const e=outline[(i+1)%outline.length],a=v(...p,0),b=v(...e,0)
  if(falseLight){
   line(root,a,a.clone().lerp(b,.35),.082,c);line(root,a.clone().lerp(b,.65),b,.082,c)
  }else{
   line(root,a,b,.166,c);cube(root,a,v(.23,.23,.24),0xfff9db)
  }
 })
 if(mark.shape==='bars'&&!falseLight)for(let a of [-.47,.47])line(root,v(a,2.34,0),v(a,1.42,0),.121,light)
 const label=sign(falseLight?'× 假频':mark.name,c,falseLight?3.10:4.1);label.position.set(0,3.63,0);root.add(label)
 return root
}
import {POLAR_B2} from './polar-free-pickup.mjs'
import {POLAR_STRIP} from './polar-world-flight.mjs'
const colorRock=terrainMaterial(mat(0x32455b),'stone'),whiteStone=terrainMaterial(mat(0xb5cddd),'snow'),coral=mat(0xcd715a)
function staticBatch(parent){
 const groups=new Map()
 for(const o of [...parent.children]){
  if(!o.isMesh||!o.material)continue
  const key=o.geometry.id+'_'+o.material.id
  if(!groups.has(key))groups.set(key,[])
  o.updateMatrix();groups.get(key).push(o)
 }
 for(const set of groups.values()){
  if(set.length<2)continue
  const n=new T.InstancedMesh(set[0].geometry,set[0].material,set.length)
  set.forEach((o,i)=>{n.setMatrixAt(i,o.matrix);parent.remove(o)})
  parent.add(n)
 }
}
export async function buildWorld(scene){
 const shoreMist=banks(scene,'polar'),weather=environment(scene),i=instanced(scene),{box,add,flush}=i
 const lampRoad=makeRoadReceiver58();
 const frozen=new T.Group();scene.add(frozen);const railMat=lampRoad.patch(mat(0x9fb4c7)),roofMat=mat(0x6e8096,{vertexColors:true}),columnMat=mat(0x727e8d);
 const tex=await new T.TextureLoader().loadAsync(asphaltSrc);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 const road=deck(),g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(road.position,3));g.setAttribute('uv',new T.BufferAttribute(road.uv,2));g.setIndex(new T.BufferAttribute(road.index,1));g.computeVertexNormals()
 scene.add(new T.Mesh(g,terrainMaterial(lampRoad.patch(mat(0x889fb8,{map:tex})),'road')));
 await buildGround(scene,i)
 // Runway and both handoff decks meet the actual existing route and animation anchors.
 box(steel,...POLAR_RUNWAY_SLAB);box(graphite,0,25.5,-38,21,.51,77)
 const p=POLAR_STRIP;for(const x of [-p.parkX,p.parkX])box(0x4cdfbc,x,p.y+.024,-(p.park0+p.park1)*.5,.070,.016,p.park1-p.park0);
 for(const z of [p.park0,p.park1])box(0x4cdfbc,0,p.y+.024,-z,p.parkX*2,.016,.070);
 for(let s=-69;s<0;s+=4)for(let side of [-1,1]){
  cube(frozen,v(side*8.36,26.65,-s),v(.144,.13,.172),s<-14?blue:green)
  box(0xd7e4e6,side*.0,26.605,s,.125,.022,1.85)
 }
 for(const {body} of POLAR_AIRPORT_SHEDS){
  const [x,,station]=body;
  box(0x36445d,...body)
  box(0x9db8cc,x,29.01,station,7.9,.21,13.4)
  for(let j=-1;j<=1;j++)cube(frozen,v(x+j*1.34,27.53,39-Math.sign(x)*7),v(.91,.42,.04),light)
 }
 const apron=sign('05　灯湾空港',light,6.8);apron.position.set(0,29.32,54);scene.add(apron)
 for(const mark of rings){gate(scene,mark);gate(scene,mark,true)}
 for(const [id,from,to] of [['scenic',0,course.scenic[1]],['switchback',29,course.switchback[1]-19]]){
  for(let d=from;d<to;d+=3.2){
   const p=point(id,d),a=glyphBox(p,v(.083,.012,1.28),id==='switchback'?0xd7be92:0xd9e2ec);frozen.add(a)
   for(const side of [-1,1]){
    const p=point(id,d,side*(width(id,d)-.18))
    frozen.add(glyphBox(p,v(.039,.009,2.7),id==='switchback'?0x7ee1d3:0xe4eaff))
    if(Math.round(d/3.2)%3===0)
     cube(frozen,v(p.x,p.y+.18,p.z),v(.08,.31,.09),id==='switchback'?0x83d7c7:light,p.yaw)
   }
  }
 }
 const roof = new T.Mesh(tunnelRoof(solids.filter(p=>p.type==='roof')),roofMat);
 roof.name='极夜灯湾 · 两端倒角的实体顶梁';frozen.add(roof);
 for(const o of solids){
  const {center:c,half:h}=o
  if(o.type==='rail'||o.type==='roof'||o.type==='column'){
   if(o.type!=='roof'){
    const m=cube(frozen,v(c.x,c.y,c.z),v(h.x*2,h.y*2,h.z*2),o.type==='column'?columnMat:railMat,o.yaw);
    m.rotation.order='YXZ';m.rotation.x=o.pitch;
   }
   if(o.type==='column'){
    cube(frozen,v(c.x,c.y+.35,c.z),v(.28,.078,.29),light,o.yaw)
    const knee=columnKnee(o,roof),strut=cube(frozen,knee.at,knee.size,columnMat);
    strut.quaternion.copy(knee.rotation);
   }
   if(o.type==='roof'){
    const bar=cube(frozen,v(c.x,c.y-.28,c.z),v(4.72,.024,.081),light,o.yaw);bar.rotation.x=o.pitch
   }
  }else if(o.type==='float'){
   const m=cube(frozen,v(c.x,c.y,c.z),v(h.x*2,h.y*2,h.z*2),coral,o.yaw);
   for(let s of [-1,1])cube(frozen,v(c.x+s*.53*h.x,c.y+h.y+.035,c.z),v(.19,.09,2*h.z*.82),light,o.yaw)
  }else{
   cube(frozen,v(c.x,c.y,c.z),v(h.x*2,h.y*2,h.z*2),o.type==='slat'?light:whiteStone,o.yaw)
  }
 }
 for(const [id,d,text] of [['scenic',26,'2　常亮隧道'],['switchback',32,'1　扫灯近路']]){
  const a=point(id,d,id==='scenic'?5.7:-5.4),b=sign(text,id==='scenic'?light:green,3.0);b.position.set(a.x,a.y+1.45,a.z);scene.add(b)
 }
 const portal=point('scenic',tunnel.from,5.0),shelter=sign('▰　常亮',light,2.45);shelter.position.set(portal.x,portal.y+2.12,portal.z);scene.add(shelter)
 const anch=point('switchback',anchor.s,anchor.lane)
 const disc=new T.Mesh(new T.RingGeometry(.75,.95,4),glow(green));disc.rotation.x=-P/2;disc.rotation.z=P/4;disc.position.set(anch.x,anch.y+.055,anch.z);scene.add(disc)
 const claim=sign('□　锚点 +6s',light,3.30);claim.position.set(anch.x-2.7,anch.y+1.62,anch.z);scene.add(claim)
 const tower=v(-69,Math.max(10,ground(-69,70)),-70)
 function towerMesh(r1,r2,h,y,color){
  const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,12),mat(color));m.position.copy(tower).add(v(0,y,0));scene.add(m)
 }
 towerMesh(1.42,2.36,12,6,0xbdd2e2);towerMesh(1.66,1.66,1.18,9,0x425777)
 towerMesh(2.43,2.34,.35,12.10,0x5d7090);towerMesh(1.45,1.6,2.16,13.36,0xc27d54)
 for(let j=0;j<12;j++){
  const th=j*P/6,p=tower.clone().add(v(Math.cos(th)*1.55,13.45,Math.sin(th)*1.55));
  cube(frozen,p,v(.30,1.6,.19),0xffc779,th)
 }
 towerMesh(.12,2.1,1.89,15.1,0x4d5372)
 const beam=new T.Mesh(new T.ConeGeometry(6.6,40,32,1,true).translate(0,-20,0),new T.MeshBasicMaterial({color:0xffd999,transparent:true,opacity:.106,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));beam.position.copy(tower).add(v(0,13.5,0));scene.add(beam)
 const beaconAt=v(anch.x,anch.y+1.0,anch.z);
 for(let s=132;s<=152;s+=.5){
  const y=s<=140?V:rampY(s)
  if(s>139&&s<150)box(s%2?steel:graphite,0,y-.10,s,3.44,.18,.49)
  for(let side of [-1,1])if(s%2===0)cube(frozen,v(side*1.79,y+.13,-s),v(.18,.27,.18),s<143?light:blue);
 }
 const dock=POLAR_B2;for(const x of [-dock.x,dock.x])box(0x4cdfbc,x,V+.022,(dock.back+dock.front)*.5,.065,.015,dock.front-dock.back);
 for(const s of [dock.back,dock.front])box(0x4cdfbc,0,V+.022,s,dock.x*2,.015,.065);
 buildHarborWorks(scene);
 for(const [id,shape,d] of [['quiet','○ 防波稳线',25],['rapid','△ 外水快线',47]]){
  const a=point(id,d,id==='quiet'?-3.4:3.4),p=sign(shape,id==='quiet'?blue:light,5.20)
  p.position.set(a.x,2.35,a.z);scene.add(p);box(steel,a.x,.24,-a.z,1.6,.6,1.56)
 }
 for(let k=0;k<72;k++){
  const i=k%2?1:-1,s=193+(k%36)*11.8,x=i*(65+Math.sin(k*9.7)*17)+7*Math.cos(k*9.1),y=.65+.4*Math.cos(k*6.42)
  add('d',k%4===0?0xa5bdd4:0x809bb9,v(x,y,-s),v(3+(k%3)*2,1.4+y,3.3+(k%4)*.78),k*.7)
 }
 flush();staticBatch(frozen);
 const real=signalsSprites(scene),lampFx=new T.PointLight(0xffc47f,8.2,17,2);lampFx.position.copy(tower).add(v(0,13.5,0));scene.add(lampFx)
 const axis=v(0,1,0),down=v(0,-1,0);
 let opticalExclusions=[];
 const update=(cam,player,r,clock,quiet,quality,_reduce,lastImage)=>{
  opticalExclusions=[...real.signs,...lastImage?.opticalExclusions??[]];
  lampRoad.update(lastImage?.pickupLamps);
  weather(cam,player,clock,quiet,quality,r.stage)
  shoreMist.update(cam,{enabled:r.stage==='sea'&&r.s>179&&r.s<342,quality,reduce:quiet,clock,
   intensity:(quiet?.62:1)*ease((r.s-179)/26)*(1-ease((r.s-310)/31))});
  const washed=lantern(anchor.s,r.t)>.54
  const dir=beaconAt.clone().sub(beam.position).normalize()
  const angle=quiet?0:washed?.04*Math.sin(r.t*1.20):.48+.24*Math.sin(r.t*.62)
  beam.quaternion.setFromUnitVectors(down,dir.applyAxisAngle(axis,angle))
  beam.visible=!quiet;claim.visible=!r.anchorPassed&&r.stage==='land'
  disc.visible=r.stage==='land'&&!r.anchorPassed;disc.material=glow(washed?light:green)
  real(r,lastImage)
 }
 update.drawOcean=(renderer,camera,reduce)=>weather.drawOcean(renderer,camera,reduce,opticalExclusions);
 update.disposeOcean=weather.disposeOcean;update.oceanAudit=weather.oceanAudit;
 update.relief=shoreMist.snapshot;update.observeVisual=observePolarLookback;return update
}
function glyphBox(p,size,c){
 const m=new T.Mesh(shape.b,glow(c));m.scale.copy(size);m.position.set(p.x,p.y+.017,p.z);m.rotation.set(p.pitch,p.yaw,0,'YXZ');return m
}
function signalsSprites(scene){
 const markers=[sign('○　Ⅱ',0xc9feff,3.75),sign('△　━',0xffe7ca,3.75)]
 const disabled=sign('动力已断',0xffe4aa,2.25);
 disabled.visible=false;scene.add(...markers,disabled);
 const paint=(r,image)=>{
  const state=polarWaterGlyphs(r,image);
  for(const p of state.markers){
   const n=markers[p.token];n.visible=p.visible;n.position.set(p.x,p.y,-p.s);n.material.opacity=p.opacity;
  }
  disabled.visible=Boolean(state.disabled);
  if(state.disabled)disabled.position.set(state.disabled.x,state.disabled.y,state.disabled.z);
 }
 paint.signs=[...markers,disabled];
 return paint;
}
