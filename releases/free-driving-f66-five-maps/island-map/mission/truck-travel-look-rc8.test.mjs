import test from 'node:test'
import assert from 'node:assert/strict'
import {truckTravelAim} from './truck-travel-look-rc8.mjs'
const from=(h=0,speed=2)=>({x:0,z:0,h,speed,lat:0});
const to=(x,z,lateral,heading=0,speed=2)=>({p:{x,z},lateral,heading,speed});
test('directional camera follows the actual road-relative movement, and not a stopped parking assist or backwards motion',()=>{
 const l=truckTravelAim(0,from(),to(.05,.18,.05),6);
 const r=truckTravelAim(0,from(),to(-.05,.18,-.05),6);
 assert.ok(l>.07);assert.equal(l,-r);assert.ok(Math.abs(l)<=.128);
 assert.equal(truckTravelAim(0,from(),to(.05,.18,0),6),0); // ordinary curvature
 assert.equal(truckTravelAim(0,from(0,0),to(.05,0,.05,0,0),6),0);
 assert.equal(truckTravelAim(0,from(),to(.05,0,.05),6),0); // accepted progress prevented
 assert.equal(truckTravelAim(0,from(0,-.8),to(-.05,-.18,-.05,0,-.8),6),0);
 const angled=truckTravelAim(0,from(Math.PI/2),to(.18,-.05,.05,Math.PI/2),6);
 assert.equal(angled,l);
});
test('tracking builds and settles with controlled game time, never leaps on a zero-step redraw',()=>{
 const a=truckTravelAim(0,from(),to(.06,.18,.06),6);assert.ok(a>0);
 const b=truckTravelAim(a,from(),to(0,.18,0),6);assert.ok(b>=0&&b<a);
 assert.equal(truckTravelAim(a,from(),to(0,0,0),0),a);
 assert.equal(truckTravelAim(a,from(),to(0,0,0),-1),0);
 let c=a;
 for(let i=0;i<8;i++)c=truckTravelAim(c,from(),to(0,.18,0),6);
 assert.equal(c,0);
});
