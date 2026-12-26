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
import {polarSkiTouchesShelf,polarRenderedBed} from './island-map/mission/polar/polar-world-ski.mjs';
const c={land:'scenic',target:'star_chart',physical:process.env.BANK_PHYSICAL!=='0',fakeAll:process.env.BANK_UNCONFIRMED==='1'};
const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(progress);const hunt=progress.beginHunt({id:'polar-independent-actual-shelf'});
game.start(hunt.targetId,{},()=>null,{airControlMode:'keyboard',airTurnScale:1.35,physicalFinish:c.physical});game.choose(2);
const mem={q:0},items=[],segments=[],dig=createHash('sha256');let last={},n=0,prev='';
function step(cmd){
 for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!cmd[k])game.releaseControl(k);
 const input=Object.fromEntries(Object.entries(cmd).filter(([k,v])=>v===true));const key=JSON.stringify(input);
 if(segments.at(-1)?.key===key)segments.at(-1).steps++;else segments.push({key,steps:1,input});
 realStep(game,r,cmd,items);last=cmd;n++;
 dig.update(JSON.stringify([r.t,r.stage,r.passes,r.location,r.v,r.hit?.id??null,r.confirmed,r.rival(),r.illusion()])+String.fromCharCode(10));
}
while(game.modelState().view==='run'&&r.stage!=='sea'&&n<10000){
 const ph=r.stage;if(ph!==prev){if(ph==='dock')game.choose(1);prev=ph;}
 let u=ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):{};
 if(ph==='land')u=polarCanDock(r)&&r.v===0?{interact:true}:{...u,interact:false};step(u);
}
A.equal(r.stage,'sea');function range(){const {x,z,yaw}=r.location;for(let a=0;a<15;a+=.025)if(polarSkiTouchesShelf(x-Math.sin(yaw)*a,z-Math.cos(yaw)*a,yaw))return +a.toFixed(3);return 15;}
const shot=()=>{const state=game.modelState(),description=map.describe(state,id=>id==='brake'?'I':id==='gas'?'O':id);return {n,t:r.t,stage:r.stage,x:r.location.x,z:r.location.z,yaw:r.location.yaw,v:r.v,ground:r.polarSki?.groundSpeed,hit:r.hit?.id??null,pier:r.polarSki?.pierBack??null,bankAhead:range(),strikes:r.strikes,passes:r.passes,confirmation:r.confirmed,identity:state.pursuitIdentity,objectiveDistance:state.objectiveDistance,hp:state.pursuit?.hp??null,sea:r.sea,actualFlowRegion:r.wind?.region??null,limit:state.limit,hud:description.warning,status:description.status};};
const sea=shot();
function sceneEvidence(){
 game.draw(16/9,false,'low');const scene=out.scene;scene.updateMatrixWorld(true);const meshes=[];
 scene.traverseVisible(o=>{if(o.isMesh&&o.geometry.attributes.driftR48&&o.geometry.attributes.coldBank)meshes.push(o);});A(meshes.length);
 const ray=new T.Raycaster(),vec=(...v)=>new T.Vector3(...v);const {x,z,yaw}=r.location,a=Math.cos(yaw),b=Math.sin(yaw);
 const samples=[];
 for(const move of [0,.035,-.035,-.25])for(const [u,f]of [[-.40,-.84],[.40,-.84],[-.40,0],[.40,0],[-.40,.86],[.40,.86],[0,-1.031],[0,1.052]]){
  const X=x+u*a+(f-move)*b,Z=z+(f-move)*a-u*b,physical=polarRenderedBed(X,Z);
  ray.set(vec(X,250,Z),vec(0,-1,0));const q=ray.intersectObjects(meshes,false)[0];A(q);samples.push({offset:move,fore:f,side:u,x:X,z:Z,originalVisibleTerrain:q.point.y,sampleHeight:physical,delta:q.point.y-physical});
 }
 return {meshCount:meshes.length,samples,initialBank:polarSkiTouchesShelf(x,z,yaw),forwardBank:polarSkiTouchesShelf(x-Math.sin(yaw)*.035,z-Math.cos(yaw)*.035,yaw),rearBank:polarSkiTouchesShelf(x+Math.sin(yaw)*.035,z+Math.cos(yaw)*.035,yaw),camera:out.camera.position.toArray()};
}
import {localToWorld} from './island-map/mission/polar/harbor-works-layout.mjs';
if(process.env.BANK_PIER==='1'){
 const goal=localToWorld(-16,.35,0),rot=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
 const dist=()=>{const {yaw}=r.location,a=r.body.translation();const c=r.world.castShape(a,rot(yaw),{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)},r.shape,.004,20,false,undefined,undefined,r.collider,r.body,o=>r.refs.has(o.handle)&&o.isEnabled());return {d:c?.time_of_impact??20,id:c?r.refs.get(c.collider.handle)?.id:null};};
 const samples=[];let first=null;
 for(let k=0;k<2500&&game.modelState().view==='run';k++){
  const loc=r.location,h=head(loc.x,loc.z,goal[0],goal[2]),q=dist(),cap=q.d<1?.22:q.d<5?2:8;
  step({...ctrl(loc.yaw,h,.025),gas:r.v<cap-.055,brake:r.v>cap+.055});
  if(k%240===0||r.hit&&r.hit.at===r.t)samples.push({...shot(),front:q});
  if(r.polarSki?.pierBack?.mode==='stop'){first=shot();break;}
 }
 const front=dist();A(first&&front.id==='harbor-works-slab'&&!first.pier.obstacle);
 const stages=[];
 for(const [id,u,n]of [['brake',{brake:true},70],['release',{},5],['repress',{brake:true},480],['release-after',{},15]]){
  const before=shot();for(let i=0;i<n&&game.modelState().view==='run';i++)step(u);stages.push({id,before,after:shot()});
 }
 console.log(JSON.stringify({pier:true,goal,sea,approach:samples,first,front,stages,final:shot(),result:game.result(),hash:dig.digest('hex'),steps:n,segments:segments.map(({steps,input})=>({steps,input}))}));game.dispose();process.exit(0);
}
if(process.env.BANK_FAST==='1'){
 let first=null,path=[];
 for(let k=0;k<1800&&game.modelState().view==='run';k++){
  const loc=r.location,target=k<230?head(loc.x,loc.z,-45,-176):Math.PI/2;
  step({...ctrl(loc.yaw,target,.025),gas:r.v<8.945,brake:r.v>9.055});if(r.hit){first=shot();break;}
 }
 A(first&&first.hit==='fjord-bank'&&first.strikes===1&&!first.pier);
 for(let i=0;i<200&&game.modelState().view==='run';i++){step({});if(i%40===39)path.push(shot());}
 console.log(JSON.stringify({fast:true,sea,first,path,final:shot(),result:game.result(),hash:dig.digest('hex'),steps:n,segments:segments.map(({steps,input})=>({steps,input}))}));game.dispose();process.exit(0);
}
let stable=0,history=[];
for(let k=0;k<2600&&game.modelState().view==='run';k++){
 const loc=r.location,dist=range(),target=k<230?head(loc.x,loc.z,-45,-176):Math.PI/2,cap=dist<1.1?.24:dist<5?2:9;
 const u={...ctrl(loc.yaw,target,.025),gas:r.v<cap-.055,brake:r.v>cap+.055};
 const at={x:loc.x,z:loc.z};step(u);
 if(Math.hypot(r.location.x-at.x,r.location.z-at.z)<.00008&&u.gas&&dist<.08&&!r.hit)stable++;else stable=0;
 if(k%240===0||r.hit&&r.hit.at===r.t||stable===20)history.push(shot());if(stable>=20)break;
}
A.equal(stable,20);const at=shot(),geometry=sceneEvidence(),old=process.env.BANK_VERSION==='old',replay=[];
const actions=old?[['idle',{},40],['left-forward',{gas:true,left:true},120],['right-forward',{gas:true,right:true},120],['first-brake',{brake:true},80],['release',{},5],['brake-repress',{brake:true},320],['forward-again',{gas:true,left:true},120]]:[
 ['idle',{},12],['left-forward',{gas:true,left:true},30],['right-forward',{gas:true,right:true},30],['first-brake',{brake:true},80],['release',{},5],['brake-repress',{brake:true},550],['release-after-back',{},12],['turn-right',{slowTurn:true},250],['water-rejoin',{open:true},1100],['real-quiet-channel',{toLane:true},340]];
