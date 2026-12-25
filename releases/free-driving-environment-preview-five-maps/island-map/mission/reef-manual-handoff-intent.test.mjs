import test from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './reef/sim.mjs';
import {reefGates} from './reef/reef-world-flight.mjs';
import {DT,V,axis} from './reef/routes.mjs';
import {REEF_B2,canReefDock} from './reef/reef-world-pickup.mjs';
await initPhysics();
// Actual production free-flight/land Race from normal birth position;
// no injected poses, states, route stations or vehicle inventory.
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

const create=()=>new Race({freeFlight:true,freeLand:true,freeWater:true});
const tick=(r,u={})=>r.step({...u,airControlMode:'keyboard'});
function runway(r){
 for(let i=0;i<120*35&&r.stage==='air';i++){
  if(r.reefPlane.parked){
   for(let j=0;j<24;j++)tick(r);
   if(r.reefPlane.parked&&r.reefPlane.v===0)break;
  }
  tick(r,{...air(r,{}),interact:false});
 }
 A.equal(r.stage,'air');A(r.reefPlane.parked&&r.reefPlane.onDeck);
 A.equal(r.v,0);A.equal(r.passes,3);
}
function stopLand(r){
 let last={};
 for(let i=0;i<120*45&&r.stage==='land';i++){
  if(canReefDock(r)){
   r.releaseControl('brake');r.releaseControl('interact');
   for(let j=0;j<24;j++)tick(r);
   if(canReefDock(r)&&r.v===0)return;
  }
  const u={...land(r,'bridge'),interact:false};
  if(last.brake&&!u.brake)r.releaseControl('brake');
  tick(r,u);last=u;
 }
 throw Error('Real B2 not reached');
}
function landFromBirth(r){runway(r);tick(r,{interact:true});A.equal(r.stage,'apron');r.choose(2);
 while(r.stage==='apron')tick(r);A.equal(r.stage,'land');stopLand(r);}
test('White Reef real parked aircraft cannot board during a new gas command; release then fresh confirmation at unchanged stopped pose',()=>{
 const r=create();
 try{
  runway(r);const before={...r.location};
  tick(r,{gas:true,interact:true});
  A.equal(r.stage,'air');A(r.reefPlane.v>0);A(r.location.z<before.z);A.equal(r.actualPark,null);
  for(let j=0;j<24;j++)tick(r,{interact:true}); // still the same physical press
  A.equal(r.stage,'air');A.equal(r.v,0);A(r.reefPlane.parked);
  tick(r);const stopped={...r.location};
  tick(r,{interact:true});
  A.equal(r.stage,'apron');
  // The existing wrapped yaw can differ at floating-point precision.
  const {yaw,...pos}=stopped,{yaw:actualYaw,...actualPos}=r.actualPark;
  A.deepEqual(actualPos,pos);A(Math.abs(actualYaw-yaw)<1e-12);
  A.equal(r.events.filter(e=>e.id==='apron').length,1);
 }finally{r.free()}
});
test('White Reef actual stopped B2 driver can depart, back outside, return and deliberately confirm; gas/active reverse and early held confirm do not take control',()=>{
 const r=create();
 try{
  landFromBirth(r);const exact=r.s;tick(r,{gas:true,interact:true});
  A.equal(r.stage,'land');A(r.v>0&&r.s>exact);A.equal(r.actualDock,null);
  for(let j=0;j<24;j++)tick(r,{interact:true});
  A.equal(r.stage,'land');A.equal(r.v,0);A(canReefDock(r));
  tick(r);r.releaseControl('brake');
  for(let j=0;j<32;j++)tick(r,{brake:true});
  A(r.v<0);const backwards=r.s;
  tick(r,{brake:true,interact:true});
  A.equal(r.stage,'land');A(r.s<backwards&&r.v<0);
  A(!canReefDock(r));A.equal(r.actualDock,null);
  for(let j=0;j<360&&r.s>=REEF_B2.back-.25;j++)tick(r,{brake:true,interact:true});
  A.equal(r.stage,'land');A(r.s<REEF_B2.back);A(r.v<0);
  tick(r);r.releaseControl('interact');r.releaseControl('brake');
  for(let j=0;j<120&&r.v<0;j++)tick(r,{gas:true});
  A.equal(r.v,0);A(r.s<REEF_B2.back);
  tick(r,{interact:true});A.equal(r.stage,'land');A.equal(r.actualDock,null);
  tick(r);stopLand(r);const stopped={...r.location};
  A.equal(r.v,0);A(canReefDock(r));
  tick(r,{interact:true});
  A.equal(r.stage,'dock');A.deepEqual(r.actualDock,stopped);
  A.equal(r.events.filter(e=>e.id==='dock').length,1);
 }finally{r.free()}
});
test('Only the existing valid visible B2 forward stationary box is admissible; old positive stop tolerance remains, signed backing or armed reverse is not parked',()=>{
 const q={reefTruck:{reverse:0},hit:null,v:0,location:{x:0,y:V,z:-213.2,yaw:0}};
 A(canReefDock(q));A(canReefDock({...q,v:REEF_B2.max}));
 A(!canReefDock({...q,v:-.001}));A(!canReefDock({...q,reefTruck:{reverse:.265}}));
 for(const l of [{x:1.3},{z:-214.85},{z:-211.69},{yaw:Math.PI},{y:V+.21}])A(!canReefDock({...q,location:{...q.location,...l}}));
 A(!canReefDock({...q,v:.141}));A(!canReefDock({...q,hit:{id:'guard'}}));
});
