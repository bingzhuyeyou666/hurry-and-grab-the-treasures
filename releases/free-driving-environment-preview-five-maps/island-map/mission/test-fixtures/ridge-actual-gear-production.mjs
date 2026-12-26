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
import {createDockTap} from './island-map/mission/dock-tap-rc4.mjs';
import {pursuitCandidate} from './island-map/mission/maps/sea-pursuit.mjs';
const queued=process.env.EDGE_MODE==='queue',tap=createDockTap(),focus={};
function realStep(game,r,u,itemSamples){
 const edge=Boolean(u.jam&&r.stage==='sea');
 const before=edge?{t:r.t,charges:r.pursuit.charges,candidate:pursuitCandidate(r.pursuit,r.location.x)===r.pursuit.real?'real':'alternate',identity:r.confirmed??null,realChain:r.pursuit.real.chain,alternateChain:r.pursuit.alternate?.chain??null}:null;
 if(edge&&r.confirmed===false){const s=game.modelState();A.equal(s.pursuitIdentity,null);A.equal(s.objectiveDistance,null);A.equal(s.pursuit.hp,null);}
 if(queued&&edge){
  const current=()=>({owner:game.marineItemAttempt(),focus,code:'KeyJ',allowed:!!game.marineItemAttempt()});
  A.equal(tap.offer({...current(),trusted:true,repeat:false,held:false}),true);
  game.update(DT,{...u,jam:false,airControlMode:'keyboard',airTurnScale:1.35},null,()=>tap.take({...current(),steps:true}));
  A.equal(tap.active(),false);
 }else game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});
 if(edge){const after={charges:r.pursuit.charges,identity:r.confirmed??null,realChain:r.pursuit.real.chain,alternateChain:r.pursuit.alternate?.chain??null};itemSamples.push({before,after});
  if(r.confirmed===false&&r.stage==='sea'){const st=game.modelState();A.equal(st.pursuitIdentity,null);A.equal(st.objectiveDistance,null);A.equal(st.pursuit.hp,null);}
 }
}


