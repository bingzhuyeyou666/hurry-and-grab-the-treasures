import A from 'node:assert/strict';import * as T from 'three';import {polar as map} from './island-map/mission/polar/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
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
const quietLine=Array.from({length:Math.ceil(course.quiet[1]*3)+1},(_,i)=>point('quiet',Math.min(course.quiet[1],i/3)));
function water(r,c){
 const p=r.location,s=r.s,z=-s,v=r.v,f=c.choice==='fakeBoat'?r.illusion():r.rival(),read=r.pursuitRead();
 let x=s<354?0:f.x;
 if(c.choice==='bank')x=s<177?0:-57;
 if(c.choice==='gap'&&read?.ready&&s>365)x=f.x+(r.token===0?7:-7);
 const near=clamp(v*.46+5,5,13);
 if(c.quiet&&s<358){const ahead=s+near;let best=quietLine[0],dist=Infinity;for(const q of quietLine){const d=Math.abs(-q.z-ahead);if(d<dist){best=q;dist=d;}}x=best.x+(s>258&&s<297?-2.55:0);}
 const th=head(p.x,p.z,x,z-near);
 const ok=read&&Math.abs(read.side)<=read.sideLimit&&read.gap<=30.1;
 const jam=ok&&!r.pursuit?.heldJ&&read.next<=0&&read.charges>(c.choice==='zero'||c.choice==='disable'?2:c.choice==='one'?1:0);
 const action=c.choice==='disable'&&ok;
 if(c.quiet&&s<357)return {...ctrl(p.yaw,th,.028),gas:v<14.2,brake:v>14.7};
 if(c.linger&&r.sea&&r.confirmed&&s>377&&f.s-s<19.5&&f.s-s>8.0&&polarLookback(r)!==0)return {...ctrl(p.yaw,th,.028),gas:v<8.25,brake:v>8.45,jam,action};
 if(c.secondary&&!r.confirmed&&s>=348)return {...ctrl(p.yaw,th,.028),gas:v<6.1,brake:v>6.8};
 return {...ctrl(p.yaw,th,.028),gas:true,brake:false,jam,action};
}








import {createDockTap} from './island-map/mission/dock-tap-rc4.mjs';
import {pursuitCandidate} from './island-map/mission/maps/sea-pursuit.mjs';
import {createProgress} from './island-map/mission/hub/progress.js';
import {polarLookback} from './island-map/mission/polar/lookback.mjs';
import {polarCanDock} from './island-map/mission/polar/polar-free-pickup.mjs';
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(){},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const tap=createDockTap(),focus={},state=()=>({owner:game.marineItemAttempt(),focus,code:'KeyJ',allowed:!!game.marineItemAttempt()}),take=()=>tap.take({...state(),steps:true});
const use=()=>A.equal(tap.offer({...state(),trusted:true,repeat:false,held:false}),true);
const counts=()=>({charges:r.pursuit?.charges,events:r.events.filter(e=>e.id==='fleet-brake').length});
const tick=u=>game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});
const input=(ph,c,mem)=>ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):ph==='sea'?water(r,c):{};
function control(ph,c,mem,last){let u=input(ph,c,mem);if(ph==='land')u=polarCanDock(r)&&r.v===0?{interact:true}:{...u,interact:false};for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!u[k])game.releaseControl(k);return u;}
const out={};let prev='',last={},mem={q:0},cfg={choice:'zero',fakeAll:true,secondary:true};
game.start('bridge_plaque',{},()=>null,{physicalFinish:false,airControlMode:'keyboard'});game.choose(2);let early=false,found=false;
for(let i=0;i<120*91&&game.modelState().view==='run';i++){
 const ph=r.stage;if(ph!==prev){if(ph==='dock')game.choose(1);prev=ph;}
 if(ph==='sea'&&!early){
  early=true;const st=game.modelState();A.equal(st.confirmed,false);A.equal(st.pursuitIdentity,null);A.equal(st.objectiveDistance,null);A.equal(st.pursuit.hp,null);
  A.deepEqual(counts(),{charges:2,events:0});use();game.update(DT,{},null,take);A.deepEqual(counts(),{charges:2,events:0});
  const after=game.modelState();A.equal(after.confirmed,false);A.equal(after.pursuitIdentity,null);A.equal(after.objectiveDistance,null);A.equal(after.pursuit.hp,null);
  out.unidentifiedFarNoUseOrReveal=true;
 }
 if(ph==='sea'&&r.confirmed===true){
  const p=r.pursuitRead();
  if(p&&p.charges===2&&p.next<=0&&p.gap<=30.1&&Math.abs(p.side)<=p.sideLimit){
   A(r.events.some(e=>e.id==='secondary-scan'));found=true;const begin=counts();use();game.update(DT*.4,{},null,take);A(tap.active());A.deepEqual(counts(),begin);
   game.update(DT*.6,{},null,take);A(!tap.active());A.deepEqual(counts(),{charges:1,events:1});
   A.equal(game.modelState().confirmed,true);out.actualSecondaryThenOneEdge=true;break;
  }
 }
 if(r.done)break;const u=control(ph,cfg,mem,last);tick(u);last=u;
}
A(early&&found);game.start('bridge_plaque',{},()=>null,{physicalFinish:false,airControlMode:'keyboard'});game.choose(2);tap.clear();
cfg={choice:'fakeBoat'};prev='';last={};mem={q:0};let falseUses=0;
for(let i=0;i<120*91&&game.modelState().view==='run';i++){
 const ph=r.stage;if(ph!==prev){if(ph==='dock')game.choose(1);prev=ph;}
 const u=control(ph,cfg,mem,last);
 if(ph==='sea'&&u.jam){
  A.equal(pursuitCandidate(r.pursuit,r.location.x),r.pursuit.alternate);const b=counts(),chain=r.pursuit.real.chain,confirmed=r.confirmed;
  use();game.update(DT,{...u,jam:false,airControlMode:'keyboard',airTurnScale:1.35},null,take);
  const a=counts();A.equal(a.charges,b.charges-1);A.equal(a.events,b.events+1);A.equal(r.pursuit.real.chain,chain);A.equal(r.confirmed,confirmed);falseUses++;
 }else tick(u);
 last=u;
}
A.equal(game.result()?.outcome,'lost');A.equal(game.result()?.reason,'polar-decoy');A.equal(falseUses,2);
const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId==='bridge_plaque');const hunt=progress.beginHunt({id:'actual-false-candidate-edge'});const result=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...game.result()});
A.equal(result.reward,0);A.equal(progress.getCollection().discovered,0);out.falseCandidateOriginalTwoUsesAndLostWithoutRetargeting=true;out.falseCandidateFailureReward=0;
console.log(JSON.stringify(out));game.dispose();
