import {HW,HL} from './free-dock-drive.mjs';
// Original Fjordline S tire pivots at .394 scale. Conservative inner tire
// section, not the larger whole body rectangle or a proximity extension.
// The actual repair-kit GLB has a .99-scaled central .19 disk occupied by
// its real case body, including a common vertical band at every bob angle.
// This secondary contact is only for the single original repair case.
export const REPAIR_CASE_CONTACT=Object.freeze({radius:.19,tireHalfWidth:.080,tireHalfLength:.180,tireHalfBand:.10,caseLow:3.331,caseHigh:3.488,scale:.394,pivotX:1.013,pivotY:.584,frontZ:-1.72,rearZ:1.76});
const q=REPAIR_CASE_CONTACT,clamp=x=>Math.max(0,Math.min(1,x)),delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),mix=(a,b,t)=>a+(b-a)*t;
function distanceToRect(x,z,h,w,l){const c=Math.cos(h),s=Math.sin(h),a=x*c-z*s,b=x*s+z*c;return Math.hypot(Math.max(Math.abs(a)-w,0),Math.max(Math.abs(b)-l,0));}
function tireTouch(p,item){
 if(Math.abs(p.y-3)>.075||Math.abs(p.roll??0)>.075)return false; // real road at this placed case, no overhead/unsupported pickup
 const h=p.h,roll=p.roll??0,wheel=p.wheel??0,cr=Math.cos(roll),sr=Math.sin(roll),c=Math.cos(h),s=Math.sin(h);
 for(const side of [-1,1])for(const front of [true,false]){
  const x=side*q.pivotX*q.scale,y=q.pivotY*q.scale,z=(front?q.frontZ:q.rearZ)*q.scale;
  // Match original landActor YXZ root roll and real front-wheel steering.
  const xr=x*cr-y*sr,yr=x*sr+y*cr,wy=p.y+.032+yr;
  if(wy+q.tireHalfBand<q.caseLow||wy-q.tireHalfBand>q.caseHigh)continue;
  const wx=p.x-xr*c-z*s,wz=p.z+xr*s-z*c;
  if(distanceToRect(item.x-wx,item.z-wz,h+(front?wheel:0),q.tireHalfWidth,q.tireHalfLength)<=q.radius)return true;
 }
 return false;
}
export function pickupRepairWheelContact(a,b,item){
 if(item?.type!=='repair'||![a.x,a.z,a.y,a.h,b.x,b.z,b.y,b.h,item.x,item.z].every(Number.isFinite))return false;
 const d=Math.hypot(b.x-a.x,b.z-a.z),turn=delta(a.h,b.h);
 if(Math.min(Math.hypot(a.x-item.x,a.z-item.z),Math.hypot(b.x-item.x,b.z-item.z))>1.55)return false;
 // Never sweep across a reset or abrupt orientation jump. Actual pose only.
 if(d>.4||Math.abs(turn)>.35)return tireTouch(b,item);
 const n=Math.max(1,Math.ceil(d/.018),Math.ceil(Math.abs(turn)/.018),Math.ceil(Math.abs((b.wheel??0)-(a.wheel??0))/.035));
 for(let i=0;i<=n;i++){const t=clamp(i/n),p={x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t),h:a.h+turn*t,roll:mix(a.roll??0,b.roll??0,t),wheel:mix(a.wheel??0,b.wheel??0,t)};if(tireTouch(p,item))return true;}
 return false;
}
// A notification latch only: stay latched between front and rear wheels
// until the actual registered vehicle envelope has fully cleared the case.
// This does not qualify any additional collectible.
export function repairContactStillNear(p,item){return item?.type==='repair'&&Math.abs(p.y-3)<.42&&distanceToRect(item.x-p.x,item.z-p.z,p.h,HW,HL)<q.radius+.075;}
