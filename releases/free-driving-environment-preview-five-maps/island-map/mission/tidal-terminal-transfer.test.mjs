import {test} from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './tidal/sim.mjs';
import {ATV} from './tidal/atv-course.mjs';
import {DT} from './tidal/routes.mjs';
test('Tide Port records the exact lost transfer clock, independently of navigation choices and retry',async()=>{
 await initPhysics();const r=new Race({atvTrial:true,freeAir:true,freeTruck:true,freeBoat:true});
 try{
  r.setLandVehicle(ATV);r.enter('apron');for(let i=0;i<123;i++)r.step({});const k=r.timeInStage,t=r.t;
  A.equal(r.stage,'apron');r.enter('lost');A.deepEqual(r.terminalView,{stage:'apron',timeInStage:k});A(Object.isFrozen(r.terminalView));A.equal(r.timeInStage,0);A.equal(r.t,t);A.equal(r.tagged,false);
  r.reset();A.equal(r.terminalView,null);A.equal(r.stage,'air');A.equal(r.t,0);
  r.enter('dock');for(let i=0;i<72;i++)r.step({});const dockTime=r.timeInStage;r.enter('lost');A.deepEqual(r.terminalView,{stage:'dock',timeInStage:dockTime});
 }finally{r.free();}
});
test('Tide Port retains the identical real ATV body and pose on loss, not a substitute physics state',async()=>{
 await initPhysics();const r=new Race({atvTrial:true,freeAir:true,freeTruck:true,freeBoat:true});
 try{
  r.setLandVehicle(ATV);r.enter('land');for(let i=0;i<48;i++)r.step({gas:true,right:true});const body=r.body,driver=r.atv,pose=body.translation(),t=r.t;
  A(body&&driver);r.enter('lost');A.equal(r.terminalView.stage,'land');A.equal(r.body,body);A.equal(r.atv,driver);A.deepEqual(r.body.translation(),pose);A.equal(r.t,t);A.equal(r.v,0);r.step({gas:true});A.deepEqual(r.body.translation(),pose);A.equal(r.t,t);
  r.reset();A.equal(r.terminalView,null);A.equal(r.atv,null);
 }finally{r.free();}
});
