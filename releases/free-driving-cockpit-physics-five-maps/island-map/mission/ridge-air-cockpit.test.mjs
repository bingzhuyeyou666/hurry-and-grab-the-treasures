import A from 'node:assert/strict';
import {test} from 'node:test';
import {Race,initPhysics} from './ridge/sim.mjs';
import {meshHeight} from './ridge/terrain-data.mjs';
import {flightDisplay,flightPose} from './hub/air-instruments.mjs';
import {flightAdvice} from './ridge/ridge-world-flight.mjs';
test('Cloud Ridge cockpit reads its live flight, including original terrain directly below, not a wind indicator', async()=>{
 await initPhysics();
 const r=new Race({freeFlight:true,freeWater:true,freeTruck:true});
 const read=()=>({f:flightAdvice(r.ridgePlane),v:r.ridgePlane.v,pose:flightPose(r.ridgePlane),
  below:r.ridgePlane.y-meshHeight(r.ridgePlane.x,-r.ridgePlane.z)});
 try{
  for(let k=0;k<64;k++)r.step({gas:true});
  const a=read();A.ok(a.below>0);A.equal(a.pose,'机头平 · 无侧倾');
  for(let k=0;k<49;k++)r.step({gas:true,climb:true,right:true});
  const b=read();A.equal(r.stage,'air');A.ok(b.v>a.v&&b.f.height>a.f.height&&b.f.heading!==a.f.heading);
  A.notEqual(Math.round(b.below),Math.round(a.below));A.match(b.pose,/机头仰 \d+° · 右倾 \d+°/);
  A.equal(r.wind.along,0);A.equal(r.wind.across,0); // the original air stage has no wind model.
  A.equal(flightDisplay({speedKmH:b.v*3.6,height:b.f.height,heading:b.f.heading}).speed,String(Math.round(b.v*3.6)));
 }finally{r.free();}
});
