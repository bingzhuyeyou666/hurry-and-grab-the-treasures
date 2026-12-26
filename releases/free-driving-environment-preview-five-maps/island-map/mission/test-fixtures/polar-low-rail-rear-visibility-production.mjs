import A from 'node:assert/strict';import * as T from 'three';import {readFileSync} from 'node:fs';import {createHash}from 'node:crypto';import {polar as map} from './island-map/mission/polar/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
import {airGates,POLAR_STRIP as STRIP} from './island-map/mission/polar/polar-world-flight.mjs';import {DT,V,course,point,advisory}from './island-map/mission/polar/routes.mjs';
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
 const f=r.polarPlane;
 if(f.park)return {interact:true};
 if(f.onDeck){
  const cap=clamp(Math.sqrt(Math.max(0,f.z-11.86)*21),.096,8.0);
  return {...ctrl(f.yaw,head(f.x,f.z,0,f.z-4.5),.016,-f.turn*.12),gas:f.z>12.1&&f.v<cap-.07,brake:f.v>cap+.045};
 }
 const n=f.marks.findIndex(k=>k===null),g=n<0?null:airGates[n][(c.fakeGate===n||c.fakeAll)?'fake':'real'];
 const x=g?.x??0,z=g?.z??(f.z-clamp(f.z-12,10,25)), alt=g?g.y-.81:(STRIP.y-.36)+clamp((f.z-43)/86,0,1)**1.34*24.0;
 const dy=clamp((alt-f.y)*1.36, -9.45,8.35);
 const speed=g?23.2:f.z>94?18.7:f.z>59?17.8:15.3;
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
 const s=-p.z,remain=137.0-s, look=clamp(Math.abs(r.v)*.42+1.65,2.7,7.6);
 const destination=point(id,Math.min(course[id][1],d.q+look,course[id][1]-(139-137)));
 const th=head(p.x,p.z,destination.x,destination.z);
 const cap=clamp(Math.sqrt(Math.max(0,remain-.25)*23),.144,(d.q<40||remain<8)?7.0:id==='scenic'?12.7:Math.min(14.9,advisory(id,d.q+1.9)));
 return {...ctrl(p.yaw,th,.020,-.14*(r.polarTruck?.steer??0)),gas:remain>.17&&r.v<cap-.16,brake:r.v>cap+.10,
  interact:s>=135.85&&s<138.17&&Math.abs(p.x)<1.25&&Math.abs(p.y-V)<.20&&Math.abs(r.v)<.12};
}
function water(r,c){
 const p=r.location,s=r.s,z=-s,v=r.v,f=c.choice==='fakeBoat'?r.illusion():r.rival(),read=r.pursuitRead();
 let x=s<354?0:f.x;
 if(c.choice==='bank')x=s<177?0:-57;
 if(c.choice==='gap'&&read?.ready&&s>365)x=f.x+(r.token===0?7:-7);
 const near=clamp(v*.46+5,5,13);
 const th=head(p.x,p.z,x,z-near);
 const ok=read&&Math.abs(read.side)<=read.sideLimit&&read.gap<=30.1;
 const jam=ok&&!r.pursuit?.heldJ&&read.next<=0&&read.charges>(c.choice==='zero'||c.choice==='disable'?2:c.choice==='one'?1:0);
 const action=c.choice==='disable'&&ok;
 if(c.secondary&&!r.confirmed&&s>=348)return {...ctrl(p.yaw,th,.028),gas:v<6.1,brake:v>6.8};
 return {...ctrl(p.yaw,th,.028),gas:true,brake:false,jam,action};
}





import {renderScenarioHud} from './island-map/mission/maps/overlay.mjs';
import {polarWaterGlyphs} from './island-map/mission/polar/visual-water-glyphs.mjs';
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

