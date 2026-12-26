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

import {ridgeSkiTouchesBank} from './island-map/mission/ridge/ridge-world-ski.mjs';
import {ridgeForeshoreHeight62 as waterBed} from './island-map/mission/ridge/foreshore-r62.mjs';
const out={},renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},getRenderTarget(){return null},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});const cfg={keyboard:true,land:'scenic'};
const p=createProgress({storage:null,requireHunt:true,random:()=>.2}),h=p.beginHunt({id:'ridge-free-active-recovery'});A(h.ok);
game.start(h.targetId,{},()=>null,{physicalFinish:process.env.BANK_PHYSICAL==='1',airControlMode:'keyboard',airTurnScale:1.35});
const memo={q:0},items=[];let last={},n=0,segments=[],digest=createHash('sha256');function step(u){if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');const pressed=Object.fromEntries(Object.entries(u).filter(([k,v])=>v===true));const key=JSON.stringify(pressed);if(segments.at(-1)?.key===key)segments.at(-1).steps++;else segments.push({key,steps:1,input:pressed});realStep(game,r,u,items);last=u;n++;digest.update(JSON.stringify([r.t,r.stage,r.passes,r.location,r.v,r.hit?.id??null])+String.fromCharCode(10));}
while(game.modelState().view==='run'&&r.stage!=='sea'&&n<10000){step(r.stage==='air'?flight(r,cfg):r.stage==='land'?land(r,cfg,memo):{});}
A.equal(r.stage,'sea');function range(){const {x,z,yaw}=r.location;for(let a=0;a<15;a+=.025)if(ridgeSkiTouchesBank(x-Math.sin(yaw)*a,z-Math.cos(yaw)*a,yaw))return +a.toFixed(3);return 15;}
const shot=()=>({n,t:r.t,stage:r.stage,x:r.location.x,z:r.location.z,yaw:r.location.yaw,v:r.v,ground:r.ridgeSki?.groundSpeed,hit:r.hit?.id??null,escape:r.ridgeSki?.bridgeEscape??null,bankAhead:range(),strikes:r.strikes,passes:r.passes,hud:map.describe(game.modelState(),k=>k==='brake'?'I':k==='gas'?'O':k,{guide:false}).warning});
const sea=shot();
function sceneEvidence(){
 game.draw(16/9,false,'low');const scene=out.scene;scene.updateMatrixWorld(true);const meshes=[];
 scene.traverseVisible(o=>{if(o.isMesh&&o.geometry.attributes.ridgeStone62)meshes.push(o);});
 A(meshes.length>0);const ray=new T.Raycaster(),vec=(...x)=>new T.Vector3(...x);const {x,z,yaw}=r.location;
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
 const samples=[];
 for(const move of [0,.035,-.035,-.25])for(const a of [-1.135*.82,0,1.135*.85])for(const b of [-.462*.81,.462*.81]){
  const X=x+fx*(a+move)+rx*b,Z=z+fz*(a+move)+rz*b,physical=waterBed(X,-Z);
  ray.set(vec(X,200,Z),vec(0,-1,0));const q=ray.intersectObjects(meshes,false)[0];A(q);samples.push({offset:move,fore:a,side:b,x:X,z:Z,originalVisibleTerrain:q.point.y,sampleHeight:physical,delta:q.point.y-physical});
 }
 return {actualTerrainTriangleMeshes:meshes.length,actualVisibleTerrainSamples:samples,actualInitialHullBankOverlap:ridgeSkiTouchesBank(x,z,yaw),actualForwardBankOverlap:ridgeSkiTouchesBank(x+fx*.035,z+fz*.035,yaw),actualRearBankOverlap:ridgeSkiTouchesBank(x-fx*.035,z-fz*.035,yaw),camera:out.camera.position.toArray()};
}
if(process.env.BANK_FAST==='1'){
 const path=[];let first=null;
 for(let k=0;k<1600&&game.modelState().view==='run';k++){
  const loc=r.location,need=k<220?head(loc.x,loc.z,-32,-174):Math.PI/2;
  step({...ctrl(loc.yaw,need,.025),gas:r.v<8.95,brake:r.v>9.055});
  if(r.hit){first=shot();break;}
 }
 A(first&&first.hit==='lake-bank'&&first.strikes===1&&!first.escape);
 for(let k=0;k<200&&game.modelState().view==='run';k++){step({});if(k%40===39)path.push(shot());}
 console.log(JSON.stringify({fast:true,sea,first,path,final:shot(),result:game.result(),hash:digest.digest('hex'),steps:n,segments:segments.map(({steps,input})=>({steps,input}))}));game.dispose();process.exit(0);
}
let still=0,history=[];
for(let k=0;k<2200&&game.modelState().view==='run';k++){
 const loc=r.location,dist=range(),cap=dist<1.50?.24:dist<5?2.0:9;
 const need=k<220?head(loc.x,loc.z,-32,-174):Math.PI/2;
 const u={...ctrl(loc.yaw,need,.025),gas:r.v<cap-.055,brake:r.v>cap+.055};
 const before={x:loc.x,z:loc.z};step(u);
 if(Math.hypot(r.location.x-before.x,r.location.z-before.z)<.00008&&u.gas&&dist<.08&&!r.hit)still++;else still=0;
 if(k%180===0||r.hit&&r.hit.at===r.t||still===20)history.push(shot());
 if(still>=20)break;
}
A.equal(still,20);const at=shot(),geometry=sceneEvidence(),replay=[];
const old=process.env.BANK_VERSION==='old';
const actions=old?[['idle',{},40],['left-forward',{gas:true,left:true},120],['right-forward',{gas:true,right:true},120],['brake',{brake:true},80],['release',{},5],['brake-again',{brake:true},175],['left-forward-repeat',{gas:true,left:true},120]]:[
 ['idle',{},12],['left-forward',{gas:true,left:true},30],['right-forward',{gas:true,right:true},30],['brake-no-reverse-until-release',{brake:true},80],['release',{},5],['active-brake-repress',{brake:true},550],['release-after-back',{},12],['turn-right-after-recover',{slowTurn:true},250],['return-toward-clear-water',{turnOpen:true},140]];
for(const [name,u,steps]of actions){
 const before=shot();let minBed=Infinity,maxGround=0;for(let k=0;k<steps&&game.modelState().view==='run';k++){let command=u;
 if(u.slowTurn)command={right:true,gas:r.v<3.38,brake:r.v>3.55};
 if(u.turnOpen)command={...ctrl(r.location.yaw,head(r.location.x,r.location.z,-25,r.location.z-1),.025),gas:r.v<5.1,brake:r.v>5.4};
 step(command);A(!ridgeSkiTouchesBank(r.location.x,r.location.z,r.location.yaw));minBed=Math.min(minBed,range());maxGround=Math.max(maxGround,r.ridgeSki?.groundSpeed??0);}
 replay.push({name,before,after:shot(),maxGround,minBed});
}
console.log(JSON.stringify({old,sea,approach:history,at,geometry,replay,final:shot(),result:game.result(),traceHash:digest.digest('hex'),DT,segments:segments.map(({steps,input})=>({steps,input})),steps:n}));
game.dispose();
