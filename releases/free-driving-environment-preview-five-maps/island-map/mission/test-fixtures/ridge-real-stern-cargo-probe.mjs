// CPU Three/production scenario regression: canonical game inputs only; no GPU or native browser claims.
import A from 'node:assert/strict';import * as T from 'three';import {createHash}from 'node:crypto';import {ridge as map} from './island-map/mission/ridge/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
import {flightMarkers,STRIP} from './island-map/mission/ridge/ridge-world-flight.mjs'
import {DT,V,course,point,advisory} from './island-map/mission/ridge/routes.mjs'
globalThis.self=globalThis;
globalThis.ProgressEvent??=class ProgressEvent extends Event {};
const elem=()=>({children:[],hidden:false,dataset:{},style:{setProperty(){}},attrs:{},
 hasAttribute(k){return Object.hasOwn(this.attrs,k)},removeAttribute(k){delete this.attrs[k]},setAttribute(k,v){this.attrs[k]=String(v);},
 getAttribute(k){return this.attrs[k]},append(...x){this.children.push(...x);},appendChild(x){this.children.push(x);return x;},
 addEventListener(){},classList:{toggle(){}},replaceChildren(...x){this.children=x;}});
const El=new Map(),realElements=new Map();
const keep=(m,id)=>m.get(id)??(m.set(id,elem()),m.get(id));
const canvas={createElement(tag){
 A.equal(tag,'canvas');const c={};c.getContext=()=>new Proxy({},{
 get(o,k){return o[k]??((...args)=>{if(k==='fillText')c.drawnText=String(args[0]);if(k==='createLinearGradient'||k==='createRadialGradient')return {addColorStop(){}};if(k==='measureText')return {width:24}})},
 set(o,k,v){o[k]=v;return true}
 });return c;
}};
globalThis.document={...canvas,getElementById(id){return keep(realElements,id)}};
T.ImageLoader.prototype.load=function(url,onLoad){const image={width:1,height:1};queueMicrotask(()=>onLoad?.(image));return image};
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ang=x=>Math.atan2(Math.sin(x),Math.cos(x));
const ctrl=(r,t,de=.030,s=0)=>{const e=ang(t-r)-s;return {left:e>de,right:e<-de}};
const head=(x,z,X,Z)=>(Math.atan2(x-X,z-Z));
function flight(r,c){
 const f=r.ridgePlane;
 if(f.park)return {interact:true};
 if(f.ground){
  const cap=clamp(Math.sqrt(Math.max(0,f.z-(c.keyboard?14.0:12.25))*27),.096,8.0);
  return {...ctrl(f.yaw,head(f.x,f.z,0,f.z-4.5),.016,-f.turn*.12),gas:f.z>(c.keyboard?14.05:12.3)&&f.v<cap-.07,brake:f.v>cap+.045};
 }
 const n=f.beacons.findIndex(k=>k===null),g=flightMarkers[n];
 const x=g?.x??0,z=g?.z??(f.z-clamp(f.z-12,9,33)), alt=g?g.y-1.077:(STRIP.floor-.58)+clamp((f.z-(c.keyboard?63:57))/99,0,1)**1.45*37.7;
 const dy=clamp((alt-f.y)*1.36,-13.2,11.3);
 const speed=g?(n===0?22.5:28):f.z>94?18.0:f.z>59?17.5:(c.keyboard?13.2:16.0);
 const need=head(f.x,f.z,x,z);
 return {...ctrl(f.yaw,need,.013,-f.turn*.16),gas:f.v<speed-.19,brake:f.v>speed+.15,climb:f.dy<dy-.25,descend:f.dy>dy+.25};
}
const landTable={};
for(const id of ['scenic','switchback'])landTable[id]=Array.from({length:Math.ceil(course[id][1]*3)+1},(_,j)=>point(id,Math.min(j/3,course[id][1])));
function land(r,c,d){
 const id=c.land==='switchback'?'switchback':'scenic',p=r.location,t=landTable[id];
 const w=Math.floor(d.q*3),a=Math.max(0,w-7),b=Math.min(t.length-1,w+50);
 let sel=w,best=1e9;
 for(let i=a;i<=b;i++){const o=t[i],test=(o.x-p.x)**2+(o.z-p.z)**2+(o.y-p.y)**2;if(test<best){best=test;sel=i;}}
 d.q=sel/3;
 const s=-p.z,remain=136.65-s, look=clamp(Math.abs(r.v)*.42+1.65,2.7,7.6);
 const destination=point(id,Math.min(course[id][1],d.q+look,course[id][1]-(139-136.65)));
 const th=head(p.x,p.z,destination.x,destination.z);
 const cap=clamp(Math.sqrt(Math.max(0,remain-.25)*23),.144,(d.q<40||remain<8)?7.0:id==='scenic'?13.9:Math.min(14.9,advisory(id,d.q+1.9)));
 return {...ctrl(p.yaw,th,.020,-.14*(r.ridgeTruck?.steer??0)),gas:remain>.17&&r.v<cap-.16,brake:r.v>cap+.10,
  interact:s>=134.78&&s<138.35&&Math.abs(p.x)<1.48&&Math.abs(p.y-V)<.20&&Math.abs(r.v)<.12};
}
function water(r,c){
 const p=r.location,s=r.s,z=-s,v=r.v,f=r.rival(),read=r.pursuitRead();
 let x=s<379?0:f.x;
 if(c.choice==='bank')x=s<177?0:-57;
 if(c.choice==='gap'&&read?.ready&&s>403)x=f.x+7;
 const near=clamp(v*.46+5,5,13);
 const th=head(p.x,p.z,x,z-near);
 const ok=read&&Math.abs(read.side)<=read.sideLimit&&read.gap<=30.1;
 const jam=ok&&!r.pursuit?.heldJ&&read.next<=0&&read.charges>(c.choice==='zero'||c.choice==='disable'?2:c.choice==='one'?1:0);
 const action=c.choice==='disable'&&ok;
 return {...ctrl(p.yaw,th,.028),gas:true,brake:false,jam,action};
}