import {polarCanDock} from './island-map/mission/polar/polar-free-pickup.mjs';
const key=id=>({gas:'W',brake:'S',left:'A',right:'D',jam:'J',action:'F',interact:'E',boost:'Space'}[id]??id), out={};
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.camera=camera;out.scene=scene},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}};
const game=await makeScenario(renderer,{...map,Race:Actual});
const v=()=>new T.Vector3();
import R from '@dimforge/rapier3d-compat';
import {ground} from './island-map/mission/polar/terrain-data.mjs';
import {tunnel} from './island-map/mission/polar/routes.mjs';
const cfgs=[{stop:38,side:-1,rail:'rail-scenic--1-3655',touch:23.341666666666665},{stop:38,side:1,rail:'rail-scenic-1-3655',touch:22.90833333333333},{stop:125,side:1,rail:'rail-scenic-1-12470',touch:30.316666666666666}];
const ray=new T.Raycaster,oldExpected=process.env.POLAR_REAR_BASELINE==='1';
function viewScene(){
 const meshes=[];out.scene.traverseVisible(x=>{if(x.isMesh)meshes.push(x)});
 const truck=out.scene.children.find(x=>x.visible&&Math.abs(x.scale.x-.394)<.001&&x.getObjectByName('frontL')&&x.position.distanceTo(new T.Vector3(r.location.x,r.location.y,r.location.z))<.05);
 A(truck,'actual visible truck model');const actor=out.scene.children.find(x=>x.visible&&x.name==='Archipelago__Hero_D'&&x.position.distanceTo(truck.position)<1);
 return {meshes,truck,actor};
}
const state=()=>({t:r.t,phase:r.stage,location:r.location,v:r.v,strikes:r.strikes,hit:r.hit?.id??null,contact:r.polarTruck?.contact??null,land:r.land,passes:r.passes});
function inFrame(p,cam){return p.clone().project(cam).toArray().every(v=>v>=-1&&v<=1);}
function first(p,cam,meshes){const d=p.clone().sub(cam.position);ray.set(cam.position,d.clone().normalize());ray.near=cam.near;ray.far=d.length()+.03;return ray.intersectObjects(meshes,false)[0];}
function ownOrChild(o,root){while(o){if(o===root)return true;o=o.parent}return false}
function cameraClear(truck,actor){
 const eye=out.camera.position,gap=eye.y-Math.max(new T.Box3().setFromObject(truck).max.y,actor?new T.Box3().setFromObject(actor).max.y:-Infinity);
 const shape=new R.Ball(.034);
 const obstruction=r.world.intersectionWithShape({x:eye.x,y:eye.y,z:eye.z},{x:0,y:0,z:0,w:1},shape,undefined,undefined,r.collider,r.body,c=>r.refs.has(c.handle)&&c.isEnabled());
 return {gap,physicalEyeClear:!obstruction,terrainClear:eye.y-ground(eye.x,-eye.z),shot:game.debug().driverShot};
}
function railSample(cfg,aspect){
 const before=JSON.stringify(state());game.draw(aspect,false,'low');A.equal(game.debug().driverShot.view,'rear');
 const {meshes,truck,actor}=viewScene(),c=[...r.refs.values()].find(o=>o.id===cfg.rail);A(c);
 const {center:o,half:h,yaw=0,pitch=0}=c,q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')),center=new T.Vector3(o.x,o.y,o.z);
 let screen=0,visible=0;
 for(const y of [-.7,0,.7])for(const z of [-.8,-.4,0,.4,.8]){
  const p=new T.Vector3(0,h.y*y,h.z*z).applyQuaternion(q).add(center);if(!inFrame(p,out.camera))continue;screen++;
  const hit=first(p,out.camera,meshes);if(hit){const local=hit.point.clone().sub(center).applyQuaternion(q.clone().invert());if(Math.abs(local.x)<=h.x+.02&&Math.abs(local.y)<=h.y+.02&&Math.abs(local.z)<=h.z+.02)visible++;}
 }
 const clear=cameraClear(truck,actor);A.equal(JSON.stringify(state()),before);
 return {aspect,screen,visible,...clear};
}
function farSample(aspect){
 game.draw(aspect,false,'low');const {meshes,truck,actor}=viewScene();
 const plane=out.scene.children.find(x=>x.visible&&Math.abs(x.scale.x-.78)<.001&&x.position.distanceTo(new T.Vector3(r.actualPark.x,r.actualPark.y,r.actualPark.z))<.05);A(plane);
 const points=[...r.refs.values()].filter(o=>o.id==='parked-player-airframe').map(o=>new T.Vector3(o.center.x,o.center.y,o.center.z));
 let screen=0,visible=0;
 for(const p of points)if(inFrame(p,out.camera)){screen++;const h=first(p,out.camera,meshes);if(h&&ownOrChild(h.object,plane))visible++;}
 const groundNdc=[1.6,2,3,5,7,9].map(z=>{const p=new T.Vector3(r.location.x,r.location.y+.02,r.location.z+z);return [z,inFrame(p,out.camera)]});
 return {aspect,points:points.length,screen,visible,groundNdc,...cameraClear(truck,actor)};
}
function markControl(u,list){const a=Object.fromEntries(Object.entries(u).filter(([k,v])=>v===true).sort(([a],[b])=>a.localeCompare(b)));const tail=list.at(-1);if(tail&&JSON.stringify(tail.input)===JSON.stringify(a))tail.steps++;else list.push({input:a,steps:1});}
const result=[],far=[],clockModes=[];
for(const cfg of cfgs){
 const c={land:'scenic',target:'star_chart',physical:false};game.start(c.target,{},()=>null,{airControlMode:'keyboard',airTurnScale:1.35,physicalFinish:false});game.choose(2);
 let last={},mem={q:0},phase='go',from=0,cam=false,shots=[],segments=[],count=0,armAt=null,farSeen=false;const hash=createHash('sha256');
 const go=u=>{
  for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!u[k])game.releaseControl(k);
  game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});last=u;markControl(u,segments);count++;hash.update(JSON.stringify(state())+'\n');
 };
 const windows=[.8,.6,.4,.2,.1,0];let j=0;
 for(let i=0;i<120*79&&game.modelState().view==='run';i++){
  const ph=r.stage;let u=ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):{};if(ph==='land')u.interact=false;
  if(ph==='land'&&!farSeen&&cfg.stop===38&&cfg.side===-1){
   farSeen=true;A(game.canRearCheck());A(game.switchDriverView());game.draw(16/9,false,'low');const cab=game.debug().driverShot,pre=JSON.stringify(state());
   A(game.toggleRearCheck());for(const a of [21/9,16/9,4/3,1])far.push(farSample(a));
   A(game.toggleRearCheck());game.draw(16/9,false,'low');A.deepEqual(game.debug().driverShot,cab);A.equal(JSON.stringify(state()),pre);A(game.switchDriverView());
  }
  if(ph==='land'&&mem.q>=cfg.stop&&phase==='go'){phase='brake';from=i;}
  if(phase==='brake'){u={brake:true};if(r.v<.012){phase='release';from=i;u={};}}
  if(phase==='release'){u={};if(i>from+5){phase='reverse';from=i;A(game.switchDriverView('normal'));A(game.toggleRearCheck());armAt=count;cam=true;}}
  if(phase==='reverse'){
   u={brake:true,left:cfg.side<0,right:cfg.side>0};
   if(cam&&j<windows.length&&(r.t>=cfg.touch-windows[j]-1e-8||r.hit)){
    A.equal(game.modelState().rearCheck.active,true);
    const at=windows[j++],views=[16/9,1].map(a=>railSample(cfg,a));shots.push({at,t:r.t,v:r.v,views});
   }
   if(r.hit||i>from+360)break;
  }
  if(r.hit&&phase==='go')break;
  go(u);
 }
 A.equal(r.hit?.id,cfg.rail);A.equal(r.t,cfg.touch);A.equal(shots.length,6);A.equal(r.passes,3);A.equal(r.v,0);A.equal(r.strikes,1);const impact=state(),impactStep=count;const before=JSON.stringify(state());
 A(game.toggleRearCheck());game.draw(16/9,false,'low');const forward=game.debug().driverShot;A.equal(forward.view,'cab');A(game.toggleRearCheck());
 game.draw(16/9,false,'low');const rear=game.debug().driverShot;game.draw(16/9,true,'low');A.deepEqual(game.debug().driverShot,rear);A.equal(JSON.stringify(state()),before);
 A(game.pause());A(!game.canRearCheck());A.equal(game.modelState().rearCheck.active,false);game.update(.12,{gas:true});A.equal(JSON.stringify(state()),before);A(game.resume());game.draw(16/9,false,'low');A.deepEqual(game.debug().driverShot,forward);
 game.releaseControl('brake');last={};go({});for(let i=0;i<140&&r.hit;i++)go({gas:true});
 const recovered=!r.hit,after=state();A(recovered,'driver forward clears actual rear impact '+cfg.rail);
 result.push({cfg,shots,impact,after,armAt,impactStep,segments:cfg.stop===38&&cfg.side===1?segments:null,trace:hash.digest('hex'),forward,rearKnown:rear.view,unsettled:game.result()===null});
}
// Real ordinary path into the existing low-roof scenic tunnel, followed by
// a driver stop and rear view; this is not a synthetic pose or new collider.
game.start('star_chart',{},()=>null,{airControlMode:'keyboard',airTurnScale:1.35,physicalFinish:false});game.choose(2);
let last={},mem={q:0},phase='go',tunnelStop=null,constraint=tunnel.from+8;
for(let i=0;i<120*78&&game.modelState().view==='run';i++){
 const ph=r.stage;let u=ph==='air'?flight(r,{land:'scenic'}):ph==='land'?land(r,{land:'scenic'},mem):{};if(ph==='land')u.interact=false;
 if(ph==='land'&&mem.q>=constraint)phase='brake';
 if(phase==='brake'){u={brake:true};if(r.v<.012){tunnelStop=state();break}}
 for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!u[k])game.releaseControl(k);
 game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});last=u;
}
A(tunnelStop&&!r.hit&&r.d>tunnel.from&&r.d<tunnel.to);A(game.toggleRearCheck());game.draw(16/9,false,'low');const {truck,actor}=viewScene();
const tunnelView={d:r.d,range:tunnel,stop:tunnelStop,...cameraClear(truck,actor)};
A(tunnelView.physicalEyeClear,'rear view must not enter actual tunnel structure');
console.log(JSON.stringify({DT,result,far,tunnelView,oldExpected}));game.dispose();
