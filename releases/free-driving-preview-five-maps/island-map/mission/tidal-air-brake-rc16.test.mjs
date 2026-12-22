import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,initPhysics} from './tidal/sim.mjs'
import {DT,LIMIT,TIDE,SWITCH_A,SWITCH_B,rings} from './tidal/routes.mjs'
await initPhysics()
const run=(inputs,fn)=>{
 const race=new Race({atvTrial:true})
 try {for(let i=0;i<inputs.length;i++){const [n,keys]=inputs[i];for(let j=0;j<n;j++)race.step(keys)}
  return fn(race)
 } finally {race.free()}
}
const state=r=>({t:r.t,v:r.v,s:r.s,side:r.offset,steer:r.steer,loc:r.location,marks:r.marks,events:r.events,passes:r.passes,land:r.land,sea:r.sea,stage:r.stage})
const ready=[104,{gas:true}]
test('Tide aircraft overlaps throttle only during braking: identical to original hard brake in straight and actual turns',()=>{
 for(const dir of [{},{left:true},{right:true},{left:true,right:true}]){
  const brake={brake:true,...dir},both={...brake,gas:true}
  assert.deepEqual(run([ready,[60,brake]],state),run([ready,[60,both]],state))
  const after=run([ready,[60,both]],state)
  assert.ok(Math.abs(after.v-(19+7*104*DT-13.8*.5))<1e-10)
  if(dir.right&&!dir.left)assert.ok(after.side>3.6&&after.side<3.8)
  if(dir.left&&!dir.right)assert.ok(after.side<-3.6&&after.side>-3.8)
 }
})
test('Original coast, pitch-independent approach floor, and immediate held-throttle resumption after releasing brake',()=>{
 const coast=run([ready,[60,{}]],state),before=run([ready],state)
 assert.ok(Math.abs(coast.v-(before.v-.8*.5))<1e-10)
 assert.ok(Math.abs(run([ready,[200,{gas:true}]],state).v-30)<1e-10)
 for(const gas of [false,true]){
  const braking=[170,{gas,brake:true}],m=run([ready,braking],state)
  assert.equal(m.v,12);assert.equal(m.stage,'air')
  assert.ok(Math.abs(run([ready,braking,[1,{gas:true}]],state).v-12-7*DT)<1e-10)
  assert.equal(run([ready,braking,[1,{brake:true}]],state).v,12)
 }
})
test('Same three tide signals, fixed flight, air-to-road motion and unbuffered automatic stages',()=>{
 assert.deepEqual([TIDE,LIMIT,SWITCH_A,SWITCH_B],[42,65,6.25,4.35])
 const fly=(overlap,want)=>(r=>{
  r.choose(2)
  while(r.stage==='air'){
   const target=rings[r.marks.length],turn=want&&r.s>-207&&r.s<-164;
   const e=turn?6.4-r.offset-r.steer*.14:want&&r.s>-143&&r.s<-98?-5.8-r.offset-r.steer*.14:-r.offset-r.steer*.14;
   const brake=!!target&&r.s>target.s-13&&r.s<target.s;
   r.step({gas:!brake||overlap,brake,left:want&&e<-.09,right:want&&e>.09})
  }
  assert.equal(r.stage,'apron');assert.equal(r.s,-10)
  while(r.stage==='apron')r.step({gas:true,brake:true,right:true})
  assert.equal(r.stage,'land');assert.equal(r.s,0);assert.equal(r.offset,0);assert.equal(r.v,0)
  return state(r)
 })
 const i=run([],fly(false,true)),j=run([],fly(true,true)),miss=run([],fly(true,false))
 assert.deepEqual(i,j);assert.equal(i.passes,3);assert.deepEqual(i.marks,[true,true,true]);assert.deepEqual(miss.marks,[true,false,false])
})
