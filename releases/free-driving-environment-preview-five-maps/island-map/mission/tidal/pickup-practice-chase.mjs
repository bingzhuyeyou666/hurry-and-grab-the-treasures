// Presentation only, for the actual rigid pickup in an existing practice or optional formal route.
// Sample live game pose/clock; never author vehicle motion or task state.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const smooth=x=>x*x*(3-2*x);
const turn=(from,to,a)=>from+angle(to-from)*a;
const blend=(a,b,t)=>a+(b-a)*t;
const alpha=(dt,tau)=>1-Math.exp(-dt/tau);
const NEAR_RADIUS=.16;
// Select only the live measured vehicle that owns this camera. A parked
// formal chassis can remain through the authored B2 handoff but must never
// take over that shot. Default/ATV/boat/other practice actors are excluded.
export function measuredPickupChaseOwner(r,mode,view,rear,firstPerson){
 if(mode!=='land'||r.done||!r.pickupPose||rear||firstPerson||(view!=='run'&&view!=='paused'))return null;
 if(r.practiceMode==='physical-pickup')return r.physicalPickup??null;
 if(!r.practiceMode&&r.formalRapierPickup===true)return r.formalRigidTruck??null;
 return null;
}
export function createPickupPracticeChase(){
 let state=null,lastReduced=null;
 const pivot=new T.Vector3(),desired=new T.Vector3(),dir=new T.Vector3(),alternate=new T.Vector3(),forward=new T.Vector3();
 const shape=new R.Ball(NEAR_RADIUS),identity={x:0,y:0,z:0,w:1};
 const reset=()=>{state=null;lastReduced=null;};
 const sample=(pose,owner)=>{
  const time=pose.time;
  const forwardTravel=pose.speed>0?pose.planar:0;
  const speed=smooth(clamp((forwardTravel-2.5)/9.5,0,1));
  const velocityYaw=pose.planar>.35?Math.atan2(-pose.velocity.x,-pose.velocity.z):pose.yaw;
  // No view snap when a spinning/slipping body strikes an object. The
  // view remains bounded relative to real heading, not a reference road.
  const desiredYaw=pose.yaw+clamp(angle(velocityYaw-pose.yaw),-.20,.20)*speed*.28;
  const dt=state&&state.owner===owner&&time>=state.time?clamp(time-state.time,0,.25):null;
  if(dt===null)state={owner,time,yaw:desiredYaw,speed,extension:null};
  else {
   const work=state;
   work.yaw=turn(work.yaw,desiredYaw,alpha(dt,.085));
   work.yaw=pose.yaw+clamp(angle(work.yaw-pose.yaw),-.185,.185);
   work.speed=blend(work.speed,speed,alpha(dt,.22));work.time=time;
  }
  return {dt:dt??0,yaw:state.yaw,focus:state.speed,headingError:angle(state.yaw-pose.yaw)};
 };
 const safe=(r,from,to)=>{
  dir.subVectors(to,from);const length=dir.length();if(length<1e-6)return 0;
  dir.multiplyScalar(1/length);
  // One narrow, local sphere-cast against the same actual static terrain
  // and registered obstacles. Ignore the live vehicle, not any scenery.
  const hit=r.world.castShape(from,identity,dir,shape,0,length,true,undefined,undefined,undefined,undefined,
   c=>c.isEnabled()&&(c.handle===r.floor.handle||r.refs.has(c.handle)));
  return hit?clamp(hit.time_of_impact-.018,0,length):length;
 };
 function draw(r,player,camera,eye,aim,reduce=false,owner=r.physicalPickup){
  // A change of comfort preference resets only the presentation filter.
  // Reduced motion retains the exact original lens, aim and unobstructed
  // boom; only a true obstruction can shorten it.
  if(lastReduced!==reduce){state=null;lastReduced=reduce;}
  const q=r.pickupPose,frame=sample(q,owner),u=frame.focus;
  const yaw=reduce?q.yaw:frame.yaw,back=forward.set(Math.sin(yaw),0,Math.cos(yaw));
  pivot.copy(player);pivot.y+=.73;
  desired.copy(player).addScaledVector(back,reduce?4.16:blend(4.50,4.93,u));desired.y+=reduce?2.01:blend(2.075,2.20,u);
  let length=desired.distanceTo(pivot),allow=safe(r,pivot,desired);
  // Prefer a legitimate higher eye only when the desired rear ray is
  // actually obstructed close to the car. Verify that whole sightline.
  if(!reduce&&allow<1.25){
   alternate.copy(player).addScaledVector(back,2.8);alternate.y+=2.65;
   const fallback=safe(r,pivot,alternate);
   if(fallback>allow){desired.copy(alternate);allow=fallback;length=desired.distanceTo(pivot);}
  }
  // A hard real obstruction shortens immediately; release extends the
  // visible chase boom gradually. No render-time timer while paused.
  const clipped=allow<length-1e-5;
  if(clipped||state.extension!==null){
   state.extension=state.extension===null||allow<state.extension?allow:blend(state.extension,allow,alpha(frame.dt,.18));
   if(!clipped&&allow-state.extension<.003)state.extension=null;
  }
  if(reduce&&!clipped&&state.extension===null)eye.copy(desired);
  else eye.copy(pivot).lerp(desired,length>1e-6?Math.min(allow,state.extension??allow)/length:0);
  // Sight line follows the genuine smoothed nose in the regular camera,
  // the exact original nose in reduced motion. Never inject fake shake.
  const lead=reduce?6:blend(6.0,8.2,u);
  aim.copy(player).addScaledVector(back,-lead);
  aim.y+=reduce?.44:blend(.37,.45,u)+clamp(q.forward.y*lead*.30,-.18,.18);
  camera.fov=reduce?55:blend(56.6,62.0,u);
 }
 return {reset,sample,draw};
}
