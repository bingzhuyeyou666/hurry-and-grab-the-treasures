import {test} from 'node:test';
import A from 'node:assert/strict';
import {AIR_LENS,airViewAim,createAirView,flightHeading} from './air-view.mjs';
const v=()=>({set(x,y,z){this.x=x;this.y=y;this.z=z}});
test('original chase is default, switching is discrete and scoped to controllable flight',()=>{
 const x=createAirView();
 A.equal(x.view,'chase');A.equal(x.toggle(false),false);A.equal(x.toggle(true),true);A.equal(x.view,'cockpit');
 x.sync(true);A.equal(x.view,'cockpit');x.sync(false);A.equal(x.view,'chase');
 x.toggle(true);x.reset();A.equal(x.view,'chase');
});
test('map bearing uses the actual world heading and wraps',()=>{
 A.deepEqual([0,Math.PI/2,Math.PI,-Math.PI/2,8*Math.PI,NaN].map(flightHeading),[180,90,0,270,180,null]);
});
test('at full visible bank the view remains near level, with fixed lens and no bank in reduced motion',()=>{
 const eye={x:8,y:42,z:-22},a=v(),up=v();
 const actor=Object.freeze({heading:Math.PI/2,roll:.35,speed:6,alt:11});
 const normal=airViewAim(a,up,eye,actor,false);
 A.equal(normal,AIR_LENS.maxBank);A.ok(Math.abs(up.y-Math.cos(normal))<1e-10);
 const visible={...a};A.equal(airViewAim(a,up,eye,actor,true),0);
 A.deepEqual([...Object.values(up).slice(1)].map(n=>n||0),[0,1,0]);A.deepEqual({...a},visible);
 A.equal(a.x,eye.x+AIR_LENS.lead);A.ok(a.y<eye.y&&a.z===eye.z);
});
