import A from 'node:assert/strict';import * as T from 'three';import {readFileSync} from 'node:fs';import {createHash}from 'node:crypto';import {ridge as map} from './island-map/mission/ridge/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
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
function bridge(r,c,mem){
 const {x,z,yaw}=r.location,s=-z,v=r.v;
 if(!mem.bridgePhase)mem.bridgePhase='cross-bay';
 if(mem.bridgePhase==='cross-bay'&&s>=255)mem.bridgePhase='north-face';
 if(c.stop&&mem.bridgePhase==='north-face'&&s>264.1)mem.bridgePhase='stop';
 if(c.escape&&r.hit?.id==='east-bridge-abutment')mem.bridgePhase='escape';
 if(mem.bridgePhase==='stop'||mem.bridgePhase==='escape'&&r.hit)return {brake:true};
 const narrow=c.bypass?86.8:94.5;
 let X=c.bypass?narrow:95.2,Z=c.bypass?-285:-274.8,cap=6.4;
 if(mem.bridgePhase==='cross-bay'){X=85.7;Z=-258;cap=13.2;}
 else if(mem.bridgePhase==='escape'){X=85.8;Z=z-12.0;cap=5;}
 if(c.parallel&&mem.bridgePhase==='north-face'&&s>275)cap=5.1;
 const dir=head(x,z,X,Z);
 return {...ctrl(yaw,dir,.024),gas:v<cap-.13,brake:v>cap+.19};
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

const configs=JSON.parse(process.env.CARGO_CASES||'[]');
const out={};const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},getRenderTarget(){return null},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const v=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
function actualVis(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true}
function listMeshes(o,includeHidden=false){const a=[];o.traverse(m=>{if(m.isMesh&&(includeHidden||actualVis(m)))a.push(m)});return a;}
function boundsLocal(o,owner){const b=new T.Box3(),inv=owner.matrixWorld.clone().invert();for(const m of listMeshes(o,true)){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++)b.expandByPoint(m.getVertexPosition(i,v()).applyMatrix4(m.matrixWorld).applyMatrix4(inv));}return b;}
function visibleTriangles(o,all,aspect){
 const m=listMeshes(o),ntris=m.reduce((n,x)=>n+(x.geometry.index?.count??x.geometry.attributes.position.count)/3,0);if(!ntris)return {samples:0,projected:0,unoccluded:0};
 const stride=Math.max(1,Math.ceil(ntris/100));let k=0,samples=0,projected=0,unoccluded=0;
 for(const x of m){const g=x.geometry,a=g.attributes.position,ix=g.index,n=ix?.count??a.count;for(let i=0;i+2<n;i+=3){if(k++%stride)continue;samples++;const p=v();for(let j=0;j<3;j++)p.add(x.getVertexPosition(ix?ix.getX(i+j):i+j,v()));p.multiplyScalar(1/3).applyMatrix4(x.matrixWorld);
  const ndc=p.clone().project(out.camera);if([ndc.x,ndc.y,ndc.z].some(t=>Math.abs(t)>1))continue;projected++;const dir=p.clone().sub(out.camera.position);ray.set(out.camera.position,dir.clone().normalize());ray.near=out.camera.near;ray.far=dir.length()-.0002;
  const h=ray.intersectObjects(all,false).find(hit=>{const material=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;return material&&!material.transparent||material?.opacity>.5});if(!h)unoccluded++;
 }}
 return {samples,projected,unoccluded};
}
function capture(tag,{aspect=16/9,reduce=false,geometry=true}={}){
 game.draw(aspect,reduce,'low');out.scene.updateMatrixWorld(true);out.camera.updateMatrixWorld(true);
 const boats=[],prizes=[],people=[];for(const o of out.scene.children){
  if(o.getObjectByName('cargo_anchor')&&o.getObjectByName('seat_driver'))boats.push(o);
  if(o.visible&&o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver'))prizes.push(o);
  if(o.getObjectByName('Hero_D'))people.push(o);
 }
 const f=r.collisionRecoveryRead()??r.rival();A.equal(prizes.length,1);
 const actualFoes=boats.filter(x=>x.getObjectByName('Stock stern / actual supported cargo tray'));A.equal(actualFoes.length,1,JSON.stringify(boats.map(x=>[x.name,x.visible,x.position.toArray()])));
 const foe=actualFoes[0],jet=boats.filter(x=>x!==foe).sort((a,b)=>Math.hypot(a.position.x-r.location.x,a.position.z-r.location.z)-Math.hypot(b.position.x-r.location.x,b.position.z-r.location.z))[0],cargo=prizes[0];A(jet&&jet.visible&&Math.hypot(jet.position.x-r.location.x,jet.position.z-r.location.z)<1e-6);
 const delta=Math.hypot(foe.position.x-f.x,foe.position.z+f.s);A(delta<1e-6,tag);
 const seat=foe.getObjectByName('seat_driver').getWorldPosition(v()),guard=people.sort((a,b)=>a.position.distanceTo(seat)-b.position.distanceTo(seat))[0];
 A(guard);const anchor=foe.getObjectByName('cargo_anchor').getWorldPosition(v()),carrier=foe.getObjectByName('Stock stern / actual supported cargo tray');
 const state=game.modelState(),data={tag,target:structuredClone(f),t:r.t,phase:r.stage,view:state.view,actualFoeDelta:delta,foeUUID:foe.uuid,guardUUID:guard.uuid,foe:foe.position.toArray(),foeQ:foe.quaternion.toArray(),foeVisible:foe.visible,jet:jet.position.toArray(),guard:guard.position.toArray(),guardVisible:guard.visible,guardSeatGap:guard.position.distanceTo(seat),cargo:cargo.position.toArray(),cargoQ:cargo.quaternion.toArray(),cargoUUID:cargo.uuid,cargoScale:cargo.scale.toArray(),cargoLoc:foe.worldToLocal(cargo.position.clone()).toArray(),anchor:anchor.toArray(),carrier:!!carrier?.visible,where:game.debug().cargo,cam:out.camera.position.toArray(),fov:out.camera.fov,aspect,reduce};
 if(geometry){
  const inv=foe.matrixWorld.clone().invert(),points=[];
  for(const q of listMeshes(cargo,true)){const a=q.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(q.getVertexPosition(i,v()).applyMatrix4(q.matrixWorld).applyMatrix4(inv));}
  const minY=Math.min(...points.map(p=>p.y)),bottom=points.filter(p=>p.y<=minY+.024),gaps=[];
  const dir=v(0,-1,0).applyQuaternion(foe.quaternion),hull=[];foe.traverse(m=>{if(m.isMesh&&(m===carrier?carrier.visible:m.visible))hull.push(m)});
  for(const q of bottom){const at=v(q.x,3,q.z).applyMatrix4(foe.matrixWorld);ray.set(at,dir);ray.near=0;ray.far=5;const hit=ray.intersectObjects(hull,false)[0];if(hit)gaps.push((q.y-hit.point.clone().applyMatrix4(inv).y)*foe.scale.x);}
  const cargoB=boundsLocal(cargo,foe),riderB=boundsLocal(guard,foe),all=[];out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
  Object.assign(data,{gapMin:gaps.length?Math.min(...gaps):null,gapMax:gaps.length?Math.max(...gaps):null,bottomSamples:bottom.length,supportedSamples:gaps.length,cargoRiderDisjoint:!cargoB.intersectsBox(riderB),cargoRiderClear:(cargoB.min.z-riderB.max.z)*foe.scale.x,cargoVis:visibleTriangles(cargo,all,aspect),foeVis:visibleTriangles(foe,all,aspect),jetVis:visibleTriangles(jet,all,aspect)});
 }
 return data;
}

for(const c of configs){
 const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(progress,c.target);const hunt=progress.beginHunt({id:c.name});A(hunt.ok);
 game.start(hunt.targetId,{},()=>null,{physicalFinish:c.physical===true,airControlMode:'keyboard',airTurnScale:1.35});game.choose(2);
 const samples=[],path=[],h=createHash('sha256'),mem={q:0};let previous='',last={},lastBefore=null,entrySeen=false,nearSeen=false,contactSeen=false;
 for(let i=0;i<120*87&&game.modelState().view==='run';i++){
  const ph=r.stage;if(ph!==previous){path.push([ph,r.t,r.s]);previous=ph;}
  const u=ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):ph==='sea'?water(r,c):{};
  if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');const input=r.collisionRecoveryRead()?.contact?{gas:true}:u;
  if(ph==='sea'){
   if(!entrySeen){entrySeen=true;samples.push(capture('first real sea',{geometry:false}));}
   if(r.pursuitRead()?.gap<9&&!nearSeen){nearSeen=true;samples.push(capture('near before capture',{geometry:false}));if(game.canDriverView()){game.switchDriverView('normal');samples.push(capture('near actual bow'));game.switchDriverView('normal');}}
   if(r.collisionRecoveryRead()?.contact&&!contactSeen){contactSeen=true;samples.push(capture('real contact',{geometry:false}));}
   const p=r.pursuitRead();if(!c.physical&&p?.ready&&p.gap<4.2&&Math.abs(p.side)<3.1)lastBefore=capture('actual last before automatic result',{geometry:false});
  }
  game.update(DT,{...input,airControlMode:'keyboard',airTurnScale:1.35});last=input;
  h.update(JSON.stringify([r.t,r.location,r.v,r.rival(),r.collisionRecoveryRead()])+String.fromCharCode(10));
 }
 const result=game.result();A(result);const receipt=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result}),repeat=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result});A(receipt.ok);
 if(result.outcome==='won'){
   if(!c.physical){A(lastBefore);samples.push(lastBefore);}
   const final=capture('actual result wide'),narrow=capture('actual result narrow',{aspect:.96,reduce:true});samples.push(final,narrow);
 }else if(r.sea)samples.push(capture('actual failed result',{geometry:false}));
 console.log(JSON.stringify({case:c.name,config:c,result,path,hash:h.digest('hex'),events:r.events,reward:receipt.reward,repeat:repeat.reward,balance:progress.getState().balance,collection:progress.getCollection().discovered,samples,beforeWin:lastBefore}));
}
game.dispose();
