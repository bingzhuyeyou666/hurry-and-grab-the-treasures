import {test} from 'node:test';
import A from 'node:assert/strict';
import {createHeldFlightEnergy} from './keyboard-led-flight.mjs';
import {AIR_BOOST_PROFILE,createAirBoost,airBoostText} from './arcade-air-boost.mjs';
import {createWorldAirControl,gameAirSpace} from './islands-free-air-controls.mjs';
const dt=1/60,profile=AIR_BOOST_PROFILE.islands;
test('The original chase observes a held physical boost key without changing pose or spending energy; return requires a genuine release before adding speed',()=>{
 const world=gameAirSpace(()=>-3),start={x:500,y:70,z:450,h:.25,speed:8.1},b=createHeldFlightEnergy(profile),ref=createHeldFlightEnergy(profile);
 const a=createWorldAirControl(start,world,b),c=createWorldAirControl(start,world,ref);
 for(let i=0;i<180;i++){
  const d={airControlMode:'keyboard',left:true,allowAirBoost:false,airBoostHeld:i>=20};
  const x=a.step(d,dt),y=c.step({...d,airBoostHeld:false},dt);
  A.deepEqual(x,y);A.equal(b.read(false).energy,1);A.equal(b.read(false).activations,0);
 }
 for(let i=0;i<22;i++){
  const d={airControlMode:'keyboard',allowAirBoost:true,airBoostHeld:true};
  A.deepEqual(a.step(d,dt),c.step({...d,airBoostHeld:false},dt));
 }
 A.equal(b.read().requireRelease,true);A.equal(b.read().available,false);A.match(airBoostText(b.read(),'M'),/松键后再按/);
 a.step({airControlMode:'keyboard',allowAirBoost:true,airBoostHeld:false},dt);
 A.equal(b.read().available,true);
 for(let i=0;i<18;i++)a.step({airControlMode:'keyboard',allowAirBoost:true,airBoostHeld:true},dt);
 A.equal(b.read().activations,1);A.equal(b.read().extra,profile.bonus);
 // A release during the forbidden leg, not only one after transition,
 // legitimately re-arms the next new allowed depression.
 const d=createHeldFlightEnergy(profile),plane=createWorldAirControl(start,world,d);
 plane.step({airControlMode:'keyboard',allowAirBoost:false,airBoostHeld:true},dt);
 plane.step({airControlMode:'keyboard',allowAirBoost:false,airBoostHeld:false},dt);
 plane.step({airControlMode:'keyboard',allowAirBoost:true,airBoostHeld:true},dt);
 A.equal(d.read().activations,1);
});
test('All five virtual game profiles reject an early physical re-press until a new release; actual ramp, 0.5s tail, brake/ground and energy limits are unchanged',()=>{
 for(const [id,p]of Object.entries(AIR_BOOST_PROFILE)){
  const b=createHeldFlightEnergy(p),step=(held,over={})=>b.step(dt,{normalSpeed:10,held,allowed:true,...over});
  for(let i=0;i<18;i++)step(true);
  A.equal(b.read().activations,1,id);A.equal(b.read().extra,p.bonus,id);
  const initial=step(false);A(initial>0&&initial<p.bonus,id);
  step(true);A.equal(b.read().requireRelease,true,id);
  for(let i=0;i<150;i++)A(step(true)>=0,id);
  const after=b.read();A.equal(after.extra,0,id);A.equal(after.activations,1,id);A.equal(after.cooldown,0,id);A(after.energy>=.24,id);
  A.equal(after.available,false,id);A.match(airBoostText(after,'M'),/松键后再按/,id);
  step(false);A.equal(b.read().available,true,id);A.match(airBoostText(b.read(),'M'),/按住 M/,id);
  for(let i=0;i<18;i++)step(true);A.equal(b.read().activations,2,id);A.equal(b.read().extra,p.bonus,id);
  const tails=Array.from({length:30},()=>step(false));A(tails.every((v,i)=>i===0||v<=tails[i-1]+1e-9));A(tails.at(-1)<1e-12,id);A.equal(step(false),0,id);
  step(true,{brake:true});A.equal(b.read().requireRelease,true,id);A.equal(b.read().activations,2,id);
  step(false,{ground:true});A.equal(b.read().energy,1,id);A.equal(b.read().extra,0,id);A.equal(b.read().activations,0,id);
 }
});
test('Explicit legacy mode remains the old queued game boost; the chase permission denies it until a legal new queue',()=>{
 const b=createAirBoost(profile),a=createWorldAirControl({x:200,y:70,z:300,h:0,speed:8.1},gameAirSpace(()=>-3),b);
 A.equal(b.queue({allowed:false}),false);for(let i=0;i<60;i++)a.step({airControlMode:'legacy',allowAirBoost:false,airBoostHeld:true},dt);
 A.equal(b.read().activations,0);A.equal(b.queue({allowed:true}),true);for(let i=0;i<16;i++)a.step({airControlMode:'legacy',allowAirBoost:true},dt);
 A.equal(b.read().activations,1);A(b.read().extra>0);A.equal(b.queue({allowed:true}),false);
});
