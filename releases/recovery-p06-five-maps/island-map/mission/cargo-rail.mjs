import {RECOVERY_TIME} from './cargo-recovery-motion.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const cubic=(a,b,c,d,t)=>{const s=1-t;return s*s*s*a+3*s*s*t*b+3*s*t*t*c+t*t*t*d};
export const RAIL=Object.freeze({deploy:.30,seat:1.13,until:RECOVERY_TIME,half:.117,top:.017,thick:.037});
function clearance(pt,guards,shape){
 const [x,y,z]=pt,[radius,below,above]=shape;let m=Infinity;
 for(const g of guards){
  const u=x*g.ux+z*g.uz,v=x*g.vx+z*g.vz;
  for(const s of g.slabs){
   const dx=Math.max(s[2]-u,0,u-s[3]),dz=Math.max(s[4]-v,0,v-s[5]);
   const dy=Math.max(s[0]-(y+above),0,y-below-s[1]);
   const flat=Math.hypot(dx,dz)-radius;
   m=Math.min(m,dy>0?Math.max(dy,flat):flat);
  }
 }
 return m;
}
function center(a,b,from,to,t){
 const x=cubic(from[0],a[0],b[0],to[0],t),z=cubic(from[2],a[1],b[1],to[2],t);
 const s=1-t,dx=3*s*s*(a[0]-from[0])+6*s*t*(b[0]-a[0])+3*t*t*(to[0]-b[0]);
 const dz=3*s*s*(a[1]-from[2])+6*s*t*(b[1]-a[1])+3*t*t*(to[2]-b[1]);
 const q=Math.max(1e-7,Math.hypot(dx,dz));
 return {point:[x,mix(from[1],to[1],t),z],normal:[-dz/q,dx/q],angle:Math.atan2(dx,dz)};
}
export function supportedCargoRoute(from,to,backFrom,backTo,guard,shape,hull=null){
 if(![from,to,backFrom,backTo,shape].every(a=>a.every(Number.isFinite))||guard.length!==2)return null;
 const span=Math.hypot(to[0]-from[0],to[2]-from[2]);
 if(span<.64||span>1.82||Math.abs(to[1]-from[1])>.20)return null;
 for(const bow of [0,.27,.44,.60]){
  const a=[mix(from[0],to[0],.31)+backFrom[0]*bow,mix(from[2],to[2],.31)+backFrom[1]*bow];
  const b=[mix(from[0],to[0],.69)+backTo[0]*bow,mix(from[2],to[2],.69)+backTo[1]*bow];
  const at=t=>center(a,b,from,to,clamp(t));
  const [radius,below,above]=shape;
  let min=Infinity,hardware=Infinity,last=null,length=0;
  for(let i=0;i<=72;i++){
   const temp=at(i/72),p=temp.point,gap=clearance(p,guard,shape);
   min=Math.min(min,gap);
   const y=p[1]-below-RAIL.top;
   for(const sign of [-1,0,1]){
    const q=[p[0]+sign*RAIL.half*temp.normal[0],y,p[2]+sign*RAIL.half*temp.normal[1]];
    hardware=Math.min(hardware,clearance(q,guard,[.027,.046,.016]));
   }
   if(last)length+=Math.hypot(p[0]-last[0],p[2]-last[2]);last=p;
  }
  if(min<.029||hardware<.021||length>2.06)continue;
  const route={at,a,b,span,length,margin:min,hardware,below,bow};
  // The measured local ray check is evaluated at transition entry, never
  // while driving. If no reliable support exists, only show the end state.
  if(hull&&!hull(route))continue;
  return route;
 }
 return null;
}
export function recoveryOnRail(from,to,elapsed,route,skip=false){
 if(!route||skip||elapsed>=RECOVERY_TIME)return {point:to.slice(),beat:'stowed',progress:1,open:0};
 const t=Math.max(0,elapsed),open=t<=RAIL.deploy?ease(t/RAIL.deploy):t<=RAIL.seat?1:1-ease((t-RAIL.seat)/(RECOVERY_TIME-RAIL.seat));
 const progress=ease((t-RAIL.deploy)/(RAIL.seat-RAIL.deploy));
 const beat=t<RAIL.deploy?'connect':t<RAIL.seat?'slide':'retract';
 return {point:route.at(progress).point,beat,progress,open};
}
