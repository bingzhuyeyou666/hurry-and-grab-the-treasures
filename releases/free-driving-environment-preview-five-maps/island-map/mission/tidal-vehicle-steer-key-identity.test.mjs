import {test} from 'node:test'
import A from 'node:assert/strict'
import {makeScenario} from './maps/session.mjs'
import {Race,initPhysics} from './tidal/sim.mjs'
import {DT,SWITCH_A} from './tidal/routes.mjs'
import {RUNWAY} from './tidal/flight-world.mjs'
import {ATV,PICKUP} from './tidal/atv-course.mjs'
import {createBindings} from './hub/keybinds.mjs'
import {createVehicleBindings} from './hub/vehicle-bindings.mjs'
const options={atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true};
const read=(s,r)=>({x:r.location.x,z:r.location.z,yaw:r.location.yaw,v:r.v,held:r.landingHeld,turn:r.atv?.turn??r.truck?.steer??r.formalRigidTruck?.read?.()?.turn,brakeLock:r.atv?.brakeStop??r.truck?.brakeIntent?.stopOnly});
async function parked(car,held,check,rigid=false){
 let r;class Real extends Race{constructor(...a){super(...a);r=this;}}
 const s=await makeScenario({renderLists:{dispose(){}}},{id:'tidal-port',Race:Real,initPhysics,options,step:DT,limit:65,assemble:async()=>Object.assign(()=>({}),{paint(){}}),buildWorld:async()=>()=>{},controls:x=>({...x}),project:r=>({}),prepare(r){
  A(r.setLandVehicle(car));if(rigid)A(r.setFormalRapierPickup(true));
  // Unit setup at the genuine surveyed fixture, NOT a full normal air route.
  // In the separate full-map replay no pose, clock or stage is assigned.
  r.parkedAir={x:0,y:RUNWAY.y,z:(RUNWAY.parkFrom+RUNWAY.parkTo)/2,yaw:0};r.enter('apron');r.timeInStage=SWITCH_A-DT/2;
 }});
 try{s.start('star_chart');s.update(DT,held);A.equal(s.inputVehicle(),car===ATV?'atv':'pickup');A.equal(r.stage,'land');await check(s,r);}finally{s.dispose();}
}
const tick=(s,n,u)=>{for(let i=0;i<n;i++)s.update(DT,u)};
function keys(side,seat,onlyGas=false){
 const disk=new Map,storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},common=createBindings({storage}),v=createVehicleBindings(common,{storage});
 A(v.bind(seat,onlyGas?'gas':side,{code:onlyGas?'KeyI':side==='left'?'KeyU':'KeyO'}).ok);
 return createVehicleBindings(common,{storage});
}
function scope(s,v,seat,held){
 for(const dir of ['left','right'])if(v.code('flight',dir)!==v.code(seat,dir))s.releaseHandoffSteering(dir);
 v.discardSwitch(held,'flight',seat);
}
test('Tide Port newly bound actual steering is available on the first fixed step; same flight key carry is not required to be released',async()=>{
 for(const car of [ATV,PICKUP])for(const side of ['left','right']){
  const seat=car===ATV?'atv':'pickup',v=keys(side,seat),sign=side==='right'?1:-1;
  let baseline;
  await parked(car,{},(s,r)=>{tick(s,62,{gas:true,[side]:true});baseline=read(s,r);A(sign*baseline.x>.05);});
  await parked(car,{[side]:true},(s,r)=>{
   A.equal(r.landingHeld,side==='left'?1:2);
   const held=new Set([v.code('flight',side)]);scope(s,v,seat,held);A.equal(held.size,0);A.equal(r.landingHeld,0);
   tick(s,62,{gas:true,[side]:true});A.deepEqual(read(s,r),baseline);
  });
 }
});
test('Tide Port unchanged steering key remains gated; fresh opposite and direction-only real release do not disturb the other held direction or the brake',async()=>{
 for(const car of [ATV,PICKUP]){
  await parked(car,{right:true},(s,r)=>{
   tick(s,12,{gas:true,right:true});A.equal(r.landingHeld,2);A.equal(r.location.yaw,0);
   tick(s,36,{gas:true,right:true,left:true});A.ok(r.location.yaw>.025);A.equal(r.landingHeld,2);
  });
  await parked(car,{left:true,right:true,brake:true},(s,r)=>{
   const old=read(s,r).brakeLock;A.equal(old,true);s.releaseHandoffSteering('right');A.equal(r.landingHeld,1);A.equal(read(s,r).brakeLock,old);
   s.releaseHandoffSteering('gas');A.equal(r.landingHeld,1);A.equal(read(s,r).brakeLock,old);
   s.releaseHandoffSteering('left');A.equal(r.landingHeld,0);A.equal(read(s,r).brakeLock,old);
   s.releaseControl('brake');A.equal(read(s,r).brakeLock,false);
   tick(s,62,{gas:true,right:true});A.ok(r.location.yaw<-.025);
  });
 }
});
test('Tide Port a gas-only rebind does not release a genuinely held steer, but a physical steer key released and re-pressed between steps does',async()=>{
 for(const car of [ATV,PICKUP]){
  const seat=car===ATV?'atv':'pickup',v=keys('right',seat,true);
  await parked(car,{right:true},(s,r)=>{
   const held=new Set([v.code('flight','right')]);scope(s,v,seat,held);A.equal(held.size,0);A.equal(r.landingHeld,2);
   // The host's genuine keyup fallback calls releaseHandoffSteering when
   // the key has already been discarded during the seat binding switch.
   s.releaseHandoffSteering('right');A.equal(r.landingHeld,0);
   tick(s,62,{gas:true,right:true});A.ok(r.location.yaw<-.025);
  });
 }
});
test('Tide Port complete input-owner clear still releases both old directions; pause freezes the real pose',async()=>{
 await parked(ATV,{left:true,right:true},(s,r)=>{
  A.equal(r.landingHeld,3);A(s.pause());const old=read(s,r);tick(s,60,{gas:true,right:true});A.deepEqual(read(s,r),old);
  s.releaseControl();A.equal(r.landingHeld,0);A(s.resume());tick(s,62,{gas:true,right:true});A.ok(r.location.yaw<-.025);
 });
});
