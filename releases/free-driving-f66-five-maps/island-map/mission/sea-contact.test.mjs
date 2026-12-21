import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {Mission} from './rules.mjs'
import {pulseGate,seaContact,seaCopy,seaDistance,SEA_PULSE_RANGE,SEA_PULSE_FACING} from './sea-contact.mjs'
import {skiDisplay} from './hub/ski-instruments.mjs'
const dt=1/60
const make=(x,z,heading=0,hp=100,y=.12)=>({p:new V(x,y,z),heading,hp});
test('common pulse predicate retains original 3D reach, signed direction and close exception',()=>{
 const p=make(0,0);
 assert.equal(pulseGate(p,make(0,8.800001),8.8,1.55).blocked,'range');
 assert.equal(pulseGate(p,make(0,8.8),8.8,1.55).blocked,null);
 assert.equal(pulseGate(p,make(0,8.79,0,100,.57),8.8,1.55).blocked,'range');
 const at=(d,a)=>make(Math.sin(a)*d,Math.cos(a)*d);
 assert.equal(pulseGate(p,at(4,1.55001),8.8,1.55).blocked,'direction');
 assert.equal(pulseGate(p,at(4,1.54999),8.8,1.55).blocked,null);
 assert.equal(pulseGate(p,at(.75001,Math.PI),8.8,1.55).blocked,'direction');
 assert.equal(pulseGate(p,at(.74999,Math.PI),8.8,1.55).blocked,null);
 assert.ok(pulseGate(p,at(4,1.50),8.8,1.55).bearing<0)
});
test('pulse pass/fail exactly matches the pre-change formula for all three original encounter configs',()=>{
 let r=45621321;const f=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296};
 const cfg=[[46,2.28],[7.9,2.25],[8.8,1.55]];
 for(let i=0;i<2048;i++){
  const a=make(f()*10,f()*10,f()*30-15,100,f()*7),b=make(f()*30,f()*30,0,100,f()*8);
  for(const [w,d] of cfg){
   const target=Math.atan2(b.p.x-a.p.x,b.p.z-a.p.z),angle=target-a.heading;
   const before=a.heading+Math.min(Math.PI,Math.max(-Math.PI,Math.atan2(Math.sin(angle),Math.cos(angle))));
   const no=b.p.distanceTo(a.p)>w||Math.abs(before-a.heading)>d&&Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)>.75;
   assert.equal(Boolean(pulseGate(a,b,w,d).blocked),no);
  }
 }
});
const open=(x=5)=>{
 const m=new Mission({terrain:()=>1});m.initSea(x,0,0,0,0,0);m.player.heading=Math.PI/2;
 return m;
};
test('an actual early pulse reports one refusal; holding preserves the prior multi-tick repeat and exact cooldown',()=>{
 const m=open(9);m.drain();
 m.step(dt,{action:true});assert.equal(m.enemy.hp,100);
 assert.deepEqual(m.drain(),[{type:'sea-pulse-refused',cause:'range'}]);
 for(let i=0;i<7;i++)m.step(dt,{action:true});
 assert.deepEqual(m.drain(),[]);
 m.enemy.p.x=5;m.step(dt,{action:true});
 assert.equal(m.enemy.hp,75);assert.equal(m.cooldown,29);
 const hit=m.drain();assert.equal(hit[0].type,'hit');
 for(let i=0;i<28;i++)m.step(dt,{action:true});
 assert.equal(m.enemy.hp,75);assert.equal(m.cooldown,1);
 m.step(dt,{action:true});assert.equal(m.enemy.hp,50);assert.equal(m.cooldown,29);
});
test('direction, charge and recovered key notices never fabricate a hit; exact original hit cancels hold delay',()=>{
 const m=open();m.player.heading=0;m.drain();m.step(dt,{action:true});
 assert.deepEqual(m.drain(),[{type:'sea-pulse-refused',cause:'direction'}]);
 m.step(dt,{});m.player.heading=Math.PI/2;m.cooldown=2;
 assert.equal(seaContact(m.player,m.enemy,m.cooldown).state,'charge');
 m.step(dt,{action:true});
 assert.deepEqual(m.drain(),[{type:'sea-pulse-refused',cause:'charge'}]);
 assert.equal(m.enemy.hp,100);m.step(dt,{action:true});assert.equal(m.enemy.hp,75);
 m.drain();m.enemy.hp=0;m.step(dt,{});m.step(dt,{action:true});
 assert.deepEqual(m.drain(),[{type:'sea-pulse-refused',cause:'recovery'}]);
 assert.equal(m.stage,'sea');
});
test('slightly outside 8 metres never looks inside; bow and chase share that readout',()=>{
 const a=make(0,0),b=make(.400001,0,0,0);
 const c=seaContact(a,b,0);assert.equal(c.state,'recovery');
 assert.equal(seaDistance(c.flat*20),'＞8.0');assert.equal(seaDistance(8),'8.0');
 assert.equal(skiDisplay({metres:c.flat*20,distanceLabel:seaDistance(c.flat*20)+' m'}).distance,'＞8.0 m');
 assert.match(seaCopy(c,{action:'B',brake:'S'}).detail,/不用再按 B/);
 assert.match(seaCopy({...c,state:'ready'},{action:'B'}).message,/按 B/);
 assert.match(seaCopy({...c,state:'direction',bearing:-1.45}).message,/左侧/);
 assert.equal(SEA_PULSE_RANGE,8.8);assert.equal(SEA_PULSE_FACING,1.55);
});
test('at the old clock limit a passive pickup within exactly 8m still wins first, any heading; outside loses',()=>{
 for(const [distance,stage] of [[.4,'won'],[.400001,'lost']]){
  for(const facing of [-.91,3.0]){
   const m=open(distance);m.enemy.hp=0;m.player.heading=facing;m.seaTicks=7199;m.drain();m.step(dt,{});
   assert.equal(m.stage,stage);assert.equal(m.seaTicks,7200);
   const oldTick=m.tickNo;m.step(.1,{action:true});
   assert.equal(m.tickNo,oldTick);
  }
 }
 const m=open(.39);m.enemy.hp=25;m.player.heading=-Math.PI/2;m.drain();m.step(dt,{action:true});
 assert.equal(m.stage,'won');assert.equal(m.reason,'sea-recovery');
 assert.equal(m.drain().some(x=>x.type==='sea-pulse-refused'),false);
});
