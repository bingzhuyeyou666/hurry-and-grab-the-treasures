// Optional single-camera observation on the actual Tide Port rigid ski.
// This neither controls the craft nor changes any collision/float geometry.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
export const trueSkiRearSeat=r=>!!(r?.stage==='sea'&&!r.done&&r.skiPose&&
 (r.practiceMode==='physical-ski'||r.formalRigidSki)&&!r.physicalRecovery?.contact);
export const trueSkiRearSpeed=r=>{
 const p=r.skiPose;
 // Actual stationary or reversing/astern coasting, not a fast sideways
 // drift or forward drive. The original reverse limit is unchanged.
 return !!p&&Number.isFinite(p.speed)&&Number.isFinite(p.signed)&&p.speed<=3.2&&p.signed<=.086;
};
const radius=.095,identity={x:0,y:0,z:0,w:1};
export function createTidalTrueSkiRearView(scene){
 let boards=null;
 const shape=new R.Ball(radius),matrix=new T.Matrix4(),center=new T.Vector3(),size=new T.Vector3(),q=new T.Quaternion(),
  own=new T.Box3(),rider=new T.Box3(),anchor=new T.Vector3(),back=new T.Vector3(),point=new T.Vector3();
 function visibleBoards(){
  if(boards)return boards;
  const out=[];scene.updateMatrixWorld(true);
  // Inspect the original actual drawn instances once. Some original B2
  // boards aren't registered with water physics. This is strictly a camera
  // near-plane clearance check, NOT an extra collision or terrain patch.
  scene.traverse(o=>{
   if(!o.isInstancedMesh||o.geometry?.type!=='BoxGeometry')return;
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);matrix.decompose(center,q,size);
    if(Math.abs(center.x)<.001&&center.z>=-248.4&&center.z<=-243&&
       Math.abs(size.x-1.7)<1e-4&&Math.abs(size.y-.114)<1e-4&&Math.abs(size.z-.147)<1e-4){
     out.push(new T.Box3().setFromCenterAndSize(center,size));
    }
   }
  });boards=out;return boards;
 }
 function place(r,jet,mariner,eye,aim,camera){
  if(!trueSkiRearSeat(r)||!trueSkiRearSpeed(r))return false;
  const stern=jet.getObjectByName('cargo_anchor');if(!stern)return false;
  jet.updateWorldMatrix(true,true);mariner.updateWorldMatrix(true,true);
  stern.getWorldPosition(anchor);own.setFromObject(jet);rider.setFromObject(mariner);
  const angle=r.skiPose.yaw;back.set(Math.sin(angle),0,Math.cos(angle));
  const mesh=visibleBoards();
  // The single distinct stern-mounted observation starts above the existing
  // stern cargo socket. Try only bounded nearby physically clear positions.
  for(const [height,offset] of [[.65,.0],[.83,.0],[1.01,.0],[.83,-.18],[1.01,-.18]]){
   point.copy(anchor).addScaledVector(back,offset);point.y+=height;
   if(own.distanceToPoint(point)<radius||rider.distanceToPoint(point)<radius||
      mesh.some(b=>b.distanceToPoint(point)<radius))continue;
   if(r.world.intersectionWithShape(point,identity,shape,undefined,undefined,undefined,r.body,c=>c.isEnabled()&&r.refs.has(c.handle))!==null)continue;
   eye.copy(point);aim.copy(point).addScaledVector(back,5.0);aim.y-=1.24;
   camera.fov=74;camera.near=.035;return true;
  }
  return false;
 }
 return {place};
}
