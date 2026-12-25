import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hEastTurnout,H_EAST_TURNOUT as design} from './urban/h-east-turnout.mjs';
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
test('H new east pads preserve every original top boundary point and the west side; every slope joins the actual top',()=>{
 const x=495,z=334,{radius:r,east,taper}=design;
 const {top,slopes}=hEastTurnout(x,z,()=>2.68);
 A.equal(east,2.25);A.equal(r,4.6);A.equal(taper,1.26);
 const near=(a,b)=>Math.abs(a-b)<1e-8;
 A(near(Math.min(...top.map(p=>p[0])),x-r));
 A(near(Math.max(...top.map(p=>p[0])),x+r+east));
 A(near(Math.min(...top.map(p=>p[1])),z-r));
 A(near(Math.max(...top.map(p=>p[1])),z+r));
 for(let i=0;i<=18;i++){
  const a=-r+2*r*i/18,d=Math.sqrt(Math.max(0,r*r-a*a));
  for(const p of [[x+a,z+d],[x+a,z-d]])A(top.every((q,j)=>cross(q,top[(j+1)%top.length],p)>-1e-7),p);
 }
 A.equal(top.length,slopes.length);
 for(let i=0;i<top.length;i++){
  const q=top[i],p=top[(i+1)%top.length],f=slopes[i];
  A.deepEqual(f[0],[q[0],3,q[1]]);A.deepEqual(f[1],[p[0],3,p[1]]);
  A.deepEqual(f[2],slopes[(i+1)%slopes.length][3]);
  A(Math.abs(f[3][1]-2.684)<1e-9);
 }
 const land=readFileSync(new URL('../land.js',import.meta.url),'utf8');
 A.match(land,/apron\.H\.push\(expanded\.top\)/);A.match(land,/survey\.quad\(\.\.\.Q,'H东侧实铺面连续边坡'\)/);
 A.match(land,/quad\(\.\.\.Q,0x878276,7\.2\)/);
});
