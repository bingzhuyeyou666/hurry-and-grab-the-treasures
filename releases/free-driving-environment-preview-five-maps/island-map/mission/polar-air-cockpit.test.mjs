import A from 'node:assert/strict';
import {test} from 'node:test';
import {Race,initPhysics} from './polar/sim.mjs';
import {polarFlightAdvice} from './polar/polar-world-flight.mjs';
import {flightDisplay,flightPose} from './hub/air-instruments.mjs';
test('night cockpit reads actual flight plus real gate count, not the similarly lit false gate',async()=>{
 await initPhysics();
 const arms=[];
 try{
  for(const leftSteps of [27,0]){
   const r=new Race({freeFlight:true,freeLand:true,freeWater:true});arms.push(r);
   for(let j=0;j<530&&!r.done&&r.polarPlane.marks[0]===null;j++)r.step({gas:true,climb:j<139,left:j<leftSteps});
   A.equal(r.stage,'air');A.ok(r.polarPlane.marks[0]!==null);
   const f=r.polarPlane,view=polarFlightAdvice(f);
   A.ok(view.height>56&&view.height<57);
   A.equal(flightDisplay({speedKmH:f.v*3.6,height:view.height,heading:view.heading}).speed,'126');
   A.equal(flightPose(f),'机头平 · 无侧倾');
  }
  A.equal(arms[0].polarPlane.marks[0],'real');A.equal(arms[0].passes,1);A.equal(arms[0].decoys,0);
  A.equal(arms[1].polarPlane.marks[0],'fake');A.equal(arms[1].passes,0);A.equal(arms[1].decoys,1);
  A.equal(arms[0].confirmed,false);A.equal(arms[1].confirmed,false);
 }finally{for(const r of arms)r.free();}
});
