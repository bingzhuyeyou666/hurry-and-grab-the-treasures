// CPU Three/production scenario regression: canonical game inputs only; no GPU or native browser claims.
import A from 'node:assert/strict';import * as T from 'three';import {reef as map} from './island-map/mission/reef/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
import {reefGates,REEF_STRIP} from './island-map/mission/reef/reef-world-flight.mjs'
import {axis,point,DT,V,keel} from './island-map/mission/reef/routes.mjs'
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
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),near=(x,lo,hi)=>clamp((x-lo)/(hi-lo),0,1),angler=x=>Math.atan2(Math.sin(x),Math.cos(x));
const control=(tar,yaw,rate=0,dead=.027)=>{const e=angler(tar-yaw)-rate;return {left:e>dead,right:e<-dead}};
const heading=(x,target,dist)=>Math.atan2(x-target,Math.max(2.2,dist));
function air(r,c){
 const p=r.reefPlane; const s=-p.z,groups=reefGates[r.preferAir];
 if(p.parked)return {interact:true};
 if(p.onDeck){
  const gap=p.z-12.7,cap=clamp(Math.sqrt(Math.max(0,gap-.29)*21),.115,10.6),y=heading(p.x,0,Math.max(3.8,p.v*.71));
  return {...control(y,p.yaw,-.16*p.turn,.018),gas:gap>-.05&&p.v<cap-.10,brake:p.v>cap+.07};
 }
 const n=p.witness.findIndex((k,i)=>k===null&&p.z>groups[i].z-2);
 const g=groups[n];
 let x=0,z=Math.max(0,p.z-20),h=V+.045;
 if(g){x=g.x;z=g.z;h=g.y;}
 else{
  const q=near(p.z,52,96);h=V-.35+(q*q)*(15.5-V);
 }
 let dy=p.dy,d=h-p.y;
 const wanted=clamp(d*1.56,-8.8,6.95);
 const candidate=control(heading(p.x,x,p.z-z),p.yaw,-.17*p.turn,.014);
 let cap=g?27: p.z>114?23:p.z>64?19.7:(c.keyboard?14.8:16.4);
 return {...candidate,gas:p.v<cap-.19,brake:p.v>cap+.19,descend:dy>wanted+.22,climb:dy<wanted-.22};
}
function land(r,branch){
 const p=r.location,v=r.v,s=r.s,z=s+clamp(v*.59+2.6,2.6,8.1);const goal=axis(branch,Math.min(z,214.2));
 const remain=213.65-s, cap=clamp(Math.sqrt(Math.max(0,remain-.28)*21),.123,branch==='sand'?9.2:13.9);
 const go=control(heading(p.x,goal,z-s),p.yaw,0,.024);
 return {...go,gas:remain>-.12&&v<cap-.13,brake:v>cap+.09,interact:s>=211.83&&s<214.72&&Math.abs(v)<=.138};
}
const goAxis=[226,240,251,267,284,310,355,386,410,427,446,475];
function lerp(x,coords,ys){
 for(let j=1;j<coords.length;j++)if(x<=coords[j]){let q=near(x,coords[j-1],coords[j]);return (1-q)*ys[j-1]+q*ys[j];}
 return ys.at(-1);
}
function water(r,c){
 const p=r.location,v=r.v,s=r.s,z=s+clamp(4.6+.5*v,4.6,14.0),who=r.rival(),rx=who.x;
 let goal=lerp(z,goAxis,[0,0,1.3,10.9,31,53,61,55,37,22,7,3]),gas=true,brake=false;
 const sense=r.pursuitRead();
 if(c.sea==='reef'){
  goal=axis('reef',z);
  if(z>273&&z<432){
    const align=[[278,3],[316,3],[321,0],[328,-2.45],[363,-2.45],[372,0],[382,2.45],[424,2.45],[433,0]];
    const k=lerp(z,align.map(a=>a[0]),align.map(a=>a[1]));
    goal+=k;
  }
 }
 let off=c.choice==='gap'&&sense?.ready?3.7:0;
 if(s>438)goal=(1-near(s,438,471))*goal+near(s,438,471)*(rx+off);
 if(c.recoverFromBeach&&s>283&&s<304&&r.groundings===0)goal=axis('reef',z)-2.7;
 if(c.recoverFromBeach&&r.hit&&r.hit.type==='shoal'){gas=false;return {gas,brake};}
 const d=heading(p.x,goal,z-s);
 const aligned=sense&&Math.abs(sense.side)<=sense.sideLimit&&sense.gap<30.1;
 const jam=aligned&&!r.pursuit?.heldJ&&sense?.next<=0&&sense.charges> (c.choice==='zero'||c.choice==='disable'?2:c.choice==='one'?1:0);
 const action=c.choice==='disable'&&aligned;
 if(c.choice==='gap'&&sense?.ready&&who.s-s<17&&Math.abs(p.x-rx)<3.1){gas=false;brake=true;}
 return {...control(d,p.yaw,0,.030),gas,brake,jam,action};
}

import {createDockTap} from './island-map/mission/dock-tap-rc4.mjs';
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(){},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const tap=createDockTap(),focus={},state=()=>({owner:game.marineItemAttempt(),focus,code:'KeyJ',allowed:!!game.marineItemAttempt()}),cfg={choice:'zero',sea:'outer',land:'bridge',keyboard:true};
const allow=()=>tap.take({...state(),steps:true});
const counts=()=>({charges:r.pursuit?.charges,events:r.events.filter(e=>e.id==='fleet-brake').length});
game.start('star_chart',{},()=>null,{physicalFinish:false,airControlMode:'keyboard'});
A.equal(game.marineItemAttempt(),null);let last={},prev='',before;
for(let i=0;i<120*91&&game.modelState().view==='run';i++){
 const ph=r.stage;if(ph!==prev){if(ph==='apron')game.choose(2);if(ph==='dock')game.choose(2);prev=ph;}
 if(ph==='sea'){
  const p=r.pursuitRead();if(p&&p.charges===2&&p.next<=0&&p.gap<30.1&&Math.abs(p.side)<=p.sideLimit){before=counts();break}
 }
 const u=ph==='air'?air(r,cfg):ph==='land'?land(r,cfg.land):ph==='sea'?water(r,cfg):{};
 if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');
 game.update(DT,{...u,airControlMode:'keyboard'});last=u;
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
