import test from 'node:test';
import A from 'node:assert/strict';
import {SeaTrail,outerWave} from './outer-sea-wave.mjs';
import {STERN_BACK,HULL_HALF_WIDTH} from './outer-ski-contact.mjs';
test('stern anchors fit the original scaled ski model and leave two distinct sides',()=>{
 A.ok(STERN_BACK<1.636*.64 && STERN_BACK>.96);
 A.ok(HULL_HALF_WIDTH<.677*.64&&HULL_HALF_WIDTH>.30);
});
test('wake keeps emitted heading and signed turn, stops adding at rest and vanishes',()=>{
 const trail=new SeaTrail(),dt=1/60;
 let x=0,z=0,h=0,t=0;
 for(let i=0;i<170;i++){
  const steer=(i>45&&i<86)?1:i>87&&i<120?-1:0;
  t+=dt;h+=steer*1.83*dt;x+=3.55*Math.sin(h)*dt;z+=3.55*Math.cos(h)*dt;
  trail.update(x,z,h,3.55,t,true)
 }
 const samples=trail.samples.slice();A.ok(samples.some(s=>s.turn>.95));A.ok(samples.some(s=>s.turn<-.95));
 for(let i=0;i<176;i++){t+=dt;trail.update(x,z,h,0,t,true);A.ok(trail.samples.every(s=>samples.includes(s)))}
 A.equal(trail.samples.length,0);
});
test('oblique dynamic surface has an actual independent local amplitude under the hull',()=>{
 const x=857,z=470,d=3, t=1.4;
 const before=outerWave(x,z,t,d),stern=outerWave(x-STERN_BACK,z,t,d);
 const s1=outerWave(x,z,t+.2,d);
 A.ok(Math.abs(before.height-s1.height)>.01);
 A.ok(Math.abs(before.height-stern.height)>.005);
 A.ok(outerWave(x,z,t,0).height===0);
});
