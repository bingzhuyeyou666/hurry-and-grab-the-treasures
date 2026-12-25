import {test} from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './tidal/sim.mjs';
import {DT,LIMIT,axis} from './tidal/routes.mjs';
import {makeScenario} from './maps/session.mjs';
import {tidalPickupPracticeRearCheck,createScenarioRearHold,vehicleCameraKeys} from './truck-view.mjs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';
import {readFileSync} from 'node:fs';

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
  id:'tidal-port',practiceMode:'physical-pickup',rearHold:true,rearCheck:tidalPickupPracticeRearCheck,driverView:()=>true,Race:Real,initPhysics,step:DT,limit:LIMIT,
  options:{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},
  controls:u=>u,project:r=>({practicePickup:{fell:r.pickupFell,wheels:r.pickupPose.groundCount}}),
  assemble:async()=>({paint(){},paintState(){}}),buildWorld:async()=>({}),
 });
 session.start(null);
 return {session,body};
}
test('Only the actual Tide Port rigid pickup practice opts into its existing hold-to-observe rear camera',()=>{
 const p={stage:'land',practiceMode:'physical-pickup',pickupPose:{present:true},pickupFell:false,truck:{}};
 A(tidalPickupPracticeRearCheck(p));for(const v of [{stage:'air'},{stage:'dock'},{practiceMode:'atv'},{practiceMode:'physical-ski'},{practiceMode:null},{pickupFell:true},{pickupPose:{present:false}},{truck:null}])A(!tidalPickupPracticeRearCheck({...p,...v}));
 const map=readFileSync(new URL('./tidal/map.mjs',import.meta.url),'utf8');const hook='rearHold:true,rearCheck:tidalPickupPracticeRearCheck';A.equal(map.split(hook).length,2);A(map.includes("physicalPickupPractice:()=>({...tidal,practiceMode:'physical-pickup',describe:physicalPickupCopy,"+hook+"})"));
 A(map.includes('rearCheck:r=>r.stage==="land"&&!r.practiceMode')); // Existing formal behavior unchanged.
});
test('Real pickup practice permits a held view during actual reverse, restores on release and pause, rejects normal forward/scope conflicts',async()=>{
 const {session:g,body:r}=await actualTruckPractice();
 try{
  const registry=createBindings({storage:null}),v=createVehicleBindings(registry,{storage:null});
  function camera(){return vehicleCameraKeys(k=>v.actionFor('pickup',k)||v.cameraConflict?.('pickup',k));}
  const original=camera().rear;A(original);A(!v.actionFor('pickup',original));
  A(registry.bind('weather',{code:'KeyV'}).ok);A(registry.bind('help',{code:'KeyC'}).ok);A(v.bind('pickup','left',{code:'KeyB'}).ok);
  const key=camera().rear;A.equal(key,'KeyN');A.equal(v.actionFor('pickup','KeyB'),'left');A(!v.actionFor('pickup',key));
  const owner=createScenarioRearHold();A(g.canRearCheck());A(g.switchDriverView('wide'));A.equal(g.modelState().driverEye,'rider');
  A(owner.begin(g,key));A(g.modelState().rearCheck.active);A(!owner.begin(g,key));A(!owner.end('KeyB'));A(owner.end(key));A(!g.modelState().rearCheck.active);A.equal(g.modelState().driverEye,'rider');
  A(owner.begin(g,key));for(let i=0;i<100;i++)g.update(DT,{gas:true});A(r.pickupPose.speed>1);A(!g.canRearCheck());A(!g.modelState().rearCheck.active);A(!owner.end(key));A(!owner.begin(g,key));
  g.releaseControl('gas');for(let i=0;i<360&&r.pickupPose.planar>.025;i++)g.update(DT,{brake:true});A(r.pickupPose.planar<.05);g.releaseControl('brake');g.update(DT,{});
  for(let i=0;i<150;i++)g.update(DT,{brake:true});A(r.pickupPose.speed<-.5);const before=JSON.stringify(r.pickupPose);A(g.canRearCheck());A(owner.begin(g,key));A(g.modelState().rearCheck.active);A.equal(JSON.stringify(r.pickupPose),before);
  const z=r.pickupPose.pos.z;for(let i=0;i<36;i++)g.update(DT,{brake:true});A(r.pickupPose.pos.z>z);A(g.modelState().rearCheck.active);A(owner.end(key));A.equal(g.modelState().driverEye,'rider');A(!g.modelState().rearCheck.active);
  A(owner.begin(g,key));A(g.pause());A(!g.canRearCheck());A(!g.modelState().rearCheck.active);A(!owner.end());A(g.resume());A(!g.modelState().rearCheck.active);A(!owner.active());
  g.start(null);A(g.canRearCheck());A.equal(g.modelState().driverEye,'chase');A.equal(g.result(),null);
 }finally{g.dispose()}
});
