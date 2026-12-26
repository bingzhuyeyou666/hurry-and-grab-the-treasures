import {gameNoseMotion,clearGameNose,commitGameNoseTravel} from '../game-nose-motion.mjs';
export const canBoostRidgeCraft=p=>!!p&&!p.ground&&p.y>STRIP.floor+4.55;
import {keyboardFlightAxes,keyboardBank} from '../keyboard-led-flight.mjs'
import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
import {LEFT_WING_BOUNDARY} from '../air-a-wing-boundary.mjs'
import {ridgePavedSurface,ridgeWheelSupports,ridgeSupportAttitude} from './runway-wheel-support.mjs'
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
const markerSide=(p,g)=>-(p.x-g.x)*Math.sin(g.yaw)-(p.z-g.z)*Math.cos(g.yaw);
function planeMark(before,f,g){
 const a=markerSide(before,g),b=markerSide(f,g);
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
 const missed=f.beacons.filter(v=>v===false).length;
 // A missed physical marker is still an optional objective. Only advise
 // a re-entry when the craft is already approaching its original side.
 const reentry=f.ground?null:markers.map((g,index)=>{
  if(f.beacons[index]!==false||markerSide(f,g)>=0||Math.cos(f.yaw-g.yaw)<.45)return null;
  const distance=Math.hypot(g.x-f.x,g.z-f.z),bearing=angle(Math.atan2(-(g.x-f.x),f.z-g.z)-f.yaw);
  return distance<=80&&Math.abs(bearing)<.85?{index,look:bearing,distance}:null;
 }).filter(Boolean).sort((a,b)=>a.distance-b.distance)[0]??null;
 return {i,missed,reentry,height:f.y,heading:(Math.round(-f.yaw*180/Math.PI)+360)%360,look,ground:f.ground,park:f.park,
  goalHeight:b?b.y-1.09:STRIP.floor,near:f.z<101,runway:f.z<101&&!f.ground?runwayBearingClass(f):null,ready:f.z<80&&Math.abs(f.x)<4.2,remaining:f.z-STRIP.parkB,
  brakeSpace:Math.max(0,(f.v*f.v-.10*.10)/45.5),vertical:f.dy};
}

export function ridgeDeckMayContact({x,y,z}){
 return y<=STRIP.floor+6.8&&Math.abs(x)<=STRIP.right+6.8&&z>=STRIP.near-6.8&&z<=STRIP.far+6.8;
}
function runwaySurface(x,z){
 if(!strip(x,z))return -Infinity;
 return ridgePavedSurface(x,z);
}
export function ridgeWingDeckClearance(p){
 if(!ridgeDeckMayContact(p))return null;
 const c=Math.cos(p.bank),s=Math.sin(p.bank),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
 let nearest=null;
 for(const [l,h,u] of LEFT_WING_BOUNDARY)for(const side of [-1,1]){
  // Same YXZ rotation as the model, independent of observation/camera.
  const x0=side*l*c-h*s,y0=side*l*s+h*c,z0=y0*sp+u*cp;
  const x=p.x+x0*cy+z0*sy,z=p.z-x0*sy+z0*cy,y=p.y+y0*cp-u*sp;
  const h0=runwaySurface(x,z),depth=y-h0;
  if(Number.isFinite(depth)&&(!nearest||depth<nearest.depth))nearest={x,y,z,surface:h0,depth};
 }
 return nearest;
}
function firstWingDeckContact(old,next){
 if((ridgeWingDeckClearance(next)?.depth??Infinity)>0)return null;
 const pose=t=>({x:old.x+(next.x-old.x)*t,y:old.y+(next.y-old.y)*t,z:old.z+(next.z-old.z)*t,
  yaw:angle(old.yaw+angle(next.yaw-old.yaw)*t),bank:old.bank+(next.bank-old.bank)*t,pitch:old.pitch+(next.pitch-old.pitch)*t});
 let lo=0,hi=1;
 // Preserve the real first-contact attitude instead of straightening the craft or advancing it through the deck.
 if((ridgeWingDeckClearance(old)?.depth??Infinity)<=0)return {pose:old,fraction:0};
 for(let k=0;k<13;k++){const t=(lo+hi)*.5;
  if((ridgeWingDeckClearance(pose(t))?.depth??Infinity)<=0)hi=t;else lo=t;
 }
 return {pose:pose(hi),fraction:hi};
}