for(const [name,cmd,steps]of actions){
 const before=shot();let maxGround=0,allCurrentWater=true;
 for(let i=0;i<steps&&game.modelState().view==='run';i++){
  let u=cmd;
  if(cmd.slowTurn)u={right:true,gas:r.v<3.38,brake:r.v>3.55};
  if(cmd.open){const loc=r.location,target=head(loc.x,loc.z,-7,-212);u={...ctrl(loc.yaw,target,.025),gas:r.v<9.3,brake:r.v>9.55};}
  if(cmd.toLane){const loc=r.location,target=head(loc.x,loc.z,-15,-231);u={...ctrl(loc.yaw,target,.025),gas:r.v<9.3,brake:r.v>9.55};}

  step(u);allCurrentWater&&=!polarSkiTouchesShelf(r.location.x,r.location.z,r.location.yaw);maxGround=Math.max(maxGround,r.polarSki?.groundSpeed??0);
  if(cmd.open&&Math.abs(r.location.x+7)<4&&r.s>=205&&r.s<=220)break;
  if(cmd.toLane&&r.sea==='quiet'&&r.s>222)break;
 }
 replay.push({name,before,after:shot(),maxGround,allCurrentWater});
}
console.log(JSON.stringify({old,sea,approach:history,at,geometry,replay,final:shot(),result:game.result(),hash:dig.digest('hex'),steps:n,DT,segments:segments.map(({steps,input})=>({steps,input}))}));game.dispose();
