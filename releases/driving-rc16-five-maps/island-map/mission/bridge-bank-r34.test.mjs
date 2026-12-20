import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roads} from '../routes.js';
import {halfRoadWidth} from './course.mjs';
import {highwayRailFace} from './as-highway.mjs';
import {buildBridgeBank} from './relief/bridge-bank-r34.mjs';
const {curve,len}=roads.AS;
const section=d=>{
 const u=d/len,p=curve.getPointAt(u),t=curve.getTangentAt(u);
 return {d,x:p.x,z:p.z,nx:-t.z,nz:t.x};
};
const width=(d,s)=>halfRoadWidth('AS',d,s);
const oldGround=(x,z)=>Math.min(10, .55+(x-326)*.25+Math.abs(z-251)*.42);
test('bridge scenery is reversible and cannot write to road/terrain contracts',()=>{
 const observed=[];
 const stats=buildBridgeBank({section,ground:oldGround,width,triangle:(...args)=>observed.push(args)});
 assert.equal(buildBridgeBank({section,ground:oldGround,width,triangle:()=>assert.fail()},false),null);
 assert.deepEqual(stats.range,[319,389]);
 assert.equal(observed.length,stats.triangles);
 assert.ok(stats.rock>2000 && stats.rock<6400);
 assert.ok(stats.wing>60 && stats.wing<180);
 assert.ok(stats.maxCrown>1.35 && stats.maxCrown<4.0);
 // Horizontal clearance depends only on the true road and geometry, not the
 // stub vertical input above; include interpolated vertex/edge/interior samples.
 const n=1700,a=Array.from({length:n+1},(_,i)=>section(310+.05*i));
 let pave=Infinity,rail=Infinity;
 const interp=(a,b,c,u,v)=>[a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]),a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])];
 for(const [A,B,C] of observed){
  for(const [u,v] of [[0,0],[1,0],[0,1],[.5,.5],[.5,0],[0,.5],[1/3,1/3]]){
   const [x,z]=interp(A,B,C,u,v);
   let best=null,dist=Infinity;
   for(const e of a){
    if(Math.abs(e.x-x)>dist)continue;
    const r=Math.hypot(e.x-x,e.z-z);
    if(r<dist){best=e;dist=r;}
   }
   const e=best,s=Math.sign((x-e.x)*e.nx+(z-e.z)*e.nz);
   pave=Math.min(pave,dist-width(e.d,s));
   rail=Math.min(rail,dist-highwayRailFace(e.d,s));
  }
 }
 assert.ok(pave>.185,`minimum art-to-pavement sample: ${pave}`);
 assert.ok(rail>.14,`minimum art-to-rail sample: ${rail}`);
 console.log(JSON.stringify({method:'7 samples per triangle, nearest original arc at .05u intervals',pave,rail,stats}));
});
