import A from 'node:assert/strict';
import {test} from 'node:test';
import {Race,initPhysics} from './reef/sim.mjs';
import {reefGates,reefFlightRead} from './reef/reef-world-flight.mjs';
import {flightDisplay,flightPose} from './hub/air-instruments.mjs';
test('White Reef flight displays a chosen hint without steering; real crossing establishes the gate identity',async()=>{
 await initPhysics();
 const settings={freeFlight:true,freeLand:true,freeWater:true},p=new Race(settings),q=new Race(settings);
 try{
  const original=structuredClone(p.reefPlane);
  p.choose(1);q.choose(2);
  A.deepEqual(p.reefPlane,original);A.deepEqual(q.reefPlane,original);
  A.equal(p.flightRead().group,'airReef');A.equal(q.flightRead().group,'airCape');
  A.equal(reefGates.airReef[0].shape,'circle');A.equal(reefGates.airCape[0].shape,'diamond');
  for(let i=0;i<300&&!p.reefPlane.witness[0];i++){
   const keys={gas:true,right:i<24};p.step(keys);q.step(keys);A.deepEqual(p.reefPlane,q.reefPlane);
  }
  A.equal(p.stage,'air');A.equal(p.reefPlane.witness[0],'airCape');A.equal(q.reefPlane.witness[0],'airCape');
  A.equal(p.flightRead().group,'airCape');A.equal(q.flightRead().group,'airCape');
  const before=reefFlightRead(p.reefPlane,'airReef');
  for(let i=0;i<40;i++){p.step({gas:false,brake:true,descend:true,left:true});}
  const after=p.flightRead(),real=p.reefPlane;
  A.ok(after.height<before.height&&Math.abs(real.bank)>.01);
  A.ok(flightPose(real).includes('机头俯'));
  A.equal(flightDisplay({speedKmH:real.v*3.6,height:after.height,heading:after.heading}).speed,String(Math.round(real.v*3.6)));
 }finally{p.free();q.free();}
});