import {createProgress} from './island-map/mission/hub/progress.js';
const variants=JSON.parse(process.env.CARGO_CASES||'[]');
const key=id=>({gas:'W',brake:'S',left:'A',right:'D',jam:'J',action:'F',interact:'E',boost:'Space'}[id]??id),out={};
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}};
const game=await makeScenario(renderer,{...map,Race:Actual});
const v=()=>new T.Vector3();

const meshList=o=>{const u=[];o.traverseVisible(x=>{if(x.isMesh)u.push(x)});return u};
function boxLocal(o,inv){
 const b=new T.Box3();for(const mesh of meshList(o)){mesh.skeleton?.update();const a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++)b.expandByPoint(mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv));}return b;
}
const ray=new T.Raycaster();
function actualCapture(tag){
 game.draw(16/9,false,'low');out.scene.updateMatrixWorld(true);out.camera.updateMatrixWorld(true);
 const boats=[],prizes=[],people=[];
 for(const o of out.scene.children){
  if(!o.visible)continue;
  if(o.getObjectByName('cargo_anchor')&&o.getObjectByName('seat_driver'))boats.push(o);
  if(o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver'))prizes.push(o);
  if(o.getObjectByName('Hero_D'))people.push(o);
 }
 const f=r.collisionRecoveryRead()??r.rival();
 function find(boatData){return [...boats].sort((a,b)=>Math.hypot(a.position.x-boatData.x,a.position.z+boatData.s)-Math.hypot(b.position.x-boatData.x,b.position.z+boatData.s))[0]}
 const boat=find(f);A(boat);
 const carrier=boat.getObjectByName('Stock stern / actual supported cargo tray');
 const cargo=prizes[0];A.equal(prizes.length,1,tag);
 const anchor=boat.getObjectByName('cargo_anchor').getWorldPosition(v()),inv=boat.matrixWorld.clone().invert(),all=[];out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
 const seat=boat.getObjectByName('seat_driver').getWorldPosition(v()),nearest=people.sort((a,b)=>a.position.distanceTo(seat)-b.position.distanceTo(seat))[0];A(nearest,people.map(p=>p.name).join(','));
 const riderBounds=boxLocal(nearest,inv);
 const boatMeshes=meshList(boat).filter(o=>!o.name.includes('actual supported cargo tray'));
 function visibility(ms,limit){
  const ntris=ms.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),stride=Math.max(1,Math.ceil(ntris/limit));let index=0,full=0,projected=0,visible=0;
  const origin=out.camera.position;
  for(const m of ms){const g=m.geometry,a=g.attributes.position,ix=g.index,n=ix?.count??a.count;for(let i=0;i+2<n;i+=3){if(index++%stride)continue;full++;const p=v();for(let j=0;j<3;j++)p.add(m.getVertexPosition(ix?ix.getX(i+j):i+j,v()));p.multiplyScalar(1/3).applyMatrix4(m.matrixWorld);
   const ndc=p.clone().project(out.camera);if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1)continue;projected++;
   const dir=p.clone().sub(origin);ray.set(origin,dir.clone().normalize());ray.near=out.camera.near;ray.far=dir.length()-.0002;
   const h=ray.intersectObjects(all,false).find(h=>{const ma=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return ma?.opacity>.5||!ma?.transparent});if(!h)visible++;
  }}
  return {full,projected,visible};
 }
 const state=game.modelState(), hullVisibility=visibility(boatMeshes,84);
 const proof={tag,t:r.t,s:r.s,passes:r.passes,truthBoat:boat.position.toArray(),truthBoatQ:boat.quaternion.toArray(),carrierVisible:!!carrier?.visible,cargoVisible:!!cargo,rider:nearest.name,riderBounds,hullVisibility,HUD:map.describe(state,key),camera:out.camera.position.toArray(),cameraDir:out.camera.getWorldDirection(v()).toArray()};
 if(cargo){
  const cargoBounds=boxLocal(cargo,inv),points=[];
  for(const m of meshList(cargo)){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(m.getVertexPosition(i,v()).applyMatrix4(m.matrixWorld).applyMatrix4(inv));}
  const low=Math.min(...points.map(q=>q.y)),bottom=points.filter(q=>q.y<=low+.024),down=vv(0,-1,0).applyQuaternion(boat.quaternion),gaps=[];
  for(const p of bottom){const o=vv(p.x,3,p.z).applyMatrix4(boat.matrixWorld);ray.set(o,down);ray.near=0;ray.far=5;
   const h=ray.intersectObjects(meshList(boat),false)[0];if(h)gaps.push((p.y-h.point.clone().applyMatrix4(inv).y)*boat.scale.x);}
  proof.cargo={world:cargo.position.toArray(),local:boat.worldToLocal(cargo.position.clone()).toArray(),anchor:anchor.toArray(),scale:cargo.scale.toArray(),riderClearance:(cargoBounds.min.z-riderBounds.max.z)*boat.scale.x,disjointFromRider:!cargoBounds.intersectsBox(riderBounds),gapMin:gaps.length?Math.min(...gaps):null,gapMax:gaps.length?Math.max(...gaps):null,visibility:visibility(meshList(cargo),160),paintVisibility:visibility(meshList(cargo).filter(m=>m.material?.name==='bridge_plaque | paint'),100)};
  if(carrier?.visible){const trayBounds=boxLocal(carrier,inv);proof.tray={bounds:trayBounds,disjointFromRider:!trayBounds.intersectsBox(riderBounds),riderClearance:(trayBounds.min.z-riderBounds.max.z)*boat.scale.x};}
 }
 return proof;
}
function vv(...a){return new T.Vector3(...a)}

