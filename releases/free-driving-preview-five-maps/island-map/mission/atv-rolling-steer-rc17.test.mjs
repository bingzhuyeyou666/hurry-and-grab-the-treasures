import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,initPhysics} from './tidal/sim.mjs'
import {ATV,SLOT_WIDTH} from './tidal/atv-course.mjs'
import {DT} from './tidal/routes.mjs'
await initPhysics()
const tick=(r,n,v={})=>{for(let i=0;i<n;i++)r.step(v)}
const race=fn=>{const r=new Race({atvTrial:true});r.setLandVehicle(ATV);try{while(r.stage!=='land')r.step({gas:true});return fn(r)}finally{r.free()}}
const pos=r=>({x:r.location.x,z:r.location.z,yaw:r.atv.yaw})
const near=(a,b,tol=.00035)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`)
test('Tide ATV: left or right turns real front tyres without side motion when stopped; gradual live response when driving',()=>{
 for(const side of ['left','right'])race(r=>{
  const start=pos(r), wheel=r.atv.turn
  tick(r,62,{[side]:true})
  near(r.location.x,start.x);near(r.location.z,start.z);near(r.atv.yaw,start.yaw);assert.equal(r.v,0);
  assert.ok(Math.abs(r.atv.turn-wheel)>.18)
  const signs=side==='right'?1:-1;
  assert.equal(Math.sign(r.atv.turn),-signs)
  tick(r,45,{[side]:true,gas:true})
  assert.ok(r.v>3)
  assert.ok((r.location.x-start.x)*signs>.45)
  assert.ok((r.atv.yaw-start.yaw)*signs<-.09)
 })
})
test('Stopped double-pedal steering stays parked; brake-only reverse still moves and steers',()=>race(r=>{
 tick(r,205,{gas:true});
 tick(r,140,{gas:true,brake:true});
 const rest=pos(r);assert.equal(r.v,0);
 tick(r,70,{gas:true,brake:true,right:true});
 near(r.location.x,rest.x);near(r.location.z,rest.z);near(r.atv.yaw,rest.yaw);
 assert.equal(r.atv.reversing,false)
 tick(r,68,{brake:true,right:true});
 assert.equal(r.atv.reversing,true);assert.ok(r.v<0);
 assert.ok(r.location.z-rest.z>.2);assert.ok(r.location.x-rest.x>.12)
 assert.equal(r.strikes,0);
}))
test('The first armed 0.035..0.7 roll has a smooth steering start: no cross-slot translation at true stop',()=>race(r=>{
 assert.equal(DT,1/120);assert.equal(SLOT_WIDTH,1.05)
 tick(r,66,{right:true})
 const start=pos(r);
 tick(r,1,{gas:true,right:true})
 const first=r.location.x-start.x;
 assert.ok(first>0&&first<.002)
 tick(r,17,{gas:true,right:true})
 assert.ok((r.location.x-start.x)>.37);
}))

test('Reverse attempted at the real course start cannot shift the ATV across the road',()=>race(r=>{
 const begin=pos(r);
 tick(r,100,{brake:true,right:true});
 assert.equal(r.atv.reversing,true);assert.ok(r.atv.drive<-2.5);
 assert.equal(r.v,0);near(r.location.x,begin.x);near(r.location.z,begin.z);near(r.atv.yaw,begin.yaw);
 assert.ok(Math.abs(r.atv.turn)>.13);
}))
