import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apronUnion,nodeApron,throatPaint} from './urban/coastal-aprons.mjs';
import {roads} from '../routes.js';
import {halfRoadWidth} from './course.mjs';
const A=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
const area=all=>all.reduce((v,q)=>v+Math.abs(A(...q))/2,0);
const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
const covered=(q,p,eps=1e-8)=>{
 const signs=q.map((a,i)=>A(a,q[(i+1)%q.length],p));
 return signs.every(s=>s>=-eps)||signs.every(s=>s<=eps)
};
test('At the coastal road seam the render union is exact on overlapping quads and leaves real gaps unfilled',()=>{
 assert.equal(area(apronUnion([rect(0,0,2,2),rect(1,1,3,3)])),7);
 assert.equal(area(apronUnion([rect(0,0,2,2),rect(2,0,3,2),rect(6,1,7,2)])),7);
 assert.ok(!apronUnion([rect(0,0,2,2),rect(6,1,7,2)]).some(q=>covered(q,[3,1])));
});
test('Actual S/H junction cuts cover the old footprint without widening or crossing the branching street paint',()=>{
 const stock={S:[],H:[]};
 for(const [key,{points:p,len}] of Object.entries(roads)){
  const edge=(i,w)=>{
   const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z;
   const r=w*halfRoadWidth(key,i*len/(p.length-1))/Math.hypot(dx,dz);
   return [p[i].x+dz*r,p[i].z-dx*r];
  };
  for(let i=1;i<p.length;i++){
   const node=nodeApron(key,i,p.length,len);
   if(node)stock[node].push([edge(i-1,-1),edge(i-1,1),edge(i,1),edge(i,-1)]);
  }
 }
 for(const q of Object.values(stock)){
  const both=apronUnion(q),all=q.flat(),x=Math.min(...all.map(v=>v[0])),z=Math.min(...all.map(v=>v[1]));
  const W=Math.max(...all.map(v=>v[0]))-x,H=Math.max(...all.map(v=>v[1]))-z;
  assert.ok(both.length>20&&both.length<5000);
  let seed=157;
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  let hits=0;
  for(let i=0;i<3000;i++){
   const p=[x+rand()*W,z+rand()*H],old=q.some(a=>covered(a,p)),now=both.filter(a=>covered(a,p));
   assert.equal(now.length>0,old,'shared paved shape changed at '+p);
   assert.ok(now.length<=1,'stacked replacement triangles at '+p);
   if(old)hits++;
  }
  assert.ok(hits>200);
 }
 assert.equal(throatPaint('HT','H',20),false);
 assert.equal(throatPaint('HF','H',20),true);
 assert.equal(throatPaint('HF','H',35),false);
 assert.equal(nodeApron('PD',2,40,60),null);
});
