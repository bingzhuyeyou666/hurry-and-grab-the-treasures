import {test} from 'node:test';
import A from 'node:assert/strict';
import {createFoamPlan,sampleFoam,FOAM_COUNT} from './ridge/current-foam.mjs';
import {current,currentAtStation,point,width} from './ridge/routes.mjs';
const plan=createFoamPlan();
test('Reservoir foam reuses 72 places; existing signed current is identical in longitudinal route and world station coordinates',()=>{
 A.equal(FOAM_COUNT,72);A.equal(plan.filter(p=>p.id==='quiet').length,36);A.equal(plan.filter(p=>p.id==='rapid').length,36);
 for(const route of ['quiet','rapid'])A.ok(createFoamPlan(route).length===72&&createFoamPlan(route).every(p=>p.id===route));
 for(const p of [...plan,...createFoamPlan('quiet'),...createFoamPlan('rapid')])for(const t of [0,16,40,64,82]){
  A.deepEqual(current(p.id,p.d,t),currentAtStation(p.id,p.s,t));
  const q=sampleFoam(p,t),basis=point(p.id,q.course,q.side).t;
  A.ok(Math.abs(q.side)<=width(p.id,q.course)*.8+1e-9);
  if(q.width>0){
   A.ok(Math.abs(q.vx*basis.x+q.vz*basis.z-q.along)<1e-8);
   A.ok(Math.abs(-q.vx*basis.z+q.vz*basis.x-q.across)<1e-8);
   const forward=-Math.sin(q.yaw)*q.vx-Math.cos(q.yaw)*q.vz;
   A.ok(Math.abs(forward-Math.hypot(q.vx,q.vz))<1e-8);
  }
 }
});
test('Foam places move upstream on quiet and downstream on rapid; reduced motion pins the particles without mislabeling the true crossflow',()=>{
 const q=plan.find(p=>p.id==='quiet'&&p.s>252),r=plan.find(p=>p.id==='rapid'&&p.s>252);
 const t=41.0,quiet=sampleFoam(q,t),rapid=sampleFoam(r,t);
 A.ok(quiet.along<0&&quiet.course<q.d);
 A.ok(rapid.along>0&&rapid.course>r.d);
 const sides=new Set;
 for(let i=0;i<120;i++){
  const time=34+i/12,k=sampleFoam(r,time,true);
  A.equal(k.course,r.d);A.equal(k.side,r.lane);
  A.equal(k.across,current('rapid',r.d,time).across);
  sides.add(Math.sign(k.across));
 }
 A.deepEqual(sides,new Set([-1,1]));
 assertFinite(plan.filter(p=>p.s>375).map(p=>sampleFoam(p,43)));
 function assertFinite(items){for(const q of items)for(const v of Object.values(q))A.ok(Number.isFinite(v));}
});
