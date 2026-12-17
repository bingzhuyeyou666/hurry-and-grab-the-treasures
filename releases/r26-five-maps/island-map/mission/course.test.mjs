import test from 'node:test'
import assert from 'node:assert/strict'
import {Mission} from './rules.mjs'
import {roads} from '../routes.js'
import {OBSTACLES,PICKUPS,halfRoadWidth,widthLimit,arc,closedLane,recoveryCandidate,leftToDock,clearAILane} from './course.mjs'
const loop=(r,n,inputs={})=>{for(let k=0;k<n;k++)r.step(1/60,inputs)}
function land({kind=1,s=395,lane=-.45,enemyRoad='AS',enemy=458}={}){
 const r=new Mission()
 r.island='A';r.landPick=kind;r.enterLand();r.player.cursor=s;r.player.lateral=lane;r.roadPose(r.player);
 r.enemy.road=enemyRoad;r.enemy.cursor=enemy;r.enemy.lateral=.50;r.roadPose(r.enemy)
 return r
}
test('only two authored spaces widen; obstacle envelopes leave room for both vehicle widths',()=>{
 assert.equal(halfRoadWidth('AB',210),1.14);assert.equal(halfRoadWidth('AS',384)>1.14,true)
 assert.equal(halfRoadWidth('AS',428)*2,3.72);assert.equal(halfRoadWidth('HF',79)*2,3.96)
 assert.equal(halfRoadWidth('AS',378),1.14);assert.equal(halfRoadWidth('AS',478),1.14);
 for(const o of OBSTACLES)for(const k of [1,2]){
  assert.ok(widthLimit(o.road,o.s,k)>.8)
  const r=land({kind:k});const a=r.player;a.road=o.road
  assert.equal(closedLane(a,o.s-1,o.s,-.54),undefined)
  assert.equal(closedLane(a,o.s-1,o.s,o.lane).id,o.id)
  a.reverse=true;
  assert.equal(closedLane(a,o.s+1,o.s,.54),undefined)
  assert.equal(closedLane(a,o.s+1,o.s,-o.lane).id,o.id)
 }
})
test('scanner shows only the obstacle ahead, with correct bypass and time; one slot never overwrites',()=>{
 const r=land({s:401});loop(r,1);assert.equal(r.carried,'scan')
 r.player.cursor=437;r.player.lateral=1.11;r.roadPose(r.player);loop(r,1);
 assert.equal(r.carried,'scan');assert.equal(r.taken.has('valley-repair'),false)
 assert.equal(r.useItem(),false);assert.equal(r.carried,'scan')
 r.player.cursor=402;r.roadPose(r.player);
 assert.equal(r.useItem(),true);assert.deepEqual(r.snapshot().ahead.map(a=>[a.id,a.bypass]),[['valley-crates','左']])
 r.pause();loop(r,600);assert.equal(r.scanTicks,540);r.pause();loop(r,541);assert.equal(r.scanTicks,0)
})
test('repair only heals the selected ride; full health retains the item',()=>{
 const r=land({kind:2,s:437,lane:1.1});
 loop(r,1);assert.equal(r.carried,'repair');assert.equal(r.useItem(),false);assert.equal(r.carried,'repair')
 r.player.hp=60;r.enemy.hp=93;assert.equal(r.useItem(),true);assert.equal(r.player.hp,96);assert.equal(r.enemy.hp,93);
 assert.equal(r.carried,null);assert.equal(r.useItem(),false)
})
test('phantom is a short target-speed effect with no health or reset; pickup matches actual placement',()=>{
 const r=land({enemyRoad:'HF',enemy:100});r.player.road='HF';r.player.cursor=91;r.player.lateral=1.1;r.roadPose(r.player);
 loop(r,1);assert.equal(r.carried,'phantom');const data=r.snapshot();loop(r,110,{gas:true,use:true})
 assert.equal(r.carried,null);assert.ok(r.enemy.speed<2.18);assert.equal(r.enemy.hp,data.enemy.hp)
 const before=r.phantomTicks;r.pause();loop(r,320);assert.equal(r.phantomTicks,before);r.pause();
 loop(r,221);assert.equal(r.phantomTicks,0);assert.equal(r.signal,0)
})
test('light glancing contact slows and wears without stalling',()=>{
 const r=land({s:420,lane:.34,enemy:467});loop(r,250,{gas:true})
 assert.ok(r.counts.soft>0);assert.equal(r.stalled,null);assert.equal(r.counts.hard,0);assert.equal(r.player.hp,88);
})
test('head-on stall, actual reverse after restarting and eligible prior safe recovery',()=>{
 const r=land({kind:2,s:418,lane:.91,enemy:468});loop(r,275,{gas:true});
 assert.equal(r.stalled,'valley-crates');assert.equal(r.player.speed,0);assert.equal(r.player.hp,69)
 const stopped=r.player.cursor;loop(r,1,{interact:true});assert.equal(r.stalled,null);loop(r,105,{brake:true});
 assert.ok(r.player.cursor<stopped-.6);assert.ok(r.player.speed<0);
 loop(r,250,{gas:true});assert.equal(r.stalled,'valley-crates');loop(r,76,{resetHold:true});
 assert.equal(r.stalled,null);assert.ok(r.lastRecovery.to>r.lastRecovery.from);assert.ok(r.lastRecovery.to>=r.lastRecovery.enemy+2)
 assert.equal(r.player.hp,38);assert.equal(r.counts.recovered,1)
})
test('safe restart is refused if the only visited points would put you ahead of the target',()=>{
 const r=land({kind:2,s:418,lane:.91,enemy:32});
 loop(r,275,{gas:true});assert.equal(r.stalled,'valley-crates');const location=r.player.cursor;
 assert.equal(recoveryCandidate(r.player,r.enemy,r.safeMarks),null);loop(r,81,{resetHold:true});
 assert.equal(r.player.cursor,location);assert.equal(r.stalled,'valley-crates');assert.equal(r.counts.recovered,0)
})
test('AI checks clearance in both directions and reaches the original dock',()=>{
 for(const o of OBSTACLES){
  const r=land({enemyRoad:o.road,enemy:o.s-18});
  for(let i=0;i<760;i++)r.driveEnemyLand();
  assert.ok(r.enemy.cursor>=o.s+5 || r.enemy.road!==o.road);
  assert.equal(r.counts.aiStops,0);
 }
 const r=land({enemy:399});
 loop(r,30000)
 assert.ok(r.enemyAtDock);assert.equal(r.counts.aiStops,0)
})
