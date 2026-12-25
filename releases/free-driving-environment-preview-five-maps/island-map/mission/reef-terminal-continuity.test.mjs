import {test} from 'node:test';
import A from 'node:assert/strict';
import {captureReefLoss,captureReefTruck} from './reef/terminal-view.mjs';
import {Race,initPhysics} from './reef/sim.mjs';
import {DT} from './reef/routes.mjs';
test('terminal presentation records the actual mounted phase even before a route is selected, and only copies view scalars',()=>{
 const r={stage:'land',timeInStage:5.4,s:0,d:0,location:{x:1,y:3,z:0,yaw:.2,pitch:.03,ratio:1},reefTruck:{spin:2.4,steer:.32,v:.01,pitch:.03,brakeIntent:{held:true}}};
 const v=captureReefLoss(r);A.equal(v.stage,'land');A.equal(v.timeInStage,5.4);A.deepEqual(v.truck,{spin:2.4,steer:.32,v:.01,pitch:.03});
 A(Object.isFrozen(v)&&Object.isFrozen(v.location)&&Object.isFrozen(v.truck));
 r.location.x=100;r.reefTruck.steer=0;A.equal(v.location.x,1);A.equal(v.truck.steer,.32);
 for(const stage of ['apron','dock','air','sea']){r.stage=stage;A.equal(captureReefLoss(r).stage,stage);}
});
test('the real White Reef loss still disposes the live body and control state, keeps only presentation, and clears it on retry',async()=>{
 await initPhysics();const r=new Race({freeFlight:true,freeLand:true,freeWater:true});
 try{
  // Fixture entry for lifecycle coverage only; ordinary transitions are
  // validated separately in real complete fixed-step route replays.
  r.enter('land');for(let i=0;i<5;i++)r.step({gas:true,right:true});const pre=captureReefLoss(r);
  const elapsed=r.t,events=r.events.length;r.enter('lost');
  A.deepEqual(r.terminalView,pre);A.equal(r.stage,'lost');A.equal(r.body,null);A.equal(r.reefTruck,null);A.equal(r.v,0);A.equal(r.t,elapsed);A.equal(r.events.length,events+1);A.equal(r.tagged,false);
  r.reset();A.equal(r.terminalView,null);A.equal(r.stage,'air');A.equal(r.t,0);
 }finally{r.free()}
});

test('the completed pickup handoff keeps its true wheel pose, and a new attempt clears parked presentation',async()=>{
 await initPhysics();const r=new Race({freeFlight:true,freeLand:true,freeWater:true});
 try{
  r.enter('land');for(let i=0;i<20;i++)r.step({gas:true,right:true});const pre=captureReefTruck(r.reefTruck);
  r.enter('dock');A.equal(r.reefTruck,null);A.deepEqual(r.parkedTruckView,pre);A(Object.isFrozen(r.parkedTruckView));
  r.enter('lost');A.deepEqual(r.parkedTruckView,pre);A.equal(r.terminalView.stage,'dock');
  r.reset();A.equal(r.parkedTruckView,null);A.equal(r.terminalView,null);
 }finally{r.free()}
});
