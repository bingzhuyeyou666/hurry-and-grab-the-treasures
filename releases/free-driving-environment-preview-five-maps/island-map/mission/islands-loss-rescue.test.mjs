import test from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import {planLossRescue,lossRescuePose,lossRescueCamera,certifiedRescueWater} from './islands-loss-rescue.mjs';
const boat=(x,z,w=1.0,l=2.2)=>{const o=new T.Group();o.add(new T.Mesh(new T.BoxGeometry(w,1,l),new T.MeshBasicMaterial()));o.position.set(x,.12,z);return o;};
const p={x:941.5529167472272,y:.12,z:585.8049703830561},e={x:935.8072395382586,y:.12,z:583.9348899038314},deep=()=>-2;
const input=()=>({player:boat(p.x,p.z),rival:boat(e.x,e.z),rescue:boat(0,0,1.99,5.088),pilot:new T.Vector3(...Object.values(p)),opponent:new T.Vector3(...Object.values(e)),surface:deep,terrain:deep,aspect:16/9});
test('Result-only approach uses measured full craft envelope and stops continuously; no player or rival pose is written',()=>{
 const a=input();const old=[a.player.position.toArray(),a.rival.position.toArray(),a.rescue.position.toArray()],plan=planLossRescue(a);A(plan);
 A.deepEqual([a.player.position.toArray(),a.rival.position.toArray(),a.rescue.position.toArray()],old);
 A(plan.minGap>=.42-1e-8);A(plan.camera.maxX<=.89&&plan.camera.maxY<=.89);
 const first=lossRescuePose(plan,0),end=lossRescuePose(plan,8),later=lossRescuePose(plan,30);
 A.deepEqual(first.position,plan.start);A.equal(first.speed,0);A.equal(end.phase,'stopped');A.equal(end.speed,0);A.deepEqual(end,later);
 for(let i=0;i<=480;i++){
  const v=lossRescuePose(plan,i/60),[x,,z]=v.position,r=plan.radii;
  A(Math.hypot(x-p.x,z-p.z)>=r[0]+r[2]+.41999);
  A(Math.hypot(x-e.x,z-e.z)>=r[1]+r[2]+.41999);
 }
 for(const aspect of [4/3,16/9]){const frame=lossRescueCamera(plan.view,aspect,deep);A(frame&&frame.maxX<=.89&&frame.maxY<=.89);}
});
test('Do not present a rescue arrival when the real water corridor or camera cannot be certified',()=>{
 A.equal(planLossRescue({...input(),surface:()=>.1}),null);
 A.equal(planLossRescue({...input(),terrain:()=>.1}),null);
 A.equal(planLossRescue({...input(),aspect:.08}),null);
 A.equal(lossRescuePose(null,20),null);
});
test('Whole original open-water lattice is checked, including true berth, shoal and bay edges',()=>{
 const a={x:940,z:575},b={x:933,z:575},radius=2.8;
 const ok=certifiedRescueWater(a,b,radius,deep,deep);A(ok);A(ok.corners>2&&ok.roof===-2);
 A.equal(certifiedRescueWater(a,b,radius,(x,z)=>x===935&&z===573?0:-2,deep),null);
 A.equal(certifiedRescueWater({x:749,z:445},{x:749,z:440},radius,deep,deep),null);
 A.equal(certifiedRescueWater({x:930,z:526},{x:937,z:531},radius,deep,deep),null);
 A.equal(certifiedRescueWater({x:942,z:590},{x:930,z:590},radius,deep,deep),null);
});
