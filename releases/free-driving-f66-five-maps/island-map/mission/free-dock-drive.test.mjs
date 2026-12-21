import {test} from 'node:test';
import A from 'node:assert/strict';
import {createFreeDrive,blocked,footprint,PARK,DECK} from './free-dock-drive.mjs';
import {FreeDockPractice} from './free-dock-practice.mjs';
const T=1/60,deg=x=>180*x/Math.PI,keys=(f,k,n)=>{for(let i=0;i<n;i++)f.step(k,T);return f.read()};
const current=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);const wide={min:0,x0:-100,x1:100,z0:-100,z1:100};
test('no power steers wheels only; steering under rolling power rotates actual nose and curves X/Z',()=>{
 const f=createFreeDrive({x:0,z:0,h:0},{deck:wide,solids:[]});
 const s=f.read(),b=keys(f,{right:true},40);
 A.deepEqual([s.x,s.z,s.h],[b.x,b.z,b.h]);A.ok(deg(b.wheel)<-24);
 const q=keys(f,{gas:true,right:true},77);
 A.ok(q.x<s.x-1&&q.z>s.z+1&&deg(q.h)<-39);
 const r=keys(f,{gas:true},19);
 A.ok(r.x<q.x-.57&&r.z>q.z+.3&&Math.abs(r.wheel)<.002);
 A.equal(blocked(r,[],wide),null);
});
test('reverse follows independent signed gear and old brake priority, not backward on a rail',()=>{
 const f=createFreeDrive({x:0,z:0,h:.71},{deck:wide,solids:[]});
 const old=keys(f,{gas:true},44);
 const both=keys(f,{gas:true,brake:true},50);
 A.equal(both.speed,0);
 const waiting=keys(f,{gas:true,brake:true},50);
 A.deepEqual([both.x,both.z,both.h],[waiting.x,waiting.z,waiting.h]);
 keys(f,{},1);const back=keys(f,{brake:true,right:true},65);
 A.ok(back.speed<-.9&&back.h>waiting.h+.15);
 A.ok((back.x-waiting.x)*Math.sin(waiting.h)+(back.z-waiting.z)*Math.cos(waiting.h)<-.4);
});
test('real quay object is impassable and recovery requires a genuine reversing trajectory',()=>{
 const f=createFreeDrive(),o=keys(f,{brake:true},250);A.match(o.stalled,/west-/);A.equal(o.speed,0);
 const a=keys(f,{brake:true},60);A.deepEqual([a.x,a.z,a.h],[o.x,o.z,o.h]);A.equal(a.hitCount,1);
 A.deepEqual(f.step({},T,true),['restarted']);
 const before=f.read();
 const retreat=keys(f,{gas:true},38);
 A.ok(retreat.speed>.8&&current(before,retreat)>.43);A.equal(blocked(retreat),null);
 A.equal(retreat.hitCount,1);A.equal(retreat.stalled,null);
});
test('physical support fails at the quay edge, with no lane projection or snap',()=>{
 const f=createFreeDrive({x:751.2,z:422.9,h:Math.PI});
 const o=keys(f,{gas:true},180);A.equal(o.stalled,'deck-edge');
 A.ok(footprint(o).every(([x,z])=>x>=DECK.x0&&x<=DECK.x1&&z>=DECK.z0&&z<=DECK.z1));
 A.ok(o.z<421&&o.z>420.50);
});
test('free mode changes no mission persistence and only accepts a physically parked and stopped pickup',()=>{
 const m=new FreeDockPractice(()=>-1),p=m.player;
 A.ok(m.free);A.equal(m.stage,'land');
 m.step(T,{interact:true});A.equal(m.stage,'land');
 m.pause();const held=p.p.clone();m.step(.1,{gas:true});A.ok(p.p.equals(held));m.pause();
 const intended=createFreeDrive({x:PARK.x,z:PARK.z,h:0});
 A.ok(intended.read().parked);
 // Unit test isolates the geometric park-accept predicate; ordinary replay drives to the bay.
 m.carControl=intended;m.copyFreePose(intended.read());
 m.step(T,{});m.step(T,{interact:true});A.equal(m.stage,'dock');A.equal(m.seaTicks,0);
});
test('matching real PD rails block contact, not merely terrain support',async ()=>{
 const {practiceRails}=await import('./free-dock-road-rails.mjs');
 const f=createFreeDrive({x:750.75,z:421.35,h:0},{solids:practiceRails(()=>-1)});
 const a=keys(f,{gas:true},155);
 A.match(a.blocked,/pd-bridge/);
 const b=keys(f,{gas:true},55);
 A.deepEqual([a.x,a.z,a.h],[b.x,b.z,b.h]);
});
