import test from 'node:test';
import A from 'node:assert/strict';
import {GANTRY57,trackX57,wheel57,addRails57} from './tidal/gantry-bed-r57.mjs';
import {axis,width,solids,V} from './tidal/routes.mjs';
import {basins,placements,worldCorners,courtY} from './tidal/freight-court-layout.mjs';
const parts=()=>{const a=[],beams=[];addRails57({box:(...row)=>a.push(row),beams});return [...a,...beams.map(o=>[o.color,o.x,o.y,o.s,o.w,o.h,o.d])];};
test('R57 whole new actual rail footprint never overlaps either real driving lane, old rails, legacy cargo models, or collision boundaries',()=>{
 const q=GANTRY57,p=parts();
 let road=Infinity,legacy=Infinity,slab=Infinity,samples=0;A.equal(q.slab,courtY);
 for(const [ink,x,y,s,w,h,d] of p){
  A.ok(Number.isFinite(x+y+s+w+h+d)&&w>0&&h>0&&d>0);
  slab=Math.min(slab,x-w*.5-21,53-x-w*.5,s-d*.5-61,177-(s+d*.5));
  for(let t=s-d*.5;t<s+d*.5+.02;t+=.2){
   const j=Math.min(t,s+d*.5);samples++;
   for(const id of ['bank','yard'])road=Math.min(road,Math.abs(axis(id,j)-x)-width(id,j)-w*.5);
  }
  for(const box of placements){
   const cs=worldCorners(box);const x0=Math.min(...cs.map(c=>c[0])),x1=Math.max(...cs.map(c=>c[0])),s0=Math.min(...cs.map(c=>c[1])),s1=Math.max(...cs.map(c=>c[1]));
   const dx=Math.max(0,x0-x-w*.5,x-w*.5-x1),ds=Math.max(0,s0-s-d*.5,s-d*.5-s1);
   legacy=Math.min(legacy,Math.hypot(dx,ds));
  }
  A.ok(!solids.filter(q=>q.type==='rail'||q.type==='crate'||q.type==='stack').some(o=>Math.abs(x-o.center.x)<w*.5+Math.hypot(o.half.x,o.half.z)&&Math.abs(s+o.center.z)<d*.5+Math.hypot(o.half.z,o.half.x)));
  for(const [_x,sOld] of basins)
   A.ok(s-d*.5>sOld+(sOld===54?6.03:9.28),'R44 gantry strips stay untouched, new route s64 starts cleanly');
 }
 A.ok(road>1.75,'extra real lateral clearance: '+road);A.ok(legacy>7);A.ok(slab>1.,'onto original berth slab '+slab);
 console.log('R57 actual footprint '+JSON.stringify({road,legacy,slab,samples,instances:p.length,station:[q.from,q.to]}));
});
test('R57 the old gantry supports sit on real rail centers and continued solid footing, without moving canopy or contact proxies',()=>{
 const q=GANTRY57;const changed=q.stations.filter(s=>s>q.from);
 A.deepEqual(changed,[98,141]);
 A.deepEqual(q.stations.filter(s=>s<q.from),[]);
 for(const k of [-1,1])for(const s of changed)for(const oldOffset of [-3,3]){
  const x=q.x-k*3.8*q.sc; const support=trackX57(-k),z=s+oldOffset*q.sc;
  A.ok(Math.abs(x-support)<1e-7,'wheel center follows previous real foot');
  const bottom=wheel57.centerY-wheel57.radius;
  A.ok(Math.abs(bottom-wheel57.railTop)<1e-7);
  A.ok(z-wheel57.spacing*q.sc>q.from&&z+wheel57.spacing*q.sc<q.to);
  const casingBottom=V+(.453-.205)*q.sc+wheel57.casingLift;
  A.ok(casingBottom<wheel57.centerY+wheel57.radius&&casingBottom>wheel57.centerY-.025);
 }
});