// Independent real-game scene/collision observations; no inputs from a
// real flying vehicle and no simulation state setter.
import {ridgeDeckMayContact} from './island-map/mission/ridge/ridge-world-flight.mjs';
const out={},renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},getRenderTarget(){return null},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const vec=()=>new T.Vector3(),ray=new T.Raycaster();
function visibleParents(o){for(let x=o;x;x=x.parent)if(!x.visible)return false;return true;}
function sampleVisible(gear,scene,camera){
 const parts=[];gear.traverse(o=>{if(o.isMesh&&visibleParents(o))parts.push(o);});
 const n=parts.reduce((q,o)=>q+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0),stride=Math.max(1,Math.ceil(n/85));
 const all=[];scene.traverseVisible(o=>{if(o.isMesh)all.push(o);});
 let i=0,samples=0,projected=0,unoccluded=0;
 for(const o of parts){const g=o.geometry,a=g.attributes.position,ix=g.index,count=ix?.count??a.count;
  for(let k=0;k+2<count;k+=3){if(i++%stride)continue;samples++;const p=vec();for(let j=0;j<3;j++)p.add(o.getVertexPosition(ix?ix.getX(k+j):k+j,vec()));p.multiplyScalar(1/3).applyMatrix4(o.matrixWorld);
   const clip=p.clone().project(camera);if([clip.x,clip.y,clip.z].some(z=>Math.abs(z)>1))continue;
   projected++;const offset=p.clone().sub(camera.position);ray.set(camera.position,offset.clone().normalize());ray.near=camera.near;ray.far=offset.length()-.0002;
   const block=ray.intersectObjects(all,false).find(h=>{const m=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return m&&(!m.transparent||m.opacity>.5);});
   if(!block)unoccluded++;
  }
 }
 return {samples,projected,unoccluded};
}
import {createFlightPointerRoute} from './island-map/mission/game-flight-pointer.mjs';
function capture(name,variant='normal-chase',geometry=false){
 const narrow=variant==='narrow-reduced-chase',cfg=variant==='wide-cockpit';let observation=game.flightPointerSeat()?{yaw:0,pitch:0,noseFollow:true}:undefined;
 // Existing keyboard-mode Shift observation route, not a fabricated camera
 // or a claim to native relative-mouse integration.
 if(observation&&variant.startsWith('observation-')){
  const route=createFlightPointerRoute({feel:()=>({mode:'keyboard',horizontal:1,vertical:1})});
  route.setCapture(true);route.observe(true);
  route.motion({dx:variant.includes('left')?-300:300,dy:-190,trusted:true});
  observation={...route.view(),noseFollow:true};
 }
 game.draw(narrow?.96:16/9,narrow,'low',observation,false);
 const p=r.ridgePlane;A(p);const scene=out.scene,camera=out.camera;scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const plane=scene.children.find(o=>o.getObjectByName('LandingGear')&&o.getObjectByName('seat_driver'));A(plane);
 const gear=plane.getObjectByName('LandingGear');A(gear);const box=new T.Box3().setFromObject(gear,true);
 return {name,variant,t:r.t,phase:r.stage,actualView:game.modelState().view,pass:r.passes,pose:{x:p.x,y:p.y,z:p.z,pitch:p.pitch,bank:p.bank,yaw:p.yaw,v:p.v,ground:p.ground,park:p.park},airFailure:r.airFailure??null,nearActualVisibleRunway:ridgeDeckMayContact(p),gearVisible:gear.visible,modelVisible:plane.visible,gearBounds:{min:box.min.toArray(),max:box.max.toArray()},actualWorldPlane:plane.position.toArray(),gearChildren:gear.children.length,actualGameObservation:observation??null,driverShot:game.debug().driverShot,camera:camera.position.toArray(),fov:camera.fov,...(geometry?{rays:sampleVisible(gear,scene,camera)}:{})};
}
for(const high of [false,true]){
 const progress=createProgress({storage:null,requireHunt:true,random:()=>.2}),h=progress.beginHunt({id:'ridge-actual-gear-'+high});A(h.ok);
 game.start(h.targetId,{},()=>null,{physicalFinish:false,airControlMode:'keyboard',airTurnScale:1.35});
 const shots=[],labels=new Set(),trace=[],digest=createHash('sha256');let last={},lastKey='',n=0;
 const sample=(key,multi=false)=>{if(labels.has(key))return;labels.add(key);shots.push(capture(key,'normal-chase',multi));if(multi){shots.push(capture(key,'narrow-reduced-chase',true));if(game.flightPointerSeat()){shots.push(capture(key,'observation-left-lower',true));shots.push(capture(key,'observation-right-lower',true));}if(game.canDriverView()){A(game.switchDriverView('wide'));shots.push(capture(key,'wide-cockpit',true));A(game.switchDriverView('normal'));}}};
 for(let i=0;i<120*34&&game.modelState().view==='run';i++){
  const ph=r.stage,p=r.ridgePlane;
  if(ph==='land'){sample('legal-land-takeover',true);break;}
  if(ph==='apron')sample('actual-apron',true);
  let u=ph==='air'?flight(r,{keyboard:true}):{};
  if(high&&ph==='air'&&p.beacons.every(k=>k===true)){
   Object.assign(u,{gas:p.v<22,brake:p.v>22.4,climb:p.y<49&&p.dy<7,descend:p.y>50&&p.dy>-4,interact:false});
  }
  if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');
  if(ph==='air'){
   if(r.passes===3&&p.z<100)sample('legit-three-mark');
   if(p.z<84)sample('station-z84');
   if(p.z<76)sample('station-z76',true);
   if(p.z<70)sample('station-z70');
   if(high&&p.z<63)sample('high-flight-still-active');
   if(ridgeDeckMayContact(p)&&!p.ground)sample('actual-near-before-wheel',true);
   if(p.ground)sample('actual-first-ground',true);
   if(p.park)sample('actual-park',true);
  }
  const input=Object.fromEntries(Object.entries(u).filter(([k,v])=>v===true)),key=JSON.stringify(input);
  if(key===lastKey&&trace.length)trace.at(-1).steps++;else{trace.push({steps:1,input});lastKey=key;}
  game.update(DT,{...input,airControlMode:'keyboard',airTurnScale:1.35});last=u;n++;
  digest.update(JSON.stringify([r.t,r.stage,r.passes,r.location,r.ridgePlane?.bank,r.ridgePlane?.pitch,r.ridgePlane?.ground,r.ridgePlane?.park,r.airFailure])+String.fromCharCode(10));
 }
 if(high){A.equal(game.modelState().view,'lost');sample('genuine-high-boundary-failure',true);A.equal(game.result().outcome,'lost');}
 else {A.equal(r.stage,'land');A.equal(r.passes,3);A.equal(game.modelState().view,'run');}
 console.log(JSON.stringify({high,shots,hash:digest.digest('hex'),result:game.result(),phase:r.stage,passes:r.passes,t:r.t,DT,steps:n,segments:trace}));
}
game.dispose();
