import {test} from 'node:test'
import A from 'node:assert/strict'
import {DockPractice} from './dock-practice.mjs'
const dt=1/60,make=()=>new DockPractice(()=>-3);
const ticks=(m,n,x={})=>{for(let i=0;i<n;i++)m.step(dt,x);return m.player};
test('pressing only brake while going forward keeps the actual stop without rearward creep',()=>{
 const m=make();ticks(m,57,{gas:true});const first=ticks(m,1,{brake:true});
 A.ok(first.speed>2.4);
 const stop=ticks(m,45,{brake:true});const at=stop.cursor;A.equal(stop.speed,0);
 const held=ticks(m,100,{brake:true});A.equal(held.speed,0);A.equal(held.cursor,at);
 A.equal(m.pickupControl.holdStop,true);
 ticks(m,1);ticks(m,20,{brake:true});A.equal(m.player.speed,0);
 ticks(m,1,{brake:true});A.ok(m.player.speed<0);
});
test(' the existing deliberate stationary reverse and held dual-pedal release-gas path are unchanged',()=>{
 const a=make(),b=make();
 ticks(a,40,{brake:true});A.equal(a.player.speed,-.92);
 ticks(b,57,{gas:true});ticks(b,80,{gas:true,brake:true});A.equal(b.player.speed,0);
 ticks(b,20,{brake:true});A.equal(b.player.speed,0);ticks(b,1,{brake:true});A.ok(b.player.speed<0);
 A.equal(b.pickupControl.holdStop,false);
});
test('an active stopped brake survives the original explicit stationary turnaround',()=>{
 const m=make();ticks(m,57,{gas:true});ticks(m,54,{brake:true});const old=m.player.reverse;
 ticks(m,1,{brake:true,reverse:true});A.notEqual(m.player.reverse,old);
 const here=m.player.p.clone();ticks(m,80,{brake:true});A.equal(m.player.speed,0);
 A.ok(m.player.p.distanceTo(here)<1e-9);
 ticks(m,1);ticks(m,25,{brake:true});A.ok(m.player.speed<0);
});
test('holding the service brake at the real marked dock keeps the original E eligibility',()=>{
 const m=make(),start=m.player.cursor;
 for(let i=0;i<720&&m.player.cursor<start+13.43;i++)ticks(m,1,{gas:true});
 A.ok(m.player.speed>2.5);A.ok(m.player.cursor<start+14);
 ticks(m,100,{brake:true});
 A.equal(m.player.speed,0);A.equal(m.dockReady,true);
 ticks(m,1,{brake:true,interact:true});A.equal(m.stage,'dock');
 A.equal(m.seaTicks,0);
});
