import test from 'node:test';import A from 'node:assert/strict';
import {Race,initPhysics} from './reef/sim.mjs';
import {reefGates} from './reef/reef-world-flight.mjs';
import {axis,DT,V,keel,minDraft} from './reef/routes.mjs';
await initPhysics();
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
const head=(x,z,X,Z)=>Math.atan2(x-X,z-Z);
const orient=h=>({x:0,y:Math.sin(h*.5),z:0,w:Math.cos(h*.5)});
const pos=r=>({x:r.location.x,z:r.location.z,yaw:r.location.yaw});
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
function driver(r){
 let last={};return {step(u={}){
  for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!u[k])r.releaseControl(k);
  r.step({...u,airControlMode:'keyboard'});last=u;},release(){r.releaseControl();}};
}
function sea(r,d){
 r.choose(2);r.setKeyboardAir();let stage='';
 for(let i=0;i<120*60&&r.stage!=='sea';i++){
  if(stage!==r.stage){stage=r.stage;if(stage==='apron'||stage==='dock')r.choose(2);}
  d.step(stage==='air'?air(r,{}):stage==='land'?land(r,'bridge'):{});
 }
 A.equal(r.stage,'sea');A.equal(r.passes,3);A.equal(r.land,'bridge');
}
function fixture(r,d,side,rapid=false){
 const f={x:side>0?7.45:-7.46,s:248,id:'visible-reef-entry-'+(side>0?'7.45':'-7.46')};
 let creep=false;
 for(let i=0;i<120*14&&r.stage==='sea';i++){
  const p=r.location,h=head(p.x,p.z,f.x,-f.s),dist=Math.hypot(p.x-f.x,p.z+f.s);
  const ahead=r.world.castShape(r.body.translation(),orient(p.yaw),{x:-Math.sin(p.yaw),y:0,z:-Math.cos(p.yaw)},r.shape,.003,6,false,undefined,undefined,r.collider,r.body,c=>r.refs.has(c.handle)&&c.isEnabled());
  const ours=ahead&&r.refs.get(ahead.collider.handle)?.id===f.id;
  if(!rapid&&ours&&ahead.time_of_impact<.35&&r.v<.40)creep=true;
  if(rapid){d.step({...control(h,p.yaw,0,.012),gas:r.v<5.5,brake:r.v>5.7});if(r.hit)return f;}
  else {
   const cap=creep?.22:clamp(Math.sqrt(Math.max(0,dist-1.88)*14),.20,7.2);
   d.step({...control(h,p.yaw,0,creep?.025:.012),gas:r.v<cap-(creep?0:.035),brake:r.v>cap+(creep?.04:.021)});
   if(r.reefSki.fixtureEscape?.id===f.id)return f;
  }
 }
 A.fail('actual approach did not reach original fixture');
}
function safe(r){A(r.depth>=minDraft);A(!r.world.intersectionWithShape(r.body.translation(),orient(r.location.yaw),r.shape,undefined,undefined,r.collider,r.body,c=>r.refs.has(c.handle)&&c.isEnabled()));}
test('White Reef both original entry poles can be escaped only by a fresh held brake, actual step sweeps and bounded retreat, then own steering',()=>{
 for(const side of [-1,1]){
  const r=create(),d=driver(r);try{
   sea(r,d);const f=fixture(r,d,side);A.equal(r.v,0);A(!r.hit);A.equal(r.strikes,0);
   // Establish an actual fully stopped, witnessed block.
   for(let i=0;i<48;i++)d.step({gas:true});const start=pos(r),route={...r.reefSki.course};A.equal(r.reefSki.fixtureEscape.id,f.id);
   for(let i=0;i<26;i++)d.step({brake:true});A(distance(start,pos(r))<.00003);
   for(let i=0;i<31;i++){d.step({brake:true});safe(r);}
   const mid=pos(r);A(distance(start,mid)>.24);
   // Full input loss while pressed: stale held brake may not restart.
   d.release();for(let i=0;i<40;i++)d.step({brake:true});A(distance(mid,pos(r))<.00003);
   d.step();const stop=pos(r);
   for(let i=0;i<50;i++)d.step({gas:true,brake:true});for(let i=0;i<35;i++)d.step({brake:true});
   A(distance(stop,pos(r))<.00003);
   d.step();for(let i=0;i<330;i++){d.step({brake:true});safe(r);}
   A(r.reefSki.fixtureEscape.finished);A(r.reefSki.fixtureEscape.distance>=2.395&&r.reefSki.fixtureEscape.distance<=2.401);
   A.deepEqual(r.reefSki.course,route);const gone=pos(r);for(let i=0;i<90;i++)d.step({brake:true});A(distance(gone,pos(r))<.00003);
   d.step();for(let i=0;i<650&&r.s<265;i++){const p=r.location,aim=head(p.x,p.z,-2.40,-Math.max(255,r.s+9));d.step({gas:r.v<6.0,brake:r.v>6.2,...control(aim,p.yaw,0,.018)});safe(r);}
   A(r.s>=265&&r.stage==='sea');A.equal(r.reefSki.fixtureEscape,null);A.equal(r.strikes,0);A.equal(r.groundings,0);A(!r.hit);
  }finally{r.free();}
 }
});
test('White Reef open-water brake never starts a reverse escape, and original high-speed fixture collision keeps the existing real retreat',()=>{
 const r=create(),d=driver(r);try{
  sea(r,d);const p=pos(r);for(let i=0;i<120;i++)d.step({brake:true});A(distance(p,pos(r))<.00003);A(!r.reefSki.fixtureEscape);
  d.step();for(let i=0;i<100;i++)d.step({gas:true});
  let old=r.s;for(let i=0;i<160;i++){d.step({brake:true});A(r.s>=old-.00004);old=r.s;}
  A(!r.reefSki.fixtureEscape);A.equal(r.v,0);
  const f=fixture(r,d,1,true);A.equal(r.hit?.id,f.id);A.equal(r.hit?.type,'fixture');A.equal(r.strikes,1);A(!r.reefSki.fixtureEscape);
  const at=pos(r);for(let i=0;i<170;i++)d.step({brake:true});A(!r.hit);A(distance(at,pos(r))>1);A.equal(r.strikes,1);A(!r.reefSki.fixtureEscape);
 }finally{r.free();}
});
