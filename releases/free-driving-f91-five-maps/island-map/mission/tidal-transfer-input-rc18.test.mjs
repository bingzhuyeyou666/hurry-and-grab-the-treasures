import test from 'node:test'
import A from 'node:assert/strict'
import {Race,initPhysics} from './tidal/sim.mjs'
import {ATV,PICKUP} from './tidal/atv-course.mjs'
import {SWITCH_A,DT} from './tidal/routes.mjs'
await initPhysics()
const k=(r,n,input)=>{for(let i=0;i<n;i++)r.step(input)}
const read=r=>({s:r.s,v:r.v,t:r.t,x:r.location.x,h:r.location.yaw,side:r.offset,events:r.events.slice(),strikes:r.strikes})
const run=(vehicle,held,cmd)=>{
 const r=new Race({atvTrial:true});r.setLandVehicle(vehicle);
 try{
  while(r.stage==='air')r.step({gas:true});
  const t=r.t;
  while(r.stage==='apron')r.step({gas:true,...held});
  A.equal(r.stage,'land');A.ok(Math.abs(r.t-t-SWITCH_A)<DT*1.1);
  A.equal(r.v,0);A.equal(r.location.x,0);A.deepEqual(r.marks,[true,false,false]);
  return cmd(r)
 }finally{r.free()}
}
test('Only steering held through the Tide Port plane-to-land takeover is gated: steady throttle starts straight',()=>{
 for(const car of [PICKUP,ATV])for(const side of ['right','left']){
  const held={[side]:true};
  const plain=run(car,{},r=>{k(r,62,{gas:true});return read(r)});
  const stale=run(car,held,r=>{k(r,62,{gas:true,...held});A.equal(r.landingHeld,side==='left'?1:2);return read(r)});
  A.deepEqual(plain,stale);A.ok(plain.s>1&&plain.v>4);
  const both=run(car,{right:true},r=>{k(r,33,{gas:true,brake:true,right:true});return read(r)});
  const plainBoth=run(car,{},r=>{k(r,33,{gas:true,brake:true});return read(r)});
  A.deepEqual(both,plainBoth)
 }
})
test('A fresh opposite input works immediately while the stale input stays down; either releasable even between steps',()=>{
 for(const car of [PICKUP,ATV]){
  const x=run(car,{right:true},r=>{k(r,62,{gas:true,left:true,right:true});return read(r)});
  A.ok(x.x<-1,x.x)
  const y=run(car,{left:true,right:true},r=>{r.releaseControl('right');A.equal(r.landingHeld,1);k(r,62,{gas:true,left:true,right:true});return read(r)});
  A.ok(y.x>1,y.x)
  const short=run(car,{right:true},r=>{r.releaseControl('right');k(r,62,{gas:true,right:true});return read(r)});
  A.deepEqual(short,y);
  const natural=run(car,{right:true},r=>{k(r,1,{gas:true});k(r,61,{gas:true,right:true});return read(r)});
  const noCarry=run(car,{},r=>{k(r,1,{gas:true});k(r,61,{gas:true,right:true});return read(r)});
  A.deepEqual(natural,noCarry)
 }
})
test('Canceling held controls, ending, or restarting can never carry the previous direction gate',()=>run(ATV,{right:true,left:true},r=>{
 A.equal(r.landingHeld,3);r.releaseControl(null);A.equal(r.landingHeld,3);
 r.releaseControl();A.equal(r.landingHeld,0);
 k(r,62,{gas:true,right:true});A.ok(r.location.x>1);
 r.reset();A.equal(r.landingHeld,0);A.equal(r.stage,'air')
}))
