import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from './rules.mjs';
import {newSkiHelm,skiHelm} from './ski-helm-rc3.mjs';
test('analogue-feel buildup is different from a pivot, but established top yaw and release rules survive',()=>{
 const tick=1/60;
 const step=(h,steer,speed,escaping=false)=>skiHelm(h,{steer,speed,escaping,dt:tick});
 let slow=newSkiHelm(),fast=newSkiHelm();
 let sumSlow=0,sumFast=0;
 for(let i=0;i<6;i++){sumSlow+=step(slow,1,0).yaw;sumFast+=step(fast,1,3.55).yaw;}
 assert.ok(sumFast>sumSlow*1.7&&sumFast<6*1.83);
 assert.equal(step(fast,1,3.55).yaw,1.83);
 assert.equal(step(fast,0,3.55).yaw,0);
 assert.ok(step(fast,-1,3.55).yaw<0);
 assert.equal(step(fast,1,0,true).yaw,1.83);
});
test('rejected advance still stops at the same shore and both manual turns can face water without auto-turning',()=>{
 const make=()=>{const r=new Mission({terrain:(x,z)=>z<450?-.5:2});r.initSea(760,443,0,752,449.99,0);return r};
 for(const steer of ['left','right']){
  const m=make();const steerKey=steer;
  for(let i=0;i<8;i++)m.step(1/60,{gas:true});
  assert.equal(m.shore?.cause,'shoal');assert.equal(m.player.speed,0);assert.equal(m.player.p.z<450,true);
  const first=m.player.heading;const at=m.seaTicks;
  m.step(1/60,{});assert.equal(m.player.heading,first);
  for(let i=0;i<80;i++)m.step(1/60,{[steerKey]:true});
  assert.equal(m.player.speed,0);assert.equal(m.seaTicks,at+81);
  for(let i=0;i<60;i++)m.step(1/60,{gas:true});
  assert.equal(m.shore,null);assert.ok(m.player.p.z<448.5);
 }
});