function firstTyreContact(old,next){
 if(!ridgeDeckMayContact(next))return null;
 const gap=p=>{const support=ridgeWheelSupports(p);return support?p.y-support.height:Infinity;};
 if(gap(next)>0)return null;
 const pose=t=>({x:old.x+(next.x-old.x)*t,y:old.y+(next.y-old.y)*t,z:old.z+(next.z-old.z)*t,
  yaw:angle(old.yaw+angle(next.yaw-old.yaw)*t),bank:old.bank+(next.bank-old.bank)*t,pitch:old.pitch+(next.pitch-old.pitch)*t});
 let lo=0,hi=1;
 if(gap(old)>0)for(let j=0;j<13;j++){
  const t=(lo+hi)*.5;if(gap(pose(t))<=0)hi=t;else lo=t;
 }else hi=0;
 const at=pose(hi),support=ridgeWheelSupports(at);
 return support?{pose:{...at,y:support.height},fraction:hi}:null;
}
export function stepRidgeCraft(f,i,mark=()=>{},boost=null,terrainShell=null){
 const old={x:f.x,y:f.y,z:f.z,yaw:f.yaw,bank:f.bank,pitch:f.pitch},walk=f.ground;
 const gas=!!i.gas&&!i.brake, brake=!!i.brake;
 const kb=i.airControlMode==='keyboard'&&!walk;
 const axes=kb?keyboardFlightAxes(i,true,DT):scenarioFlightAxes(i,!walk,DT),{turn,lift:vertical,roll}=axes;
 if(walk)clearGameNose(f);
 const initial=walk?f.v:(boost?.normalSpeed(f.v)??f.v);
 const normal=clamp(initial+DT*(brake?(walk?-22.5:-14.48):gas?(walk?initial<19?3.5:-1.64:8.75):walk?-1.55:-.48),walk?0:13,35);
 f.v=normal+(boost?.step(DT,{allowed:!walk&&f.y>STRIP.floor+4.55,brake,normalSpeed:normal,ground:walk,held:kb&&i.airBoostHeld===true})??0);
 const weight=walk?.48*sh(f.v/5):.52-.14*sh((f.v-13)/22);
 const room=kb?Math.max(sh((f.y-STRIP.floor-3)/17),sh((f.z-104)/94)):0;
 f.turn=walk&&f.v<.04?0:move(f.turn,turn*weight*(1+room*.55)*(axes.turnScale??1),DT*(turn?1.52:2.48)*(1+room*(turn?.62:.23))*(axes.turnScale??1));
 // Exact stopped/straight ground heading is already a valid game pose.
 // Do not repeatedly renormalize an angle when no yaw movement occurred.
 if(!walk||f.turn!==0)f.yaw=angle(f.yaw-f.turn*DT);
 const nose=kb?gameNoseMotion(f,axes,DT,f.v,12.2,14.5):null;
 f.dy=walk?0:nose?.vertical??move(f.dy,vertical*(vertical>0?12.2:14.5),DT*(vertical?29:32));
 const forward=nose?.horizontal??f.v;let x=f.x-forward*Math.sin(f.yaw)*DT,z=f.z-forward*Math.cos(f.yaw)*DT;
 if(x<LIMITS.left||x>LIMITS.right||z>LIMITS.far||z<LIMITS.near)return 'outside';
 let y=walk?f.y:Math.min(LIMITS.ceiling,f.y+f.dy*DT);
 if(y===LIMITS.ceiling&&f.dy>0)f.dy=0;
 const groundAttitude=walk?ridgeSupportAttitude({x,y,z,yaw:f.yaw,bank:f.bank,pitch:f.pitch}):null;
 f.bank=move(f.bank,walk?groundAttitude?.bank??0:kb?keyboardBank(-f.turn*.40,-roll):-f.turn*.52,DT*(kb?2.36:.71));
 f.pitch=nose?.pitch??move(f.pitch,walk?groundAttitude?.pitch??0:f.dy*.0146,DT*.76);
 if(walk){
  const support=ridgeWheelSupports({x,y,z,yaw:f.yaw,bank:f.bank,pitch:f.pitch});
  if(!support)return 'runway-edge';
  // Project the actual game collision body to its true tyre contact height.
  // The same y, pitch and bank are used for boundaries, rendering and handoff.
  y=support.height;
 }
 const gearFront=makePoint(x,z,f.yaw,0,-1.9),gearRear=makePoint(x,z,f.yaw,0,1.7);
 const onStrip=strip(gearFront.x,gearFront.z)&&strip(gearRear.x,gearRear.z)&&Math.abs(x)<5.22;
 const proposed={x,y,z,yaw:f.yaw,bank:f.bank,pitch:f.pitch};
 if(!walk&&terrainShell){
  const hit=terrainShell.first(old,proposed);
  if(hit){Object.assign(f,hit.pose);return 'terrain';}
 }
 if(y<36&&z<37){
  for(const [hx,s,w,d]of hangars)for(const [a,b]of supportChecks){
   const p=makePoint(x,z,f.yaw,a,b);
   if(Math.abs(p.x-hx)<w/2+.24&&Math.abs(p.z+s)<d/2+.24&&y<30.1)return 'shed';
  }
 }
 for(const [a,b] of supportChecks){
  const p=makePoint(x,z,f.yaw,a,b), floor=meshHeight(p.x,-p.z);
  if(!Number.isFinite(floor))return 'terrain';
  if(y<floor+.06&&(!onStrip||floor>STRIP.floor+.018)){
   // The old flat point may touch its artificial clearance even while the
   // actual rotated shell misses that same physical mountain. Only within
   // the fully registered dry base grid may the exact hull sweep decide.
   // Do not relax water, a distinct physical floor, or the original deck.
   if(walk||onStrip||!terrainShell?.sameDrySampleInCompleteSweep?.(old,proposed,p.x,p.z,floor))return 'terrain';
   const contact=terrainShell.first(old,proposed,{swept:true,substeps:8});
   if(contact){Object.assign(f,contact.pose);return 'terrain';}
  }
 }
 if(walk&&!onStrip)return 'runway-edge';
 const wing=firstWingDeckContact(old,proposed);
 const wheel=!walk&&onStrip?firstTyreContact(old,proposed):null;
 // The first actual surface intersection wins, including while steering
 // on tyres. A later airborne wing pose is not a collision after a wheel
 // has already contacted and begun its ground support.
 if(wing&&(!wheel||wing.fraction<=wheel.fraction)){Object.assign(f,wing.pose);return 'wing-touch';}
 if(wheel){
  const tyre=wheel.pose;
  if(f.v>24.4||f.dy < -5.65||Math.cos(f.yaw)<.974)return 'hard-touchdown';
  x=tyre.x;y=tyre.y;z=tyre.z;f.yaw=tyre.yaw;f.bank=tyre.bank;f.pitch=tyre.pitch;
  f.ground=true;f.dy=0;f.touchZ=z;
 }
 f.x=x;f.z=z;f.y=y;commitGameNoseTravel(f,nose,old,DT);
 if(!walk)for(const [k,b]of markers.entries()){
  // Keep the true forward aperture and the first miss event. A player's
  // own second approach can earn a missed marker, but never earn it twice.
  if(f.beacons[k]===true)continue;
  const accept=planeMark(old,f,b);
  if(accept===true||(accept===false&&f.beacons[k]===null)){f.beacons[k]=accept;mark(k,accept);}
 }
 f.park=f.ground&&Math.abs(x)<=STRIP.parkHalf&&z>=STRIP.parkA&&z<=STRIP.parkB&&Math.cos(f.yaw)>.992&&f.v<=.10&&(ridgeWheelSupports(f)?.wheels.every(w=>Math.abs(w.gap)<=.006)===true);
 // Keep the actual wheel-supported parking condition, but do not
 // transfer an aircraft that the player is actively starting to roll.
 return f.park&&i.interact&&!i.gas?'parked':null;
}
