// Actual game NPC junctions from the original surveyed roads. Templates were
// checked on the real wheel pads at the unchanged 3.26u/s pace cap; H needs
// the independently verified east physical apron. Curves are guidance only.
// The real actor advances exclusively through the existing pickup rear-axle
// game motion and checked support, never through time/visual interpolation.
import {roads} from '../routes.js';
import {leftToDock} from './course.mjs';
import {WHEELBASE,REAR} from './free-dock-drive.mjs';
import {pickupArcPose} from './world-pickup.mjs';
import {RIVAL_PACE} from './pursuit-presence.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const rate=4.25;
export const RIVAL_JOIN_SPECS=Object.freeze([
 ['AS',false,'HS',true,10,7,3.275454410622514,8.516181467618537],
 ['BS',false,'HS',true,6,6,4.018600482036763,7.463115180925416],
 ['CS',false,'HS',true,5,5,3.6855078988155205,2.8665061435231824],
 ['HS',true,'HF',false,8,9,4.476552973201824,4.476552973201824],
 ['HF',false,'FP',false,10,3,4.2901080431266685,7.967343508663815],
 ['FP',false,'PD',false,10,4,4.644655514179112,9.952833244669527]
].map(([from,reverse,next,nextReverse,di,exit,k0,k1])=>Object.freeze({
 from,reverse,next,nextReverse,di,entry:roads[from].len-di,exit,k0,k1
})));
export const possibleRivalJoin=(road,reverse)=>RIVAL_JOIN_SPECS.find(s=>s.from===road&&s.reverse===reverse);
export const rivalJoinSpec=(road,reverse,next,nextReverse)=>RIVAL_JOIN_SPECS.find(s=>s.from===road&&s.reverse===reverse&&s.next===next&&s.nextReverse===nextReverse);
export function rivalLanePose(id,rev,cursor,lat=.5){
 const {curve,len}=roads[id],u=clamp(cursor/len,0,1),d=rev?1-u:u;
 const p=curve.getPointAt(d),t=curve.getTangentAt(d).multiplyScalar(rev?-1:1);
 return {x:p.x-t.z*lat,z:p.z+t.x*lat,h:Math.atan2(t.x,t.z)};
}
const rear=p=>({rx:p.x-REAR*Math.sin(p.h),rz:p.z-REAR*Math.cos(p.h)});
export const rivalWheelLimit=speed=>{
 const v=Math.abs(speed);
 return Math.min(.61-.20*clamp(v/2.56,0,1),Math.atan(2.05*WHEELBASE/Math.max(.02,v*v)));
};
function curve(a,b,spec){
 const p0=rear(a),p3=rear(b);
 const p1={rx:p0.rx+Math.sin(a.h)*spec.k0,rz:p0.rz+Math.cos(a.h)*spec.k0},
  p2={rx:p3.rx-Math.sin(b.h)*spec.k1,rz:p3.rz-Math.cos(b.h)*spec.k1};
 return t=>{
  const u=1-t,uu=u*u,tt=t*t;
  const q=k=>({v:uu*u*p0[k]+3*uu*t*p1[k]+3*u*tt*p2[k]+tt*t*p3[k],
   d:3*uu*(p1[k]-p0[k])+6*u*t*(p2[k]-p1[k])+3*tt*(p3[k]-p2[k]),
   dd:6*u*(p2[k]-2*p1[k]+p0[k])+6*t*(p3[k]-2*p2[k]+p1[k])});
  const X=q('rx'),Z=q('rz'),d=Math.hypot(X.d,Z.d);
  if(d<1e-9)return null;
  const h=Math.atan2(X.d,Z.d);
  return {x:X.v+REAR*X.d/d,z:Z.v+REAR*Z.d/d,h,rx:X.v,rz:Z.v,curvature:(Z.d*X.dd-X.d*Z.dd)/(d*d*d)};
 };
}
function roadReference(spec,cursor,lateral=.5){
 const p=rivalLanePose(spec.next,spec.nextReverse,cursor,lateral),
  lo=rivalLanePose(spec.next,spec.nextReverse,cursor-.035,lateral),
  hi=rivalLanePose(spec.next,spec.nextReverse,cursor+.035,lateral),
  a=rear(lo),b=rear(hi);
 const ds=Math.hypot(b.rx-a.rx,b.rz-a.rz);
 return {...p,...rear(p),curvature:ds>1e-6?angle(hi.h,lo.h)/ds:0};
}
export function startRivalJoin(spec,a,check){
 // AS physically narrows before S: laneLimits clamps its actual lane to
 // 0.386u here. Fit from the live pose, not an idealized 0.5u lane.
 // The real curvature and support gates below validate the whole join.
 const origin={x:a.p.x,z:a.p.z,h:a.heading},dest=rivalLanePose(spec.next,spec.nextReverse,spec.exit,.5);
 const at=curve(origin,dest,spec),first=at(0);if(!first)return null;
 const allowed=Math.tan(rivalWheelLimit(RIVAL_PACE.land.burst))/WHEELBASE;
 const table=[{s:0,t:0,q:first}];let maxK=0;
 // The actual same-surface query verifies bounded guidance samples.
 // Denser, per-step physical checks still run on the actual moving actor.
 for(let i=0;i<=1200;i++){
  const t=i/1200,q=at(t);if(!q||Math.abs(q.curvature)>allowed+1e-6)return null;
  maxK=Math.max(maxK,Math.abs(q.curvature));
  if(i%10===0){const supported=check(q,a.p.y-.052);
   if(supported?.id||supported?.sites?.includes('terrain'))return null;}
  if(i){const last=table.at(-1);table.push({s:last.s+Math.hypot(q.rx-last.q.rx,q.rz-last.q.rz),t,q});}
 }
 const length=table.at(-1).s;
 const wheel=Number.isFinite(a.rivalWheel)?a.rivalWheel:Math.atan(WHEELBASE*first.curvature);
 return {spec,at,table,length,progress:0,wheel,oldLateral:a.lateral,maxK};
}
function reference(j,s){
 if(s>j.length)return roadReference(j.spec,j.spec.exit+s-j.length);
 const d=clamp(s,0,j.length),a=j.table;
 let lo=0,hi=a.length-1;
 while(hi-lo>1){const i=(lo+hi)>>1;if(a[i].s<=d)lo=i;else hi=i;}
 const p=a[lo],q=a[hi],u=(d-p.s)/(q.s-p.s||1);
 return j.at(p.t+(q.t-p.t)*u);
}
export function rivalJoinRemaining(j){
 const {next,nextReverse,exit}=j.spec,station=nextReverse?roads[next].len-exit:exit;
 return Math.max(0,j.length-j.progress)+Math.max(0,leftToDock(next,station)-Math.max(0,j.progress-j.length));
}
function projectExit(j,p){
 const spec=j.spec,from=Math.max(0,spec.exit+(j.progress-j.length)-.85),to=Math.min(roads[spec.next].len,from+1.7);
 let lo=from,hi=to;
 const f=d=>{const q=rivalLanePose(spec.next,spec.nextReverse,d,0);return (q.x-p.x)**2+(q.z-p.z)**2;};
 for(let i=0;i<25;i++){const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(f(a)<f(b))hi=b;else lo=a;}
 const cursor=(lo+hi)*.5,centre=rivalLanePose(spec.next,spec.nextReverse,cursor,0);
 const lat=-(p.x-centre.x)*Math.cos(centre.h)+(p.z-centre.z)*Math.sin(centre.h);
 const q=rivalLanePose(spec.next,spec.nextReverse,cursor,lat);
 return {road:spec.next,reverse:spec.nextReverse,cursor,lateral:lat,residual:Math.hypot(q.x-p.x,q.z-p.z),headingGap:Math.abs(angle(q.h,p.h))};
}
export function advanceRivalJoin(j,a,d,dt,check){
 if(!(d>0&&dt>0))return {join:j,p:null,done:null,blocked:null};
 const p={x:a.p.x,z:a.p.z,y:a.p.y,h:a.heading};
 const current=reference(j,j.progress),mid=reference(j,j.progress+d*.5),r=rear(p);
 const cross=(r.rx-current.rx)*Math.cos(current.h)-(r.rz-current.rz)*Math.sin(current.h),heading=angle(current.h,p.h);
 const limit=rivalWheelLimit(a.speed),want=clamp(Math.atan(WHEELBASE*(mid.curvature+2.35*heading-1.18*cross)),-limit,limit);
 const wheel=j.wheel+clamp(want-j.wheel,-rate*dt,rate*dt);
 let actual=0,blocked=null,pose=p;
 const n=Math.max(1,Math.ceil(d/.032));
 for(let i=0;i<n;i++){
  const travel=d/n;
  const q=pickupArcPose(pose,travel,wheel),g=check(q,pose.y-.052);
  if(g?.id||g?.sites?.includes('terrain')){blocked=g?.id||'unsupported-rival-turn';break;}
  pose={...q,y:g.y+.052};actual+=travel;
 }
 const next={...j,progress:j.progress+actual,wheel},out={join:next,p:pose,done:null,blocked};
 // Do not snap to the outbound road. Continue physically following its
 // short tangent until the actual pose can be mapped to road metadata.
 if(!blocked&&next.progress>=next.length+.50){
  const m=projectExit(next,pose);
  if(m.residual<.00012&&m.headingGap<.012&&Math.abs(m.lateral-.5)<.07)out.done=m;
 }
 return out;
}
