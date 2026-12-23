import {checkRecoveryInput} from './maps/pursuit-test-pedal.mjs'
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Race,initPhysics} from './tidal/sim.mjs';
import {pilot} from './tidal/pilot.mjs';
import {ATV,PICKUP,SLOT_WIDTH} from './tidal/atv-course.mjs';
await initPhysics();
function run(vehicle,opts={}){
 const r=new Race({atvTrial:true});assert(r.setLandVehicle(vehicle));r.choose(opts.route||1);
 let gapMin=Infinity,gapMax=-Infinity,passAt=null,firstSix=null,maxSpeed=0;
 try{
  for(let i=0;i<8000&&!r.done;i++){
   if(r.stage==='dock')r.choose(2);
   r.step(checkRecoveryInput(r,pilot(r,{land:opts.route||1,fitATV:opts.fitATV})));
   if(r.stage==='land'){
    if(r.v>=6&&firstSix===null)firstSix=r.timeInStage;maxSpeed=Math.max(maxSpeed,r.v);
    if(r.atv?.support)for(const sample of r.atv.support){if(sample.gap!==null){gapMin=Math.min(gapMin,sample.gap);gapMax=Math.max(gapMax,sample.gap)}}
    if(r.atv?.through&&passAt===null)passAt=r.s;
    if(r.hit&&opts.hit)break
   }
  }
  return {...r.snapshot(),recoveryPath:r.recoveryPath,gapMin,gapMax,passAt,firstSix,maxSpeed}
 }finally{r.free()}
}
test('On the real route, ATV fits 1.05u; pickup is physically blocked there and wins safely on right bypass or bank',()=>{
 assert.equal(SLOT_WIDTH,1.05);
 const a=run(ATV),b=run(PICKUP,{fitATV:true,hit:true}),c=run(PICKUP),d=run(PICKUP,{route:2});
 assert.equal(a.tagged,true);assert.equal(a.recoveryPath,'durability');assert.equal(a.strikes,0);assert(a.passAt>129&&a.passAt<130);assert(a.gapMin>-.002&&a.gapMax<.004);assert(a.dockATV.view.pass);
 assert.equal(b.stage,'land');assert.equal(b.events.find(e=>e.id==='impact')?.object,'atv-gate-west');assert(b.s<127.5);
 assert.equal(c.tagged,true);assert.equal(c.strikes,0);assert.equal(d.tagged,true);assert.equal(d.strikes,0);assert(d.t<a.t);
 assert(a.firstSix<d.firstSix);assert(a.maxSpeed<d.maxSpeed)
});
test('ATV forward impact holds with throttle, real reverse gets it unstuck, reset clears all body and wheel state',()=>{
 const r=new Race({atvTrial:true});
 try{
  assert(r.setLandVehicle(ATV));r.choose(1);
  while(!r.hit&&!r.done)r.step({gas:true});
  assert.equal(r.hit?.id,'jumbo-A');const s=r.s;
  for(let i=0;i<120;i++)r.step({gas:true});assert(Math.abs(r.s-s)<.03);assert.equal(r.strikes,1);
  for(let i=0;i<145;i++)r.step({brake:true});assert(r.s<s-.8);assert(r.atv.reversing);assert(!r.hit);
  assert(!r.setLandVehicle(PICKUP));r.reset();assert.equal(r.body,null);assert.equal(r.atv,null);assert.equal(r.dockATV,null);
  assert.equal(r.landVehicle,ATV);assert(r.setLandVehicle(PICKUP));assert.equal(r.t,0)
 }finally{r.free()}
});
