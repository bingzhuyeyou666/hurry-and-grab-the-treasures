import test from 'node:test';
import assert from 'node:assert/strict';
import {exitDirection,insideBay,shoreCopy} from './shore-guide.mjs';
import {Mission} from './rules.mjs';
import {DockPractice} from './dock-practice.mjs';
const tick=(m,n,input={})=>{for(let k=0;k<n;k++)m.step(1/60,input)};
const seek=(m,instruction,fn,limit=1200)=>{for(let t=0;t<limit;t++){if(fn())return t;tick(m,1,instruction)}assert.fail('condition not reached')};
function scene(terrain=(_x,z)=>z<451.0?-2:.04,{x=751,z=450,h=0}={}){
 const m=new Mission({terrain});
 m.initSea(900,545,.3,x,z,h);
 return m;
}
test('uses the current world bearing: actual left or right according to the same path predicate',()=>{
 assert.equal(exitDirection((x,z)=>x>=0&&z>=0,.002,.00043,Math.PI),'right');
 assert.equal(exitDirection((x,z)=>x<=0&&z>=0,-.002,.00043,Math.PI),'left');
 assert.equal(exitDirection((x,z)=>z>=0,0,0,Math.PI,'right'),'right');
 assert.equal(exitDirection(()=>true,0,0,2.3),'forward');
});
test('rejects a tight pocket and tests the first actual acceleration step before predicting forward',()=>{
 let queries=0;
 const water=(x,z)=>{queries++;return Math.hypot(x,z)<.002};
 assert.equal(exitDirection(water,0,0,0),'search');
 assert.ok(queries<=136);
 // Narrow invalid lip in the first actual acceleration step. Outer samples
 // alone would give the user a false forward indication.
 const slit=(_x,z)=>Math.abs(z-.00125)>.0002;
 assert.notEqual(exitDirection(slit,0,0,0),'forward');
});
test('stopped only after an actual rejected advance: shallow shore then real steering and exit',()=>{
 const m=scene();tick(m,60);assert.equal(m.snapshot().shore,null);
 tick(m,10,{gas:true});assert.equal(m.snapshot().shore,null);
 seek(m,{gas:true},()=>!!m.shore);
 assert.equal(m.player.speed,0);assert.equal(m.player.hp,100);
 assert.equal(m.snapshot().shore.cause,'shoal');assert.ok(m.player.p.z<451);
 const c=m.player.p.clone();
 tick(m,50,{gas:true});assert.equal(m.player.speed,0);assert.ok(m.player.p.z<451);
 assert.ok(m.player.p.distanceTo(c)<.06);
 const turn=m.snapshot().shore.turn;
 assert.ok(['left','right'].includes(turn));
 seek(m,{[turn]:true},()=>m.snapshot().shore?.turn==='forward');
 const nose=m.player.heading;
 seek(m,{gas:true},()=>!m.shore);
 assert.equal(m.player.heading,nose);assert.ok(m.player.p.distanceTo(c)>.39);
 assert.equal(m.player.hp,100);assert.equal(m.stage,'sea');
});
test('bay boundary classification uses original inclusive bounds; no false collision while stationary',()=>{
 assert.ok(insideBay(703,430)&&insideBay(1149,592));
 assert.ok(!insideBay(702.999,470)&&!insideBay(850,592.0001));
 const m=scene(()=>-2,{x:751,z:430.1,h:Math.PI});
 tick(m,120,{brake:true});assert.equal(m.snapshot().shore,null);
 seek(m,{gas:true},()=>!!m.shore);
 assert.equal(m.snapshot().shore.cause,'edge');
 assert.equal(m.player.speed,0);assert.ok(m.player.p.z>=430);
});
test('pause freezes shore advice and the timer; only retry/reset clear its attempt state',()=>{
 const m=scene();seek(m,{gas:true},()=>!!m.shore);
 const held=m.seaTicks;const info=m.snapshot().shore;
 m.pause();tick(m,215,{gas:true,right:true});assert.equal(m.seaTicks,held);
 m.pause();assert.deepEqual(m.snapshot().shore,info);assert.equal(m.seaTicks,held);
 tick(m,7200,{gas:true});assert.equal(m.seaTicks,7200);assert.equal(m.stage,'lost');assert.equal(m.snapshot().shore,null);
 m.retry();assert.equal(m.seaTicks,0);assert.equal(m.snapshot().shore,null);assert.equal(m.player.hp,100);
 m.reset();assert.equal(m.snapshot().shore,null);
});
test('uses configured labels without duplicating clock, opponent, or a false recovery action',()=>{
 const keys={gas:'I',left:'J',right:'L'};
 assert.match(shoreCopy({cause:'shoal',turn:'left'},keys),/浅岸.*松 I，J 左转/);
 assert.match(shoreCopy({cause:'edge',turn:'right'},keys),/边界.*松 I，L 右转/);
 assert.match(shoreCopy({cause:'edge',turn:'forward'},keys),/I 驶离/);
 assert.doesNotMatch(shoreCopy({cause:'shoal',turn:'search'},keys),/回收|换艇|120|倒车/);
 const p=new DockPractice(()=>-2);p.initSea(754,446,0,749,430.01,Math.PI);
 seek(p,{gas:true},()=>!!p.shore);assert.equal(p.snapshot().shore.cause,'edge');
 tick(p,1100);assert.equal(p.reason,'practice-time');assert.equal(p.seaTicks,1080);
});
