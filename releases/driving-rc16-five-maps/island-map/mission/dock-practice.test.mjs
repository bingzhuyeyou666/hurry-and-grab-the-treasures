import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mission} from './rules.mjs'
import {DockPractice,entersGate,PRACTICE_GATE,PRACTICE_LIMIT} from './dock-practice.mjs'
const dt=1/60
const wet=()=>-1
function atSea(m){
 for(let i=0;i<500&&!m.dockReady;i++)m.step(dt,{gas:true})
 assert.equal(m.stage,'land');assert.equal(m.dockReady,true)
 m.step(dt,{interact:true});assert.equal(m.stage,'dock')
 for(let i=0;i<359;i++)m.step(dt,{gas:true})
 assert.equal(m.stage,'dock');assert.equal(m.seaTicks,0)
 m.step(dt,{gas:true});assert.equal(m.stage,'sea');assert.equal(m.seaTicks,0)
 assert.deepEqual(m.player.p.toArray(),[749,.12,444])
}
test('existing road parking and boarding require a new interaction and do not touch formal Mission',()=>{
 const official=new Mission({terrain:wet}),before=official.snapshot(),m=new DockPractice(wet)
 atSea(m);assert.deepEqual(official.snapshot(),before)
 assert.equal(m.player.kind,5);assert.equal(m.counts.picked,0)
 assert.equal(m.report().left,18)
})
test('holding interact too early does not transfer and action/jam/phantom controls stay disabled',()=>{
 const m=new DockPractice(wet)
 for(let i=0;i<500;i++) m.step(dt,{gas:true,interact:true,action:true,jam:true,use:true,select:true})
 assert.equal(m.stage,'land');assert.equal(m.dockReady,true)
 assert.equal(m.drain().some(e=>e.type==='enemy-at-dock'||e.type==='land'),false);
 assert.equal(m.jam,0);assert.equal(m.signal,0);assert.equal(m.lastShot,null)
 m.step(dt,{});m.step(dt,{interact:true});assert.equal(m.stage,'dock')
})
test('real boat steers to the gate, passes only once, time and pause measured by simulation',()=>{
 const m=new DockPractice(wet);atSea(m)
 m.pause();for(let i=0;i<18;i++)m.step(.10,{gas:true});assert.equal(m.seaTicks,0);m.pause()
 // Steer manually toward the actual gate bearing, rather than hard-coding
 // the legacy instantaneous helm's six steps. Keep a small input budget
 // so the changed response cannot make the optional drill onerous.
 const target=Math.atan2(PRACTICE_GATE.x-m.player.p.x,PRACTICE_GATE.z-m.player.p.z);
 let press=0;
 while(m.player.heading>target&&press<19){m.step(dt,{right:true,gas:true});press++}
 assert.ok(press>=6&&press<19&&m.player.heading<=target);
 for(let i=0;i<500&&m.stage==='sea';i++)m.step(dt,{gas:true})
 assert.equal(m.stage,'won');assert.equal(m.report().outcome,'practice-clear')
 assert.ok(m.seaTicks<500)
 const tick=m.seaTicks
 m.step(.16,{gas:true});assert.equal(m.seaTicks,tick)
})
test('missing gate times out at exact limit then starts clean without retry/hunt storage',()=>{
 const m=new DockPractice(wet);atSea(m)
 for(let i=0;i<PRACTICE_LIMIT-1;i++)m.step(dt,{gas:true})
 assert.equal(m.stage,'sea')
 m.step(dt,{gas:true})
 assert.equal(m.stage,'lost');assert.equal(m.seaTicks,PRACTICE_LIMIT)
 assert.equal(m.report().outcome,'practice-time')
 m.start();assert.equal(m.stage,'land');assert.equal(m.player.kind,2);assert.equal(m.report().outcome,null)
 assert.equal(m.checkpoint,null)
})
test('gate plane is directional and ignores touching, missing or bad data',()=>{
 const {x,z,half}=PRACTICE_GATE;
 assert.equal(entersGate(x,z-1,x,z),true)
 assert.equal(entersGate(x+half+.001,z-1,x+half+.001,z),false)
 assert.equal(entersGate(x,z+1,x,z-1),false)
 assert.equal(entersGate(x,z,x,z+1),false)
 assert.equal(entersGate(NaN,z-1,x,z+1),false)
})
