import {test} from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './ridge/sim.mjs';
import {DT} from './ridge/routes.mjs';
test('Ridge failure preserves the actual transfer phase and animation time without changing time limit or driver state',async()=>{
 await initPhysics();const r=new Race({freeFlight:true,freeTruck:true,freeWater:true});
 try{
  r.enter('apron');for(let i=0;i<100;i++)r.step({});const t=r.t,k=r.timeInStage;
  r.enter('lost');A.deepEqual(r.terminalView,{stage:'apron',timeInStage:k});A(Object.isFrozen(r.terminalView));A.equal(r.t,t);A.equal(r.v,0);A.equal(r.body,null);A.equal(r.tagged,false);
  r.reset();A.equal(r.stage,'air');A.equal(r.terminalView,null);A.equal(r.parkedTruckView,null);A.equal(r.t,0);
 }finally{r.free();}
});
test('Ridge presentation preserves the existing real land wheel articulation at dock and clears it for retry',async()=>{
 await initPhysics();const r=new Race({freeFlight:true,freeTruck:true,freeWater:true});
 try{
  // Real solver fixture for lifecycle; the formal legal B2 route is also
  // verified separately by the complete actual-input replay.
  r.enter('land');for(let i=0;i<25;i++)r.step({gas:true,right:true});const p=r.ridgeTruck,expected={spin:p.spin,steer:p.steer,v:p.v,pitch:p.pitch};
  r.enter('dock');A.deepEqual(r.parkedTruckView,expected);A(Object.isFrozen(r.parkedTruckView));A.equal(r.ridgeTruck,null);A.equal(r.body,null);
  const time=r.timeInStage;r.enter('lost');A.deepEqual(r.terminalView,{stage:'dock',timeInStage:time});A.deepEqual(r.parkedTruckView,expected);
  r.reset();A.equal(r.parkedTruckView,null);A.equal(r.terminalView,null);
 }finally{r.free();}
});
