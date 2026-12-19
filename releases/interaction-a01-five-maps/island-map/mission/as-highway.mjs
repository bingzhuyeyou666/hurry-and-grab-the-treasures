// Local upgrade of the existing AS roadway, in map units. No route, height
// datum or chapter change. Canonical lateral signs match course.lanePoint.
import {roads} from '../routes.js';
const cap=(x,l=0,r=1)=>Math.max(l,Math.min(r,x));
const smooth=x=>{x=cap(x);return x*x*(3-2*x);};
export const AS_HIGHWAY=Object.freeze({from:365.5,enter:387,exit:455,to:480.5,max:2.51,name:'山谷 · 双车道公路'});
const rc=roads.AS;
const step=.5,first=363,points=[];
for(let s=first;s<=482;s+=step){
 const a=rc.curve.getTangentAt((s-.75)/rc.len),b=rc.curve.getTangentAt((s+.75)/rc.len);
 points.push((a.x*b.z-a.z*b.x)/1.5);
}
function curvature(s){
 const j=cap((s-first)/step,0,points.length-1),i=Math.floor(j);
 return points[i]+((points[i+1]??points[i])-points[i])*(j-i);
}
export function highwayBlend(s){
 const a=AS_HIGHWAY;
 if(s<=a.from||s>=a.to)return 0;
 return smooth((s-a.from)/(a.enter-a.from))*smooth((a.to-s)/(a.to-a.exit));
}
export function highwayPave(s,side=0){
 const b=highwayBlend(s);
 if(!b)return 1.14;
 const k=curvature(s),wide=side*k<0?.19*smooth((Math.abs(k)-.006)/.022):0;
 return 1.14+b*(AS_HIGHWAY.max-1.14+wide);
}
export function highwayRailFace(s,side){
 const b=highwayBlend(s);
 return highwayPave(s,side)-.04+.146*b;
}
export function highwayLane(s,side){
 const w=highwayPave(s,side);
 return .50+(w-1.14)*.45;
}
// Maximum steering limits reserve the actual loaded shell/lean plus the
// rail change over the vehicle's length at each taper. A short guard lead-in
// is applied over existing pavement before the new physical rail starts,
// so entering the taper cannot push the craft sideways in a single tick.
export function highwayGuardApproach(s){
 const a=AS_HIGHWAY,lead=3;
 return smooth((s-a.from+lead)/lead)*smooth((a.to+lead-s)/lead);
}
export function highwayVehiclePadding(s,kind){
 return (kind===2?.196:.213)*highwayGuardApproach(s);
}
export function highwayWearEdge(s,side){
 const b=highwayBlend(s);
 return highwayPave(s,side)-(.164+.140*b);
}
const cells=new Map();
for(let i=1;i<rc.points.length;i++){
 const a=rc.points[i-1],b=rc.points[i],s0=rc.len*(i-1)/(rc.points.length-1),s1=rc.len*i/(rc.points.length-1);
 if(s1<AS_HIGHWAY.from||s0>AS_HIGHWAY.to)continue;
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 for(let x=Math.floor((Math.min(a.x,b.x)-6)/6);x<=Math.floor((Math.max(a.x,b.x)+6)/6);x++)
 for(let z=Math.floor((Math.min(a.z,b.z)-6)/6);z<=Math.floor((Math.max(a.z,b.z)+6)/6);z++){
  const k=x+':'+z;if(!cells.has(k))cells.set(k,[]);
  cells.get(k).push({a,dx,dz,len,s0,s1});
 }
}
// Used only to remove plants that would now intrude into the widened corridor.
// The RNG draws and all untouched stretches keep the old ordering.
export function highwayPlantConflict(x,z,radius=0){
 if(x<273||x>456||z<237||z>269)return false;
 for(const {a,dx,dz,len,s0,s1} of cells.get(Math.floor(x/6)+':'+Math.floor(z/6))||[]){
  const px=x-a.x,pz=z-a.z,f=cap((px*dx+pz*dz)/(len*len));
  const s=s0+(s1-s0)*f,w=highwayBlend(s);
  if(w<=.015)continue;
  const side=Math.sign(dx*pz-dz*px)||1;
  if(Math.hypot(px-f*dx,pz-f*dz)<highwayPave(s,side)+.29*w+radius)return true;
 }
 return false;
}
