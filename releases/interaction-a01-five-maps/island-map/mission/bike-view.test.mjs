import {test} from 'node:test';
import A from 'node:assert/strict';
import {BIKE_EYE,BIKE_LENS,bikeEyes,createBikeView} from './bike-view.mjs';
const v=()=>({set(x,y,z){this.x=x;this.y=y;this.z=z;}});
test('view may toggle only during riding and is independent per sortie',()=>{
 const a=createBikeView(),b=createBikeView();A.equal(a.toggle(false),false);A.equal(a.view,'chase');
 A.equal(a.toggle(true),true);A.equal(a.view,'rider');A.equal(b.view,'chase');a.sync(true);A.equal(a.view,'rider');
 a.sync(false);A.equal(a.view,'chase');a.toggle(true);a.reset();A.equal(a.view,'chase');
});
test('world eye follows measured rider and actual heading without rolling or looking back in reverse',()=>{
 const a=v(),b=v(),p={heading:Math.PI/2,p:{x:4,y:3,z:12},roll:.125,speed:1.6};
 bikeEyes(a,b,p);const expected={...a},look={...b};
 A.ok(Math.abs(a.x-(4-BIKE_EYE[2]*.66))<1e-8);A.equal(a.y,3+BIKE_EYE[1]*.66);
 A.ok(Math.abs((b.x-a.x)-BIKE_LENS.lead)<1e-8);A.equal(b.z,a.z);
 bikeEyes(a,b,{...p,roll:-.125,speed:-.8});A.deepEqual({...a},expected);A.deepEqual({...b},look);
});
test('no input, speed, absolute terrain height, camera rate or game state is written',()=>{
 const a=v(),b=v(),p=Object.freeze({heading:0,p:Object.freeze({x:4,y:38,z:11}),roll:.125,speed:2.45});
 bikeEyes(a,b,p);A.ok(a.z>11&&a.y>39);A.ok(b.z>a.z&&b.y<a.y);
 A.ok([a.x,a.y,a.z,b.x,b.y,b.z].every(Number.isFinite));
});
