// Visual-only history in world coordinates. The game owns the boot/physics
// clock; renderer/LOD/camera/pause never drive emissions. +Z is rear of hull.
export const WAKE46=Object.freeze({period:7,life:156,cap:24,minSpeed:1.52,stern:.83});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angle=(x)=>Math.atan2(Math.sin(x),Math.cos(x));
// The mission countdown freezes at an accepted physical contact, but its
// real coast solver keeps stepping. Only the visual water history uses this
// combined monotonic clock; neither contact nor the mission clock is changed.
export function ridgeWakeTick(r){
 const t=r.ticks,c=r.physicalRecovery;
 return Number.isInteger(t)&&c?.contact&&Number.isInteger(c.ticks)?t+c.ticks:t;
}
export class RidgeWakeHistory{
 constructor(){
  this.samples=Array.from({length:WAKE46.cap},()=>({tick:-1,x:0,z:0,yaw:0,speed:0,seed:0}));
  this.reset();
 }
 reset(){
  for(const s of this.samples)s.tick=-1;
  this.cursor=0;this.emitted=0;this.next=0;this.prev=null;this.tick=-1;
  this.fx=this.fz=0;this.engaged=false;
 }
 observe(r){
  const p=r.location,t=ridgeWakeTick(r),coasting=!!r.physicalRecovery?.contact;
  if(r.stage!=='sea'||!Number.isInteger(t)||!p){
   if(this.prev!==null)this.reset();return;
  }
  if(t===this.tick){if(coasting)this.engaged=false;return;}
  let dx=p.x-(this.prev?.x??p.x),dz=p.z-(this.prev?.z??p.z);
  // At an explicit retry, discontinuity or seek start clean. In normal play
  // this receives every settled fixed screen-independent physics step.
  if(t<this.tick||this.prev&&(t-this.tick>8||Math.hypot(dx,dz)>2.05)){
   this.reset();dx=dz=0;
  }
  const previous=this.prev;
  if(previous===null){this.prev={x:p.x,z:p.z};this.next=t;}else{
   previous.x=p.x;previous.z=p.z;
  }
  this.fx+=(dx-this.fx)*.22;this.fz+=(dz-this.fz)*.22;this.tick=t;
  if(!previous||coasting||r.hit||r.v<WAKE46.minSpeed||Math.hypot(dx,dz)<.008){
   // Braking, being held by a collider or a boat adrift without thrust must
   // not leave a new powered jet. Existing samples still age out in water.
   this.engaged=false;this.next=t+1;return;
  }
  this.engaged=true;
  if(t<this.next)return;
  const yaw=p.yaw;
  const motion=Math.atan2(-this.fx,-this.fz);
  const s=this.samples[this.cursor];
  s.tick=t;s.speed=r.v;
  s.x=p.x+Math.sin(yaw)*WAKE46.stern;s.z=p.z+Math.cos(yaw)*WAKE46.stern;
  s.yaw=yaw+clamp(angle(motion-yaw),-.56,.56)*.84;
  s.seed=((t*73)%251)/251;
  this.cursor=(this.cursor+1)%this.samples.length;this.next=t+WAKE46.period;this.emitted++;
 }
 at(t,i){
  const s=this.samples[(this.cursor+i)%this.samples.length];
  const age=t-s.tick;
  return s.tick>=0&&age>=0&&age<WAKE46.life?s:null;
 }
}
