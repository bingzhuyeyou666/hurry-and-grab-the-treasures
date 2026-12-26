import * as T from 'three';
import {insideBay} from './shore-guide.mjs';
import {SHOAL} from '../outer-shoal-shape.mjs';
import {QUAY_BODY} from './harbor/quay-wall-r24.mjs';
import {BERTHS50,MAIN_HALF50,PILE_R50} from './harbor/berth-waterline-r50.mjs';

// Pure result-scene choreography. The playable pursuit, both stopped
// craft, real actor, inventory and settlement have no writer in this module.
// The old rescue model may approach only on a demonstrably open corridor.
const Y=.09, MARGIN=.42, DELAY=1, DURATION=7, FOV=55;
const v=()=>new T.Vector3(), finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&Number.isFinite(p?.z);
const saturate=x=>Math.max(0,Math.min(1,x));
const boxes=[QUAY_BODY,SHOAL,...BERTHS50.map(b=>({
 x0:b.x-MAIN_HALF50-PILE_R50,z0:b.start-.25,x1:b.x+MAIN_HALF50+PILE_R50,z1:b.end+.25
}))];
const overlap=(a,b)=>a.x0<=b.x1&&a.x1>=b.x0&&a.z0<=b.z1&&a.z1>=b.z0;
function bounds(root,extra=[]){
 if(!root)return null;
 root.updateWorldMatrix(true,true);
 const b=new T.Box3().setFromObject(root,true);
 for(const a of extra)if(a?.visible){a.updateWorldMatrix(true,true);b.union(new T.Box3().setFromObject(a,true));}
 return !b.isEmpty()&&finite(b.min)&&finite(b.max)?b:null;
}
function envelope(root,extra){
 const b=bounds(root,extra);if(!b)return null;
 const p=root.getWorldPosition(v());
 const rx=Math.max(Math.abs(b.min.x-p.x),Math.abs(b.max.x-p.x)),
  rz=Math.max(Math.abs(b.min.z-p.z),Math.abs(b.max.z-p.z));
 return {p,b,radius:Math.hypot(rx,rz)};
}
const pointSegment=(p,a,b)=>{
 const x=b.x-a.x,z=b.z-a.z,k=saturate(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z));
 return Math.hypot(p.x-a.x-k*x,p.z-a.z-k*z);
};
export function certifiedRescueWater(a,b,radius,surface,terrain){
 const r=radius+.12;
 // In this original outer bay, surface() is the exact 1u triangulated
 // visual-height lattice (the separately refined mountain is elsewhere).
 // Checking ALL corners of even the partially covered cells proves the
 // existing triangular ground lies below this larger corridor envelope.
 const rect={x0:Math.floor(Math.min(a.x,b.x)-r),x1:Math.ceil(Math.max(a.x,b.x)+r),
  z0:Math.floor(Math.min(a.z,b.z)-r),z1:Math.ceil(Math.max(a.z,b.z)+r)};
 if(!insideBay(rect.x0,rect.z0)||!insideBay(rect.x1,rect.z1)||boxes.some(o=>overlap(o,rect)))return null;
 let roof=-Infinity,corners=0;
 for(let x=rect.x0;x<=rect.x1;x++)for(let z=rect.z0;z<=rect.z1;z++){
  const face=surface(x,z),reference=terrain(x,z);
  if(!Number.isFinite(face)||!Number.isFinite(reference)||Math.max(face,reference)>=-.40)return null;
  roof=Math.max(roof,face,reference);corners++;
 }
 return {rect,roof,corners};
}
function boxCorners(b){
 return [b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].flatMap(y=>[b.min.z,b.max.z].map(z=>new T.Vector3(x,y,z))));
}
function lineAboveTerrain(eye,aim,surface){
 const length=eye.distanceTo(aim),n=Math.max(2,Math.ceil(length/.50)),p=v();
 for(let i=0;i<=n;i++){
  p.copy(eye).lerp(aim,i/n);const y=surface(p.x,p.z);
  if(!Number.isFinite(y)||y+.10>=p.y)return false;
 }
 return true;
}
export function lossRescueCamera(view,aspect,surface){
 if(!view||!Number.isFinite(aspect)||aspect<=0)return null;
 const {originalEye,originalTarget,boxes:group,endCenter}=view;
 const baseEye=new T.Vector3(...originalEye),baseTarget=new T.Vector3(...originalTarget);
 const direction=baseEye.clone().sub(baseTarget).normalize();
 const points=group.flatMap(list=>list.map(x=>new T.Vector3(...x)));
 const centers=group.map(list=>new T.Box3().setFromPoints(list.map(x=>new T.Vector3(...x))).getCenter(v()));
 const target=baseTarget.clone().lerp(new T.Vector3(...endCenter),.28);
 const cam=new T.PerspectiveCamera(FOV,aspect,.025,6200),eye=v(),start=baseEye.distanceTo(baseTarget);
 for(let distance=start;distance<=29;distance+=.70){
  eye.copy(target).addScaledVector(direction,distance);
  if(!centers.every(c=>lineAboveTerrain(eye,c,surface)))continue;
  cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld(true);
  const frame=points.map(p=>p.clone().project(cam));
  if(frame.every(p=>p.z>=-1&&p.z<=1&&Math.abs(p.x)<=.89&&Math.abs(p.y)<=.89))
   return {eye:eye.toArray(),target:target.toArray(),fov:FOV,aspect,distance,
    maxX:Math.max(...frame.map(p=>Math.abs(p.x))),maxY:Math.max(...frame.map(p=>Math.abs(p.y)))};
 }
 return null;
}
export function planLossRescue({player,rival,rescue,pilot,opponent,riders=[],cargo,surface,terrain,aspect}){
 if(!finite(pilot)||!finite(opponent)||!rescue||typeof surface!=='function'||typeof terrain!=='function')return null;
 const p=envelope(player,[riders[0]]),e=envelope(rival,[riders[1],cargo]);
 // Measure this actual rescue model at its existing scale, without changing
 // its real hull geometry or mistaking a ski's much smaller proxy for it.
 const before=rescue.position.clone(),rot=rescue.quaternion.clone();
 rescue.position.set(0,Y,0);rescue.rotation.set(0,0,0);
 const r=envelope(rescue,[]),local=r?.b.clone().translate(new T.Vector3(0,-Y,0));
 rescue.position.copy(before);rescue.quaternion.copy(rot);rescue.updateWorldMatrix(true,true);
 if(!p||!e||!r||!local||![p.radius,e.radius,r.radius].every(a=>Number.isFinite(a)&&a>0))return null;
 const oldEye=pilot.clone().add(new T.Vector3(-7,4.1,-7)),oldTarget=opponent.clone().lerp(pilot,.29).add(new T.Vector3(0,.62,0));
 const origin=Math.atan2(2,4),order=[0,...Array.from({length:7},(_,i)=>[i+1,-i-1]).flat(),8];
 const viewBase={originalEye:oldEye.toArray(),originalTarget:oldTarget.toArray(),boxes:[boxCorners(p.b).map(x=>x.toArray()),boxCorners(e.b).map(x=>x.toArray())]};
 const corners=boxCorners(local);let best=null;
 for(const k of order){
  const a=origin+k*Math.PI/8,n=new T.Vector3(Math.cos(a),0,Math.sin(a));
  const yaw=Math.atan2(n.x,n.z),rotator=new T.Matrix4().makeRotationY(yaw);
  const stop=e.p.clone().addScaledVector(n,r.radius+e.radius+MARGIN);stop.y=Y;
  const visible= corners.map(c=>c.clone().applyMatrix4(rotator).add(stop));
  const center=new T.Box3().setFromPoints(visible).getCenter(v());
  const view={...viewBase,endCenter:center.toArray(),boxes:[...viewBase.boxes,visible.map(x=>x.toArray())]};
  const camera=lossRescueCamera(view,aspect,surface);
  if(!camera)continue;
  for(const travel of [24,18,12]){
   const start=stop.clone().addScaledVector(n,travel);
   const gaps=[pointSegment(p.p,start,stop)-r.radius-p.radius,pointSegment(e.p,start,stop)-r.radius-e.radius];
   if(gaps.some(g=>g<MARGIN-1e-8))continue;
   const water=certifiedRescueWater(start,stop,r.radius,surface,terrain);
   if(!water)continue;
   const plan={start:start.toArray(),stop:stop.toArray(),yaw,travel,radii:[p.radius,e.radius,r.radius],minGap:Math.min(...gaps),water,view,camera};
   // Keep the result shot as close to the old player's view as the safe
   // nearby rescue permits; no visible craft is put outside its frame.
   if(!best||camera.distance<best.camera.distance-.001)best=plan;
   break;
  }
 }
 return best;
}
export function lossRescuePose(plan,elapsed){
 if(!plan||!Number.isFinite(elapsed))return null;
 const u=saturate((elapsed-DELAY)/DURATION),t=u*u*(3-2*u);
 return {position:plan.start.map((x,i)=>x+(plan.stop[i]-x)*t),yaw:plan.yaw,
  phase:u>=1?'stopped':elapsed<DELAY?'waiting':'approach',speed:6*u*(1-u)*plan.travel/DURATION};
}
