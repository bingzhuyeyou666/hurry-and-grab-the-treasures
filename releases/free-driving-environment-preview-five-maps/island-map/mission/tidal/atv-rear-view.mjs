// Actual open ATV camera observation: no new collider or driver motion.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
export const atvRearSeat=r=>!!(r?.stage==='land'&&!r.done&&r.atv&&(r.practiceMode==='atv'||r.landVehicle==='trail_atv'));
export const atvRearSpeed=r=>atvRearSeat(r)&&Number.isFinite(r.v)&&Number.isFinite(r.atv.planarSpeed)&&r.v<=.12&&r.atv.planarSpeed<=3.2;
export const ATV_REAR_RADIUS=.12,ATV_REAR_NEAR=.05,ATV_REAR_FOV=69;
const identity={x:0,y:0,z:0,w:1};
// The original cargo_anchor is a genuine rear rack point (local Y .882,
// Z .762 at .64 scale). The existing shell's highest handlebar is .842
// game units and the original open-roof gate is 1.29u above its deck.
// The first lens is above that rack and behind the actual rider, yet well
// below the real gate. Only test finite nearby guarded alternative lenses
// if a collider or the original vehicle/driver volume makes it unavailable.
const CANDIDATES=Object.freeze([[.435,0],[.435,.115],[.495,0],[.495,.115]]);
export function createATVRearObservation(){
 const shell=new T.Box3(),rider=new T.Box3(),origin=new T.Vector3(),back=new T.Vector3(),p=new T.Vector3(),shape=new R.Ball(ATV_REAR_RADIUS);
 function place(r,quad,eye,aim,camera){
  if(!atvRearSpeed(r)||!quad?.machine?.visible||!quad?.rider?.visible)return false;
  const rack=quad.machine.getObjectByName('cargo_anchor');if(!rack)return false;
  quad.machine.updateWorldMatrix(true,true);quad.rider.updateWorldMatrix(true,true);
  shell.setFromObject(quad.machine);rider.setFromObject(quad.rider);
  rack.getWorldPosition(origin);back.set(Math.sin(r.atv.yaw),0,Math.cos(r.atv.yaw));
  for(const [h,offset] of CANDIDATES){
   p.copy(origin).addScaledVector(back,offset);p.y+=h;
   if(shell.distanceToPoint(p)<ATV_REAR_RADIUS||rider.distanceToPoint(p)<ATV_REAR_RADIUS)continue;
   // The actual rider/fairing collision proxies can be broader than the
   // visible GLB bounds. Never exclude our own original ATV colliders from
   // this camera-only query: even a visually empty proxy must remain clear.
   if(r.world.intersectionWithShape(p,identity,shape,undefined,undefined,undefined,undefined,c=>c.isEnabled()&&
      (c.handle===r.floor.handle||r.refs.has(c.handle)||r.atv.cols.some(x=>x.c.handle===c.handle)))!==null)continue;
   eye.copy(p);aim.copy(p).addScaledVector(back,4.5);aim.y-=1.13;
   camera.fov=ATV_REAR_FOV;camera.near=ATV_REAR_NEAR;return true;
  }return false;
 }
 return {place};
}
