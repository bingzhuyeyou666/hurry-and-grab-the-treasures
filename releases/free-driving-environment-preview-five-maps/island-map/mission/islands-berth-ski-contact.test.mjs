import test from 'node:test';
import A from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import {BERTHS50,pilePlan50,buildBerth50} from './harbor/berth-waterline-r50.mjs';
import {dockPlankY} from './apron.js';
import {BERTH_SKI_PILES,berthPostVertices,berthSkiClearance,sweepBerthSki,createIslandsBerthPostColliders,createIslandsBerthPostHull,ISLANDS_BERTH_NORMAL_GROUP} from './islands-berth-ski-contact.mjs';
import {createWaterContactHull} from './maps/rapier-water-recovery.mjs';
import {shoreCopy} from './shore-guide.mjs';
const pose=(x,z,h)=>({x,z,h});
test('the 15 individual post outlines use the exact original rendered octagons and not a solid berth rectangle',()=>{
 const authored=BERTHS50.flatMap(b=>pilePlan50(b).map(([x,z,r])=>[x,z,r]));
 A.equal(BERTH_SKI_PILES.length,15);
 A.deepEqual(BERTH_SKI_PILES.map(({x,z,r})=>[x,z,r]),authored);
 const vertices=[];
 for(const finger of [false,true])buildBerth50((p,c,k)=>{if(k===13.42)vertices.push(p);},()=>-3,dockPlankY,finger);
 for(const p of BERTH_SKI_PILES){
  const b=berthPostVertices(p,()=>-3,p.x,p.z);A.equal(b.length,48);
  for(let i=0;i<b.length;i+=3)A(vertices.some(v=>Math.hypot(v[0]-p.x-b[i],v[1]-b[i+1],v[2]-p.z-b[i+2])<1e-6),'actual timber geometry');
 }
 A(berthSkiClearance(749,444,0)>.30);
 A(berthSkiClearance(754,446,0)>.40);
 // These water gaps are genuine geometric gaps, not one new barrier.
 A(berthSkiClearance(745.58,438.59,Math.PI)>.6);
 A.equal(sweepBerthSki(pose(746,445,Math.PI),pose(746,439,Math.PI)),1);
});
test('both measured ordinary approach trajectories clip before their actual post, and separating motion remains possible',()=>{
 const examples=[
  [pose(748.2725721728705,443.4592994854084,-3.7132297727783685),pose(748.3129482598592,443.3971807303906,-3.7194559537349248)],
  [pose(754.8133407441701,445.31044129691753,3.7913995123203863),pose(754.7685191448861,445.25145772287937,3.7913995123203863)]
 ];
 for(const [a,b]of examples){
  A(berthSkiClearance(a.x,a.z,a.h)>.003);
  A(berthSkiClearance(b.x,b.z,b.h)<0);
  const f=sweepBerthSki(a,b);A(f>0&&f<1);
  const q=pose(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,a.h+(b.h-a.h)*f);
  A(berthSkiClearance(q.x,q.z,q.h)>=.00299);
  A.equal(sweepBerthSki(q,a),1);
 }
 A.match(shoreCopy({cause:'berth',turn:'left'},{gas:'I',left:'J',right:'L'}),/木桩.*松 I，J 左转/);
});
test('post-only exact Rapier shape keeps original mass/inertia and original vessel/bed collision pairing',async()=>{
 await R.init();
 const w=new R.World({x:0,y:-9.81,z:0});w.timestep=1/60;
 const bed=w.createCollider(R.ColliderDesc.cuboid(8,.1,8).setTranslation(0,-3,0).setCollisionGroups(ISLANDS_BERTH_NORMAL_GROUP));
 const posts=createIslandsBerthPostColliders(w,R,()=>-3,749,444,8);A.equal(posts.length,15);
 const a=createWaterContactHull(w,{x:0,y:.34,z:0,half:{x:.432,y:.36,z:1.077}});
 const b=createWaterContactHull(w,{x:4,y:.34,z:3,half:{x:.432,y:.36,z:1.077}});
 const props=h=>({mass:h.mass(),com:h.localCom(),inertia:h.principalInertia()});
 const mass=props(a.hull),aux=createIslandsBerthPostHull(w,R,a.hull,a.collider),other=createIslandsBerthPostHull(w,R,b.hull,b.collider);
 A.deepEqual(props(a.hull),mass);
 const interacts=(a,b)=>!!((a.collisionGroups()>>>16)&(b.collisionGroups()&65535))&&!!((b.collisionGroups()>>>16)&(a.collisionGroups()&65535));
 A(interacts(a.collider,b.collider));A(interacts(a.collider,bed));A(!interacts(aux,bed));A(!interacts(aux,other));A(!interacts(aux,b.collider));
 for(const {collider}of posts){A(interacts(aux,collider));A(!interacts(a.collider,collider));}
 w.step();A.deepEqual(props(a.hull),mass);
 w.free();
});
