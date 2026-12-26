// CPU Three/production scenario regression: canonical game inputs only; no GPU or native browser claims.
import A from 'node:assert/strict';import * as T from 'three';import {ridge as map} from './island-map/mission/ridge/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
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



import {createDockTap} from './island-map/mission/dock-tap-rc4.mjs';
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(){},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const tap=createDockTap(),focus={},state=()=>({owner:game.marineItemAttempt(),focus,code:'KeyJ',allowed:!!game.marineItemAttempt()}),cfg={choice:'zero',land:'scenic'},mem={q:0};
const allow=()=>tap.take({...state(),steps:true});
const counts=()=>({charges:r.pursuit?.charges,events:r.events.filter(e=>e.id==='fleet-brake').length});
game.start('star_chart',{},()=>null,{physicalFinish:false,airControlMode:'keyboard'});
game.choose(2);A.equal(game.marineItemAttempt(),null);let last={},prev='',before;
for(let i=0;i<120*91&&game.modelState().view==='run';i++){
 const ph=r.stage;if(ph!==prev){prev=ph;}
 if(ph==='sea'){
  const p=r.pursuitRead();if(p&&p.charges===2&&p.next<=0&&p.gap<30.1&&Math.abs(p.side)<=p.sideLimit){before=counts();break}
 }
 const u=ph==='air'?flight(r,cfg):ph==='land'?land(r,cfg,mem):ph==='sea'?water(r,cfg):{};
 if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');
 game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});last=u;
}
A.deepEqual(before,{charges:2,events:0});const attempt=game.marineItemAttempt();A(attempt);A.equal(game.modelState().phase,'sea');
// Only trusted fresh edges; repeat and simultaneous pending edges never bank uses.
A.equal(tap.offer({...state(),trusted:false,repeat:false,held:false}),false);
A.equal(tap.offer({...state(),trusted:true,repeat:true,held:false}),false);
A.equal(tap.offer({...state(),trusted:true,repeat:false,held:true}),false);
A.equal(tap.offer({...state(),trusted:true,repeat:false,held:false}),true);
A.equal(tap.offer({...state(),trusted:true,repeat:false,held:false}),false);
game.update(DT*.4,{},null,allow);A(tap.active());A.deepEqual(counts(),before);
game.update(DT*.6,{},null,allow);A(!tap.active());A.deepEqual(counts(),{charges:1,events:1});
// A normal held input is not a fresh edge on each subsequent fixed step.
for(let i=0;i<4;i++)game.update(DT,{jam:true},null,allow);
A.deepEqual(counts(),{charges:1,events:1});
A.equal(game.pause(),true);A.equal(game.marineItemAttempt(),null);A.equal(tap.offer({...state(),trusted:true,repeat:false,held:false}),false);A.equal(game.resume(),true);
A.equal(game.marineItemAttempt(),attempt);
game.start('star_chart',{},()=>null,{physicalFinish:false,airControlMode:'keyboard'});A.equal(game.marineItemAttempt(),null);A.equal(game.result(),null);
console.log(JSON.stringify({before,after:{charges:1,events:1},realSeaReached:true,heldDuplicates:false,pausedUnavailable:true,substepNotConsumed:true,cleanFreshAttempt:true}));game.dispose();
