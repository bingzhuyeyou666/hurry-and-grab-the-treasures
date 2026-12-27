import {test} from 'node:test';
import A from 'node:assert/strict';
import {newPickupControl,commandPickup,PICKUP_REST_EPS,PICKUP_REVERSE_STEPS} from './pickup-control-rc1.mjs';
import {createWorldPickup} from './world-pickup.mjs';
const dt=1/60;
const tick=(s,speed,brake=true,gas=false,world=true)=>commandPickup(s,{speed,brake,gas,cap:2.56,steer:0,dt,keepServiceBrake:world}).speed;
test('The real observed ordinary world pickup astern speed on a fresh service depression stops once, without automatic reversal during that same press',()=>{
 const s=newPickupControl();let v=-.7433333333333333;
 for(let i=0;i<90;i++)v=tick(s,v);
 A.equal(v,0);A(s.holdStop);A.equal(s.reverseSteps,0);
 v=tick(s,v,false);A(!s.holdStop);for(let i=0;i<PICKUP_REVERSE_STEPS;i++)v=tick(s,v);A.equal(v,0);v=tick(s,v);A(v<0);
});
test('An already armed intentional reverse is not mistaken for a fresh brake; legacy and deliberate dual pedal transitions are unchanged',()=>{
 const s=newPickupControl();let v=0;for(let i=0;i<100;i++)v=tick(s,v);A.equal(v,-.92);A(!s.holdStop);
 for(let i=0;i<30;i++)v=tick(s,v);A.equal(v,-.92);
 const legacy=newPickupControl();v=-.7433333333333333;for(let i=0;i<90;i++)v=tick(legacy,v,true,false,false);A.equal(v,-.92);
 const dual=newPickupControl();v=2.43;for(let i=0;i<90;i++)v=tick(dual,v,true,true);A.equal(v,0);A(!dual.holdStop);for(let i=0;i<60;i++)v=tick(dual,v);A.equal(v,-.92);
});
test('Physical key release between fixed updates rearms a new astern service stop in the actual world-arc chassis, preserving accepted distance and wheel phases',()=>{
 // Small independent clear-surface exercise. The actual quay/GLB/berth
 // and ordinary production menu are verified by the separate real route.
 const m=createWorldPickup({x:0,z:0,y:3,h:0},p=>({y:3,id:null}));
 for(let i=0;i<80;i++)m.step({brake:true},dt);A.equal(m.read().speed,-.92);
 const before=m.read();m.releaseBrake();m.step({brake:true},dt);A(m.read().speed>before.speed&&m.read().speed<0);
 for(let i=0;i<30;i++)m.step({brake:true},dt);const stopped=m.read();A.equal(stopped.speed,0);A(stopped.z<before.z&&before.z-stopped.z<.13);
 for(let i=0;i<120;i++)m.step({brake:true},dt);const later=m.read();A.deepEqual(later,stopped);
 m.releaseBrake();for(let i=0;i<45;i++)m.step({brake:true},dt);A(m.read().speed<-.8);A(m.read().z<stopped.z);A(m.read().wheelTravel.every((q,i)=>q<stopped.wheelTravel[i]));
});
