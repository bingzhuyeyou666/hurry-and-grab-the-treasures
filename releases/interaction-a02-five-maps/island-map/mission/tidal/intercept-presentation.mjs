// Cosmetic motion for the two existing fantasy floating props only.
// Read simulation state, never write it. No extra impact or steering rule.
import {DT,point,target} from './routes.mjs';
import {DEPLOY,interceptState} from './intercept.mjs';

export const MOTION=Object.freeze({release:.46,finish:.81,wetBy:.63,seaY:.036});
const cap=x=>Math.min(1,Math.max(0,x));
const ease=t=>{const u=cap(t);return u*u*(3-2*u)};
const mix=(a,b,u)=>a+(b-a)*u;
export function deployedRival(t,side=0,u=0,quiet=false){
 const f=target(t);
 // This is the rendered boat only; authoritative target() stays unchanged.
 const turn=quiet?0:Math.sin(Math.PI*cap(u/MOTION.finish))**2;
 return {x:f.x+side*.25*turn,s:f.s,y:.04,yaw:side*.37*turn,lean:side*.15*turn};
}
export function seatPoint(out,pose,point){
 // Full visual jet transform: original .64 scale, seat plus slight rendered lift;
 // the measured clip anchors use that seat's local coordinates, +Y up, -Z ahead.
 const x=point[0]*.64,y=(point[1]+.775)*.64+.013,z=(point[2]+.413)*.64;
 const c=Math.cos(pose.lean),s=Math.sin(pose.lean),k=Math.cos(pose.yaw),j=Math.sin(pose.yaw);
 const a=c*x-s*y,b=s*x+c*y;
 return out.set(pose.x+k*a+j*z,pose.y+b,-pose.s-j*a+k*z);
}
export function interceptRead(r,quiet=false){
 const h=interceptState(r);
 if(!h||r.stage!=='sea'&&!r.done||!['warning','live'].includes(h.phase))return null;
 const warning=h.phase==='warning',u=warning?cap(h.focus):1;
 // Rapier ticks and its existing total warning interval are authoritative even
 // if the render loop skips the release frame or game focus is paused.
 const relT=warning?r.t-(u-MOTION.release)*DEPLOY.warnTicks*DT:null;
 const phase=!warning?'station':quiet?'outline':u<MOTION.release?'carried':'floating';
 return {warning,h,u,phase,releaseTime:relT,pose:deployedRival(r.t,h.side,u,quiet),
  handoff:deployedRival(relT??r.t,h.side,MOTION.release,quiet),station:{x:h.x,y:MOTION.seaY,z:-h.s,yaw:point('ocean',h.s).yaw}};
}
export function propMotion(out,r,from,held=null,previewScale=1){
 const {station:s,u,phase}=r;
 if(phase==='outline')return null;
 if(phase==='station')return {xyz:out.set(s.x,s.y,s.z),settled:true,wet:false,heading:s.yaw,scale:1};
 if(phase==='carried')return {xyz:out.copy(held||from),settled:false,wet:false,heading:r.pose.yaw,scale:previewScale};
 const slide=ease((u-MOTION.release)/(1-MOTION.release));
 const damp=ease((u-MOTION.release)/(MOTION.wetBy-MOTION.release));
 return {xyz:out.set(mix(from.x,s.x,slide),mix(from.y,s.y,damp),mix(from.z,s.z,slide)),settled:false,
  wet:u>=MOTION.wetBy,heading:mix(r.handoff.yaw,s.yaw,slide),scale:mix(previewScale,1,ease((u-MOTION.release)/.42))};
}
