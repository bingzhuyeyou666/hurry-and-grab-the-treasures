import {Vector3,Quaternion} from 'three'
import {clamp} from './transfer.mjs'
export const DOCK_ENTRY_FRAMES=64
const smooth=x=>{const u=clamp(x);return u*u*u*(10+u*(-15+6*u))}
const lerp=(a,b,u)=>a+(b-a)*u
const endDir=new Vector3(),startDir=new Vector3(),turn=new Quaternion(),rot=new Quaternion()

// Integrate the outgoing view once. This is camera-only: no clock, commands,
// or world model are changed by the saved shot.
export function latchDockApproach(camera,look,carY){
 return {eye:camera.position.clone(),look:look.clone(),fov:camera.fov,
  clearance:Math.max(camera.position.y,carY+1.24)}
}
export function dockApproach(from,tick,eye,aim){
 const u=clamp(tick/DOCK_ENTRY_FRAMES),orientation=smooth(u);
 if(u>=1)return {fov:55,active:false}
 // First lift straight through the open area above the rider. Side movement
 // only starts when the eye is above the original roll bar envelope. Next
 // settle into the original moving shoulder camera, and its original lens.
 const lift=smooth(u/.215),side=smooth((u-.218)/.782),settle=smooth((u-.54)/.46);
 const x=lerp(from.eye.x,eye.x,side),z=lerp(from.eye.z,eye.z,side);
 const y=lerp(lerp(from.eye.y,from.clearance,lift),eye.y,settle);
 endDir.copy(aim).sub(eye);startDir.copy(from.look).sub(from.eye);
 const length=lerp(startDir.length(),endDir.length(),orientation);
 endDir.normalize();startDir.normalize();
 turn.setFromUnitVectors(startDir,endDir);rot.identity().slerp(turn,orientation);
 startDir.applyQuaternion(rot).normalize();
 eye.set(x,y,z);
 aim.copy(eye).addScaledVector(startDir,length);
 return {fov:lerp(from.fov,55,orientation),active:true};
}
