import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Race,initPhysics} from './tidal/sim.mjs';
import {DT,LIMIT} from './tidal/routes.mjs';
import {makeScenario} from './maps/session.mjs';

// Actual original Tide Port floor, guardrails, obstacles, mounted four-wheel
// Rapier solver and public scenario session. Rendering is intentionally stubbed;
// an additional full-asset deterministic replay accompanies this regression.
async function actualTruckPractice(){
 let body;class Real extends Race{
  static physicalPickupPracticeClass(){
   const P=super.physicalPickupPracticeClass();
   return class extends P{constructor(...args){super(...args);body=this}}
  }
 }
 const session=await makeScenario({domElement:{},renderLists:{dispose(){}}},{
  id:'tidal-port',practiceMode:'physical-pickup',Race:Real,initPhysics,step:DT,limit:LIMIT,
  options:{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},
  controls:u=>u,project:r=>({practicePickup:{fell:r.pickupFell,wheels:r.pickupPose.groundCount}}),
  assemble:async()=>({paint(){},paintState(){}}),buildWorld:async()=>({}),
 });
 session.start(null);
 return {session,body};
}
test('A real Tide Port training pickup falling beyond the deck opens a one-shot, no-hunt retry from the ordinary result action',async()=>{
 const {session:g,body:r}=await actualTruckPractice();
 try{
  const first=JSON.stringify(r.pickupPose),bodies=r.world.bodies.len(),colliders=r.world.colliders.len();
  A.equal(g.retryFailedPractice(),false);
  for(let i=0;i<3354;i++)g.update(DT,{brake:true});
  A.equal(r.pickupPose.groundCount,2);A.equal(g.modelState().view,'run');A.equal(g.practiceRetryReady(),false);
  for(let i=3354;i<3478;i++)g.update(DT,{brake:true});
  A.equal(r.pickupFell,true);A.equal(r.pickupPose.groundCount,0);A(r.location.y< -1.56);
  A.equal(g.modelState().view,'paused');A.equal(g.practiceRetryReady(),true);
  A.equal(g.result(),null);const t=r.t,pose=JSON.stringify(r.pickupPose);
  for(let i=0;i<240;i++)g.update(DT,{gas:true,left:true});
  A.equal(r.t,t);A.equal(JSON.stringify(r.pickupPose),pose);A.equal(g.resume(),false);
  const host=readFileSync(new URL('./main.js',import.meta.url),'utf8');
  const call=host.slice(host.indexOf('function handleStage('),host.indexOf('function settle()'));
  const trace=[],box={run:null,practice:null,liveMap:g,settled:null,activeStage:()=>g.modelState().view,
   clearHeld(){trace.push('release');g.releaseControl()},assist:{close(){trace.push('close')}},
   lobby:{getState:()=>({equipped:{}}),entries:new Map()},cargo:{set(){trace.push('cargo')}},
   showScenario(){trace.push('focus')},audioSync(){trace.push('audio')},checkpoint(){throw Error('Official retry forbidden')},
   pause(){trace.push('ordinary pause')},returnToDeck(){throw Error('Must remain in original scenario')}
  };
  runInNewContext(call+'\nhandleStage();',box);A.deepEqual(trace,['release','close','cargo','focus','audio']);
  A.equal(g.modelState().view,'run');A.equal(g.modelState().t,0);A.equal(r.pickupFell,false);
  A.equal(JSON.stringify(r.pickupPose),first);A.equal(r.world.bodies.len(),bodies);A.equal(r.world.colliders.len(),colliders);
  A.equal(g.drain().length,0);A.equal(g.result(),null);A.equal(g.retryFailedPractice(),false);
  for(let i=0;i<120;i++)g.update(DT,{gas:true});
  A(r.location.z< -3);A.equal(r.pickupPose.groundCount,4);
 }finally{g.dispose()}
});
test('A supported pickup remains fully controllable, and ordinary pause is not a failed-practice restart',async()=>{
 const {session:g,body:r}=await actualTruckPractice();
 try{
  for(let i=0;i<3300;i++)g.update(DT,{brake:true});
  A.equal(r.pickupPose.groundCount,4);const away=r.location.z;
  A.equal(g.pause(),true);A.equal(g.practiceRetryReady(),false);A.equal(g.retryFailedPractice(),false);
  A.equal(g.resume(),true);g.releaseControl('brake');
  for(let i=0;i<360;i++)g.update(DT,{gas:true});
  A(r.location.z<away-10);A.equal(r.pickupPose.groundCount,4);A.equal(g.modelState().view,'run');A.equal(g.result(),null);
 }finally{g.dispose()}
});