for(const c of variants){
 const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(progress);const hunt=progress.beginHunt({id:c.name});A(hunt.ok);
 game.start(hunt.targetId,{},()=>null,{physicalFinish:c.physical,airControlMode:'keyboard'});game.choose(2);
 const path=[],h=createHash('sha256'),mem={q:0},samples=[],seen=new Set(),actions=[];let prev='',last={};
 for(let i=0;i<120*91&&game.modelState().view==='run';i++){
  const ph=r.stage;if(ph!==prev){path.push([ph,r.t,r.s]);prev=ph;}
  const u=ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):ph==='sea'?water(r,c):{};
  if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');
  const actual=r.collisionRecoveryRead()?.contact?{gas:true}:u;
  game.update(DT,{...actual,airControlMode:'keyboard'});last=actual;
  if(r.stage==='sea'){
   const tags=[];if(!seen.has('entry'))tags.push('entry');
   if(r.pursuitRead()?.gap<8&&!seen.has('near'))tags.push('near');
   if(r.collisionRecoveryRead()?.contact&&!seen.has('contact'))tags.push('contact');
   for(const t of tags){seen.add(t);samples.push(actualCapture(t));if((t==='near'||t==='contact')&&game.canDriverView()){A(game.switchDriverView('normal'));samples.push(actualCapture(t+' bow'));A(game.switchDriverView('normal'));}}
  }
  h.update(JSON.stringify([r.t,r.location,r.v,r.rival(),r.collisionRecoveryRead()])+'\n');
 }
 const result=game.result();A(result,c.name);if(r.done&&r.collisionRecoveryRead()?.contact)samples.push(actualCapture('settled'));
 const receipt=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result}),repeat=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result});
 console.log(JSON.stringify({case:c.name,config:c,result,path,hash:h.digest('hex'),events:r.events,reward:receipt.reward,repeat:repeat.reward,balance:progress.getState().balance,collection:progress.getCollection(),samples}));
}
game.dispose();
