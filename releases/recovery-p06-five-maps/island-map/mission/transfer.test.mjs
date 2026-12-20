import assert from 'node:assert/strict'
import {test} from 'node:test'
import {transferClock,atApron,boardPhase,dockPhase,finishDock,TICK,canopyAngle,doorAngle,AIR_EXIT_TIME} from './transfer.mjs'
const m=(stage='landing',stageTick=660,landPick=1)=>({stage,stageTick,landPick})
test('requires physical touchdown and starts an exit only once',()=>{
 const c=transferClock(),g=m('landing',659);
 assert.equal(atApron(g),false);assert.equal(c.arrive(g),false);
 g.stageTick=660;assert.equal(c.arrive(g),true);assert.equal(c.arrive(g),false);
 assert.equal(c.start(g,1),false);
})
test('exit freezes on pause, keeps selection and ends without a rule transition',()=>{
 const c=transferClock(),g=m();c.arrive(g);c.advanceExit(g,.5);g.stage='paused';
 c.advanceExit(g,10);assert.equal(c.exit.t,.5);
 g.stage='landing';g.landPick=2;
 assert.equal(c.advanceExit(g,1.6),true);assert.equal(c.exit.t,AIR_EXIT_TIME);
 assert.equal(g.stage,'landing');assert.equal(g.landPick,2);assert.equal(c.handoff,null);
})
test('independent skip to chooser does not force-selected vehicle into driving',()=>{
 const c=transferClock(),g=m();c.arrive(g);assert.equal(c.skip(g),true);
 c.advanceExit(g,.01);assert.equal(c.exit.ready,true);assert.equal(c.audit.starts,0);assert.equal(c.handoff,null);
})
for(const pick of [1,2])test('commit boarding once, for kind '+pick,()=>{
 const c=transferClock(),g=m();c.arrive(g,true);
 assert.equal(c.start(g,pick,2.1),true);c.advanceLand(g,.4);
 assert.equal(c.start(g,3-pick),false);assert.equal(c.land.pick,pick);
 assert.equal(c.skip(g),true);assert.equal(c.advanceLand(g,.01),true);assert.equal(c.handoff,pick);
 assert.equal(c.audit.starts,1);assert.equal(c.advanceLand(g,10),false)
})
test('phase holds the same seat angle in both skips, normal close finishes shut',()=>{
 assert.equal(canopyAngle(0),0);assert.equal(canopyAngle(1),1.05)
 assert.equal(doorAngle(.5),-1.27);assert.equal(Math.abs(doorAngle(0)),0);assert.equal(Math.abs(doorAngle(1)),0)
})
test('board timer curves and dock timer end points stay bounded',()=>{
 assert.ok(!boardPhase(2,2.3,2).active);assert.equal(boardPhase(2.3,2.3,2).mount,0)
 assert.equal(boardPhase(4.14,2.3,2).settle,1);
 assert.equal(dockPhase(293).mount,0);assert.equal(dockPhase(360).settle,1)
})
test('dock skip advances only original fixed dock ticks, not one sea tick',()=>{
 const o={stage:'dock',ticks:47,sea:0,step(n,input){
  assert.equal(n,TICK);assert.deepEqual(input,{});
  if(this.stage==='sea')++this.sea;
  else if(++this.ticks===360)this.stage='sea'
 }};
 assert.equal(finishDock(o),313);assert.equal(o.sea,0);assert.equal(finishDock(o),0)
})
