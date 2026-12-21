import * as T from 'three';
import {ease,clamp,exitFoot,startFor} from './transfer.mjs';
const V=T.Vector3;
export const STOP_Y=2.817,STAGING_TAXI=6.65;
export const dockStart=441.67;
export const dockPlankY=(z,end)=>.48+.125*clamp((z-dockStart)/Math.max(.42,end-dockStart-.105));
export const local=(out,obj,x,y,z)=>out.set(x,y,z).applyQuaternion(obj.quaternion).add(obj.position)
export const atSeat=(s,offset)=>new V().fromArray(offset).multiplyScalar(s.scale).applyQuaternion(s.q).add(s.p);
function flat(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
const Y=new V(0,1,0);
function blocked(plane,position,margin=.15){
 const p=position.clone().sub(plane.position).applyQuaternion(plane.quaternion.clone().invert());
 const x=Math.abs(p.x),z=p.z;
 if(x<1.12+margin&&z>-5.29&&z<4.19)return true
 // Source silhouette: swept tapered wing; front side of the cockpit stays clear.
 return x<4.94+margin&&x>.68&&z>-.78+.47*(x-1.22)-margin&&z<2.98+.08*x+margin;
}
function safe(plane,pts){
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],n=Math.max(2,Math.ceil(flat(a,b)/.25));
  for(let j=0;j<=n;j++)if(blocked(plane,a.clone().lerp(b,j/n)))return false;
 }
 return true
}
export function boardingPath(plane,exit,boot){
 const q=(x,z)=>local(new V(),plane,x,0,z);
 const p=exit.clone();const b=boot.clone()
 const alternatives=[[p,b],[p,q(-3.5,-2.55),b],[p,q(-5.21,-2.62),q(-5.21,3.59),b],
  [p,q(-2.05,-4.25),q(-5.32,-3.25),q(-5.32,4.51),b]];
 const distance=pts=>pts.slice(1).reduce((a,b,i)=>a+flat(pts[i],b),0)
 const clean=alternatives.filter(pts=>safe(plane,pts)).sort((a,b)=>distance(a)-distance(b));
 const pts=clean[0]||alternatives.at(-1)
 const lens=[];for(let i=1;i<pts.length;i++)lens.push(flat(pts[i-1],pts[i]));
 const length=lens.reduce((a,b)=>a+b,0)
 return {pts,lens,length,clearance:!!clean.length,duration:clamp(length/2.75,.82,4.65)}
}
export function pathPosition(path,v){
 let t=clamp(v)*path.length;
 for(let i=0;i<path.lens.length;i++){
  const length=path.lens[i];
  if(t<=length||i+1===path.lens.length)return path.pts[i].clone().lerp(path.pts[i+1],length>.0001?clamp(t/length):1);
  t-=length;
 }
 return path.pts[0].clone()
}
export function actorWalk(actor,path,u,exitSeat,seat,ground){
 // Short overlap turns out of the cockpit and INTO the doorway; no one-frame yaw flip.
 const distance=path.length*clamp(u);
 const pos=pathPosition(path,u),before=pathPosition(path,u-.058),after=pathPosition(path,u+.058);
 const start=path.pts[0],end=path.pts.at(-1),dir=after.sub(before);dir.y=0;
 actor.position.copy(pos);
 actor.position.y=ground(pos.x,pos.z);
 actor.position.y=actor.position.y*(1-ease(1-distance/.94))+start.y*ease(1-distance/.94);
 actor.position.y=actor.position.y*(1-ease(1-(path.length-distance)/.94))+end.y*ease(1-(path.length-distance)/.94);
 const facing=new T.Quaternion().setFromAxisAngle(Y,Math.atan2(-dir.x,-dir.z));
 actor.quaternion.copy(facing).slerp(exitSeat.q,ease(1-distance/.83));
 actor.quaternion.slerp(seat.q,ease(1-(path.length-distance)/.74))
 actor.scale.setScalar(T.MathUtils.lerp(exitSeat.scale,seat.scale,ease(u)));
 actor.clip('ShortRunLoop',(distance/.84)%1,Math.min(ease(distance/.64),ease((path.length-distance)/.59)));
 actor.visible=true;return actor
}
export function stageGround(ground,nodes,road,ribbon,landedIsland,x,z){
 const datum=ground(x,z),n=nodes[landedIsland];
 const fz=landedIsland==='A'?310:n[1];
 const runway=Math.abs(x-n[0])<1.96&&Math.abs(z-fz)<27.51?2.815:-10;
 let lane=-10;
 for(let i=1;i<road.length;i++){
  const a=road[i-1],b=road[i],d=(b.x-a.x)**2+(b.z-a.z)**2;
  if(d===0)continue;
  const t=clamp(((x-a.x)*(b.x-a.x)+(z-a.z)*(b.z-a.z))/d)
  if(Math.hypot(x-a.x-(b.x-a.x)*t,z-a.z-(b.z-a.z)*t)<ribbon) {lane=3.011;break}
 }
 return Math.max(datum+.014,runway,lane)
}
export function cockpitCamera(frame,eye,target) {
 const {vehicle,seat,subject,exit,land,phase,walkFollow,follow}=frame;
 const front=new V(0,0,-1).applyQuaternion(vehicle.quaternion).setY(0).normalize()
 const left=new V(-1,0,0).applyQuaternion(vehicle.quaternion).setY(0).normalize()
 const lens=subject.clone().lerp(seat.p,exit?.20:phase?.active?.27:.12);
 lens.y+=exit?.28:land===2?.39:.42;
 if(exit){
  eye.copy(lens).addScaledVector(left,3.72).addScaledVector(front,3.43);
  eye.y=Math.max(5.2,lens.y+1.63);
  target.copy(lens);
 }else if(phase&&!phase.active){
  const dest=walkFollow;
  if(dest){
   const shoulder=new V(-1,0,.05).applyQuaternion(dest.quaternion).setY(0).normalize()
   eye.copy(lens).addScaledVector(shoulder,3.36).addScaledVector(front,-2.10);
   eye.y=lens.y+1.60;
   target.copy(lens).lerp(seat.p,.14);
  }
 }else{
  eye.copy(lens).addScaledVector(left,land===2?2.7:2.55).addScaledVector(front,land===2?-.70:-1.90);
  eye.y=Math.max(4.63,lens.y+(land===2?1.05:1.25));
  target.copy(lens);
 }
 if(phase?.settle){
  const targetDrive=vehicle.position.clone().addScaledVector(front,4.5).add(new V(0,-.2,0));
  eye.lerp(follow,phase.settle);target.lerp(targetDrive,phase.settle)
 }
 // The parked airplane remains in the scene for continuity. In the vehicle
 // close-up the camera physically clears the tail rather than clipping/fading
 // a model, and returns to the chase lens only after the handover.
 if(frame.plane&&phase){
  const planeBack=new V(0,0,1).applyQuaternion(frame.plane.quaternion).setY(0).normalize()
  const planeLeft=new V(-1,0,0).applyQuaternion(frame.plane.quaternion).setY(0).normalize()
  const rel=eye.clone().sub(frame.plane.position)
  const z=rel.dot(planeBack),x=rel.dot(planeLeft);
  const nearTail=ease((z+2)/5),lastApproach=phase.active?1:ease((phase.walk-.58)/.42);
  if(lastApproach>0){
   eye.addScaledVector(planeBack,Math.max(0,4.76-z)*lastApproach);
   eye.y=Math.max(eye.y,lens.y+(land===2?2.15:1.5)*lastApproach);
  }else if(z>-2.2&&z<3.47&&Math.abs(x)<5.14){
   const side=x>=0?1:-1;
   eye.addScaledVector(planeLeft,side*Math.max(0,5.11-Math.abs(x))*nearTail)
  }
 }

}
export const standFromAircraft=s=>atSeat(s,exitFoot);
export const standBefore=s=>atSeat(s,startFor.PickupMount);
