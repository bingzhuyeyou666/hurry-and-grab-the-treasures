/* Fictional in-game chase: body orientation is independent of every route.
 * World units and response curves are chosen for this game, not aviation. */
import {keyboardFlightAxes,keyboardBank} from './keyboard-led-flight.mjs';
import {gameNoseMotion,commitGameNoseTravel,displayedGameNoseSpeed} from './game-nose-motion.mjs';
export const AIR_AREA=Object.freeze({x0:-332,x1:1068,z0:-28,z1:772,bottom:13,ceiling:181,clearance:5.5});
export const AIR_INPUT=Object.freeze({idle:8.1,brake:4.5,throttle:12.8,climb:8,rate:2.65});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const easeTo=(from,to,step)=>from+clamp(to-from,-step,step);
export const signedAngle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const finiteOr=(n,alt)=>(Number.isFinite(n)?n:alt);
export const HYPOT=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const gameAirSpace=(ground)=>{
 const low=(x,z)=>Math.max(AIR_AREA.bottom,finiteOr(ground(x,z),-3)+AIR_AREA.clearance);
 const inFlat=(x,z)=>x>=AIR_AREA.x0&&x<=AIR_AREA.x1&&z>=AIR_AREA.z0&&z<=AIR_AREA.z1;
 return {low,inFlat,legal:(x,y,z)=>inFlat(x,z)&&y>=low(x,z)-1e-8&&y<=AIR_AREA.ceiling};
};
function sweep(space,s,dx,dy,dz){
 // Short world samples protect ridge/edge crossing, with no snapping to
 // a course, hidden lane, waypoint, or re-orienting the player's nose.
 const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))/.085)||1;
 let progress=0,limit=null;
 for(let i=1;i<=n;i++){
  const t=i/n,x=s.x+dx*t,y=s.y+dy*t,z=s.z+dz*t;
  if(!space.legal(x,y,z)){limit=!space.inFlat(x,z)?'edge':y>AIR_AREA.ceiling?'ceiling':'ground';break;}
  progress=t;
 }
 if(progress===1)return {progress,limit};
 let lo=progress,hi=progress+1/n;
 for(let k=0;k<9;k++){
  const f=(lo+hi)*.5;
  if(space.legal(s.x+dx*f,s.y+dy*f,s.z+dz*f))lo=f;else hi=f;
 }
 return {progress:lo,limit};
}
// Only the player's already requested movement and attitude can be accepted.
// Preserve the original centre margin and recoverable ground-boundary semantics.
// The original model nose points local -Z while heading zero points world +Z.
const shellPose=p=>({x:p.x,y:p.y,z:p.z,yaw:p.h+Math.PI,pitch:p.pitch,bank:p.bank});
const blendPose=(a,b,t)=>t>=1?{x:b.x,y:b.y,z:b.z,h:b.h,pitch:b.pitch,bank:b.bank}:t<=0?{x:a.x,y:a.y,z:a.z,h:a.h,pitch:a.pitch,bank:a.bank}:({
 x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,h:signedAngle(a.h+signedAngle(b.h,a.h)*t,0),pitch:a.pitch+(b.pitch-a.pitch)*t,bank:a.bank+(b.bank-a.bank)*t
});
function protectVisibleShell(space,old,requested){
 const hit=(a,b)=>space.shell.first(shellPose(a),shellPose(b),{swept:true,substeps:8});
 const first=hit(old,requested);if(!first)return null;
 const center=(a,b)=>sweep(space,a,b.x-a.x,b.y-a.y,b.z-a.z).progress;
 // Tiny safe-side numerical separation, not a larger collision margin.
 const safeFraction=w=>Math.max(0,w.safeFraction-1e-5);
 let pose=blendPose(old,requested,safeFraction(first));pose=blendPose(old,pose,center(old,pose));
 const apply=b=>{
  const a=pose,moved=Math.abs(b.x-a.x)+Math.abs(b.y-a.y)+Math.abs(b.z-a.z)+Math.abs(signedAngle(b.h,a.h))+Math.abs(b.bank-a.bank)+Math.abs(b.pitch-a.pitch);
  if(moved<1e-10)return;
  const target=blendPose(a,b,center(a,b));const w=hit(a,target);
  pose=blendPose(a,target,w?safeFraction(w):1);
 };
 // A blocked combined move cannot swallow a separately requested climb
 // or turn; each component is bounded by original input and swept again.
 apply({...pose,y:requested.y});
 apply({...pose,h:requested.h,pitch:requested.pitch,bank:requested.bank});
 apply({...pose,x:requested.x,z:requested.z});
 return pose;
}
export function createWorldAirControl(start,space,boost=null){
 const p={x:start.x,y:start.y,z:start.z,h:signedAngle(start.h,0),speed:Math.max(0,start.speed||0),
  pitch:0,bank:0,yawRate:0,verticalSpeed:0,track:0,boundary:null,ticks:0};
 if(!space.legal(p.x,p.y,p.z))throw new Error('air start outside authored game volume');
 function step(input,dt){
  if(!(dt>0&&dt<=1/30))throw new RangeError('fixed flight delta required');
  ++p.ticks;
  const demand=input.brake?AIR_INPUT.brake:input.gas?AIR_INPUT.throttle:AIR_INPUT.idle;
  const kb=input.airControlMode==='keyboard';
  const oldSpeed=p.speed;
  const normal=easeTo(boost?.normalSpeed(oldSpeed)??oldSpeed,demand,AIR_INPUT.rate*dt);
  // A physical press in the intentionally unboosted chase belongs to
  // that press, even when the third circuit later grants return boost.
  // Observe its held/released state with permission false; never apply a
  // bonus during that leg or promote a retained key into a new activation.
  const permitted=input.allowAirBoost===true;
  const request={allowed:permitted&&p.y>16,brake:!!input.brake,normalSpeed:normal,ground:false,held:kb&&input.airBoostHeld===true};
  const extra=permitted?boost?.step(dt,request)??0:0;
  if(kb&&!permitted)boost?.step(dt,request);
  p.speed=normal+extra;
  // Read the optional relative pointer channel once at the fixed simulation step.
  // This map's world heading uses the opposite yaw sign to the four scenario maps.
  const modern=kb?keyboardFlightAxes({...input,climb:input.up,descend:input.down},true,dt):null;
  const pointer=kb?null:input.readFlightPointer?.(dt);
  const steering=kb?-modern.turn:input.left||input.right?Number(!!input.left)-Number(!!input.right):clamp(finiteOr(pointer?.mouseSteer,0),-1,1);
  const lift=kb?modern.lift:input.up||input.down?Number(!!input.up)-Number(!!input.down):clamp(finiteOr(pointer?.mouseLift,0),-1,1);
  const v=(oldSpeed+p.speed)*.5;
  const authority=clamp(v/5.5,0,1);
  const yawLimit=authority*(.86-.15*clamp(v/AIR_INPUT.throttle,0,1))*(kb?1.36*modern.turnScale:1);
  p.yawRate=easeTo(p.yawRate,steering*yawLimit,(steering?(kb?3.61*modern.turnScale:2.6):(kb?3.92*modern.turnScale:3.48))*dt);
  const oldH=p.h,h=signedAngle(oldH+p.yawRate*dt,0);
  const nose=kb?gameNoseMotion(p,modern,dt,v,AIR_INPUT.climb*authority,AIR_INPUT.climb*authority):null;
  const travel=(nose?.horizontal??v)*dt,start={x:p.x,y:p.y,z:p.z,h:oldH,pitch:p.pitch,bank:p.bank},mid=oldH+.5*signedAngle(h,oldH);
  p.verticalSpeed=nose?.vertical??easeTo(p.verticalSpeed,lift*AIR_INPUT.climb*authority,(lift?15:19)*dt);
  const dx=Math.sin(mid)*travel,dz=Math.cos(mid)*travel;
  const dy=clamp(p.verticalSpeed*dt,(space.bottom??AIR_AREA.bottom)-p.y,AIR_AREA.ceiling-p.y);
  let allowed=sweep(space,p,dx,dy,dz);
  if(allowed.limit){
   // Actual ground/edge can refuse horizontal travel; legal climb and
   // pointing back remain possible without a hidden course correction.
   const vertical=sweep(space,p,0,dy,0);
   if(vertical.progress>allowed.progress&&Math.abs(dy)>1e-8){
    p.y+=dy*vertical.progress;
    allowed=sweep(space,p,dx,0,dz);
    p.x+=dx*allowed.progress;p.z+=dz*allowed.progress;
   }else{p.x+=dx*allowed.progress;p.y+=dy*allowed.progress;p.z+=dz*allowed.progress;}
  }else {p.x+=dx;p.y+=dy;p.z+=dz;}
  p.h=h;
  p.boundary=allowed.limit||(((nose?.vertical??lift)>0&&Math.abs(p.y-AIR_AREA.ceiling)<.01)?'ceiling':
   ((nose?.vertical??lift)<0&&Math.abs(p.y-space.low(p.x,p.z))<.016)?'ground':null);
  const wantedY=p.y-start.y,wantedDistance=HYPOT(start,p);
  const pitch=clamp(Math.atan2(wantedY,Math.max(.001,wantedDistance)),-.24,.24);
  p.pitch=nose?.pitch??easeTo(p.pitch,pitch,dt*1.81);
  p.bank=easeTo(p.bank,kb?keyboardBank(-.34*steering*authority,modern.roll):-.34*steering*authority,dt*(kb?2.36:steering?1.6:2.5));
  if(space.shell){
   const pose=protectVisibleShell(space,start,p);
   if(pose){Object.assign(p,pose);p.boundary='ground';}
  }
  const py=p.y-start.y,distance=HYPOT(start,p);
  if(Math.abs(py-dy)>1e-7&&p.boundary)p.verticalSpeed=0;
  p.track+=distance;
  commitGameNoseTravel(p,nose,start,dt);
  return {...p,verticalActual:py/dt,horizontalActual:distance/dt,...(nose?{displayedNoseSpeed:displayedGameNoseSpeed(p,v)}:{})};
 }
 return {step,read:()=>({...p})};
}
