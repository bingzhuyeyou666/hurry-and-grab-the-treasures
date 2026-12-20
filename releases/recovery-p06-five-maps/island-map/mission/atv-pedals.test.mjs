import {test} from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './tidal/sim.mjs';
import {ATV,PICKUP} from './tidal/atv-course.mjs';

await initPhysics();
const gas={gas:true},brake={brake:true},both={gas:true,brake:true};
function step(r,n,input){for(let i=0;i<n;i++)r.step(input);}
function atv(fn){
 const r=new Race({atvTrial:true});
 try {
  A.ok(r.setLandVehicle(ATV));r.choose(1);
  for(let i=0;i<5200&&!r.hit&&!r.done;i++)r.step(gas);
  A.equal(r.hit?.id,'jumbo-A');A.equal(r.strikes,1);
  return fn(r);
 } finally { r.free(); }
}
test('Tidal ATV needs uninterrupted brake-only hold: overlap does not carry partial reverse across the collision stop',()=>atv(r=>{
 const s=r.s;
 step(r,20,brake);step(r,30,both);step(r,27,brake);
 A.equal(r.atv.reversing,false);A.equal(r.v,0);A.equal(r.s,s);A.equal(r.hit?.id,'jumbo-A');
 step(r,1,brake);A.ok(r.atv.reversing);A.ok(r.v<-.04&&r.s<s);
 step(r,54,brake);A.equal(r.hit,null);A.equal(r.strikes,1);A.ok(s-r.s>.8);
 A.equal(r.events.filter(e=>e.id==='restart'&&e.reverse).length,1);
}));
test('Tidal ATV both pedals brake existing reverse momentum, release/regrab requires original hold, and does not permit pushing through',()=>atv(r=>{
 const impact=r.s;
 step(r,125,brake);A.ok(r.v< -2.9);A.ok(r.atv.reversing);A.equal(r.hit,null);
 const from=r.s;
 step(r,1,both);A.ok(!r.atv.reversing&&r.v<0&&r.v> -2.9);
 step(r,179,both);A.equal(r.v,0);A.ok(from-r.s>.1&&from-r.s<.29);
 const stopped=r.s;
 step(r,27,brake);A.ok(!r.atv.reversing);A.equal(r.s,stopped);
 step(r,1,{});step(r,27,brake);A.ok(!r.atv.reversing);A.equal(r.s,stopped);
 step(r,1,brake);A.ok(r.atv.reversing&&r.v<0);
 for(let i=0;i<260&&!r.hit;i++)r.step(gas);
 A.equal(r.hit?.id,'jumbo-A');A.equal(r.strikes,2);A.ok(Math.abs(r.s-impact)<.025);
 const collision=r.s;
 step(r,125,both);A.equal(r.s,collision);A.equal(r.v,0);A.equal(r.strikes,2);
 r.reset();A.equal(r.atv,null);A.ok(r.setLandVehicle(PICKUP));
}));
