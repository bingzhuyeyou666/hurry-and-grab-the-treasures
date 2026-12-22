export const canBoostRidgeCraft=p=>!!p&&!p.ground&&p.y>STRIP.floor+4.55;
import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
// Pure fictional Cloud Ridge handling in world coordinates. Terrain and
// beacons are from this map; no navigation autopilot/target or real aircraft.
import {DT,clamp,course,point,rings} from './routes.mjs'
import {meshHeight} from './terrain-data.mjs'
const move=(v,t,k)=>v+clamp(t-v,-k,k);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const sh=clamp;
export const STRIP=Object.freeze({left:-10.5,right:10.5,far:76.5,near:-2.5,floor:26.51,parkA:8,parkB:16.1,parkHalf:1.44});
export const LIMITS=Object.freeze({left:-99,right:92,far:403,near:-7,ceiling:109});
const markers=Object.freeze(rings.map(r=>{
 const p=point('air',r.s,r.lane,r.h);return {x:p.x,y:p.y+1.09,z:p.z,yaw:p.yaw,s:r.s};
}));
export {markers as flightMarkers};
const viewProgress=Array.from({length:Math.ceil(course.air[1])+2},(_,i)=>{const d=Math.min(i,course.air[1]);return {d,z:point('air',d).z}});
export function flightStation(z){
 let a=0,b=viewProgress.length-1;
 while(b-a>1){const k=(a+b)>>1;if(z>viewProgress[k].z)b=k;else a=k;}
 const lo=viewProgress[a],hi=viewProgress[b];
 return lo.d+(hi.d-lo.d)*clamp((lo.z-z)/Math.max(.001,lo.z-hi.z));
}
const hangars=[[-11.8,-8,6.7,12],[12,-14,7,18],[-13,15,6,16]];
const supportChecks=[[0,0],[-4.62,1.87],[4.62,1.87],[0,-4.37],[0,4.53],[-2.97,-.26],[2.97,-.26]];
const makePoint=(x,z,yaw,l,f)=>({x:x+Math.cos(yaw)*l+Math.sin(yaw)*f,z:z+Math.cos(yaw)*f-Math.sin(yaw)*l});
const strip=(x,z)=>x>=STRIP.left&&x<=STRIP.right&&z>=STRIP.near&&z<=STRIP.far;
export function initialRidgeCraft(){
 const p=point('air',0);return {x:p.x,y:p.y,z:p.z,yaw:p.yaw,v:21,dy:0,turn:0,bank:0,pitch:0,ground:false,park:false,touchZ:null,beacons:[null,null,null]};
}
function planeMark(before,f,g){
 const line=p=>-(p.x-g.x)*Math.sin(g.yaw)-(p.z-g.z)*Math.cos(g.yaw);
 const a=line(before),b=line(f);
 if(a>=0||b<0)return null;
 const t=-a/(b-a);
 const x=before.x+(f.x-before.x)*t-g.x,z=before.z+(f.z-before.z)*t-g.z;
 const u=x*Math.cos(g.yaw)-z*Math.sin(g.yaw),h=before.y+(f.y-before.y)*t+1.09-g.y;
 return (u/4.45)**2+(h/3.25)**2<=1;
}
// Advisory only: project the corners of the original visible runway onto
// the actual bow axis, independent of the old along-valley proximity cue.
// Dead space at either edge prevents a partly visible / almost perpendicular
// runway from being advertised as a clean straight-ahead approach.
export function runwayBearingClass({x,z,yaw}={}){
 if(![x,z,yaw].every(Number.isFinite))return 'unclear';
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 const xa=STRIP.left-x,xb=STRIP.right-x,za=STRIP.near-z,zb=STRIP.far-z;
 const low=Math.min(fx*xa,fx*xb)+Math.min(fz*za,fz*zb);
 const high=Math.max(fx*xa,fx*xb)+Math.max(fz*za,fz*zb);
 if(high< -2)return 'behind';
 const mx=(xa+xb)*.5,mz=(za+zb)*.5,forward=mx*fx+mz*fz;
 const side=mx*-fz+mz*fx;
 return low>2&&fz<-.86&&Math.abs(side)<forward*.8?'ahead':'unclear';
}
export function flightAdvice(f){
 const i=f.beacons.findIndex(x=>x===null), b=markers[i];
 const destination=b??{x:0,y:STRIP.floor+.006,z:STRIP.parkB};
 const look=angle(Math.atan2(-(destination.x-f.x),f.z-destination.z)-f.yaw);
 return {i,height:f.y,heading:(Math.round(-f.yaw*180/Math.PI)+360)%360,look,ground:f.ground,park:f.park,
  goalHeight:b?b.y-1.09:STRIP.floor,near:f.z<101,runway:f.z<101&&!f.ground?runwayBearingClass(f):null,ready:f.z<80&&Math.abs(f.x)<4.2,remaining:f.z-STRIP.parkB,
  brakeSpace:Math.max(0,(f.v*f.v-.10*.10)/45.5),vertical:f.dy};
}
export function stepRidgeCraft(f,i,mark=()=>{},boost=null){
 const old={x:f.x,y:f.y,z:f.z},walk=f.ground;
 const gas=!!i.gas&&!i.brake, brake=!!i.brake;
 const {turn,lift:vertical}=scenarioFlightAxes(i,!walk,DT);
 const initial=walk?f.v:(boost?.normalSpeed(f.v)??f.v);
 const normal=clamp(initial+DT*(brake?(walk?-22.5:-14.48):gas?(walk?initial<19?3.5:-1.64:8.75):walk?-1.55:-.48),walk?0:13,35);
 f.v=normal+(boost?.step(DT,{allowed:!walk&&f.y>STRIP.floor+4.55,brake,normalSpeed:normal,ground:walk})??0);
 const weight=walk?.48*sh(f.v/5):.52-.14*sh((f.v-13)/22);
 f.turn=walk&&f.v<.04?0:move(f.turn,turn*weight,DT*(turn?1.52:2.48));
 f.yaw=angle(f.yaw-f.turn*DT);
 f.dy=walk?0:move(f.dy,vertical*(vertical>0?12.2:14.5),DT*(vertical?29:32));
 const x=f.x-f.v*Math.sin(f.yaw)*DT,z=f.z-f.v*Math.cos(f.yaw)*DT;
 if(x<LIMITS.left||x>LIMITS.right||z>LIMITS.far||z<LIMITS.near)return 'outside';
 let y=walk?STRIP.floor+.006:Math.min(LIMITS.ceiling,f.y+f.dy*DT);
 if(y===LIMITS.ceiling&&f.dy>0)f.dy=0;
 f.bank=move(f.bank,walk?0:-f.turn*.52,DT*.71);
 f.pitch=move(f.pitch,walk?0:f.dy*.0146,DT*.76);
 const gearFront=makePoint(x,z,f.yaw,0,-1.9),gearRear=makePoint(x,z,f.yaw,0,1.7);
 const onStrip=strip(gearFront.x,gearFront.z)&&strip(gearRear.x,gearRear.z)&&Math.abs(x)<5.22;
 if(y<36&&z<37){
  for(const [hx,s,w,d]of hangars)for(const [a,b]of supportChecks){
   const p=makePoint(x,z,f.yaw,a,b);
   if(Math.abs(p.x-hx)<w/2+.24&&Math.abs(p.z+s)<d/2+.24&&y<30.1)return 'shed';
  }
 }
 for(const [a,b] of supportChecks){
  const p=makePoint(x,z,f.yaw,a,b), floor=meshHeight(p.x,-p.z);
  if(!Number.isFinite(floor)||y<floor+.06&&(!onStrip||floor>STRIP.floor+.018))return 'terrain';
 }
 if(walk&&!onStrip)return 'runway-edge';
 if(!walk&&y<=STRIP.floor+.006&&onStrip){
  if(f.v>24.4||f.dy < -5.65||Math.cos(f.yaw)<.974)return 'hard-touchdown';
  y=STRIP.floor+.006;f.ground=true;f.dy=0;f.bank=f.pitch=0;f.touchZ=z;
 }
 f.x=x;f.z=z;f.y=y;
 if(!walk)for(const [k,b]of markers.entries()){
  if(f.beacons[k]!==null)continue;
  const accept=planeMark(old,f,b);
  if(accept!==null){f.beacons[k]=accept;mark(k,accept);}
 }
 f.park=f.ground&&Math.abs(x)<=STRIP.parkHalf&&z>=STRIP.parkA&&z<=STRIP.parkB&&Math.cos(f.yaw)>.992&&f.v<=.10;
 return f.park&&i.interact?'parked':null;
}
