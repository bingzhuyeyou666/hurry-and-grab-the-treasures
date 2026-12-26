import {gameNoseMotion,clearGameNose,commitGameNoseTravel,displayedGameNoseSpeed} from '../game-nose-motion.mjs';
import {keyboardFlightAxes,keyboardTurnProfile,keyboardBank} from '../keyboard-led-flight.mjs'
import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
import {LEFT_WING_BOUNDARY} from '../air-a-wing-boundary.mjs'
import {gameAirShellWaterGap,firstGameAirShellPlaneContact} from '../air-a-water-shell-geometry.mjs';
import {tidalOpenApproachWater} from './air-water-surface.mjs';
// Arcade model for the existing fictional Tidal Port player craft. State and
// collision envelope are world coordinates; scenery beacons are only missions.
import {V,DT,clamp,ease,point,altitude,axis,rings,deck} from './routes.mjs'
import {FIT_AIRFRAME} from './airframe-contact.mjs'
import {approachLights,approachShips,runwaySlab,portSlabVertical,runwayStores,runwayTower} from './approach-art.mjs'
const move=(x,to,max)=>x+clamp(to-x,-max,max);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const AIR_BOX=Object.freeze({minX:-69,maxX:76,far:328,near:4,high:78});
export const RUNWAY=Object.freeze({from:97,to:7.1,half:5.1,y:V+.004,parkFrom:12.3,parkTo:8.2,parkHalf:1.05});
export const airBeacons=Object.freeze(rings.map(r=>Object.freeze({
 s:r.s,x:axis('air',r.s)+r.lane,y:altitude(r.s)+1.1,z:-r.s,yaw:point('air',r.s).yaw,radius:8.18})));
export function initialFlight(p=point('air',-277),v=19){
 return {x:p.x,y:p.y,z:p.z,yaw:p.yaw,v,dy:0,turn:0,bank:0,pitch:0,ground:false,park:false,rings:[null,null,null],touchAt:-1};
}
function insideStrip(x,z,yaw){
 const span=4.97*Math.abs(Math.cos(yaw))+5.20*Math.abs(Math.sin(yaw));
 const long=5.20*Math.abs(Math.cos(yaw))+4.97*Math.abs(Math.sin(yaw));
 // Existing painted runway edges x ±10.3; actual craft swept planform.
 return Math.abs(x)+span<=10.22&&z+long<=103.5&&z-long>=2.3&&z>=RUNWAY.to&&z<=RUNWAY.from;
}
function obstacle(x,y,z,yaw,pitch,bank){
 const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(bank),sr=Math.sin(bank);
 let boxes;
 const occupied=(cx,cz,hx,hz,top)=>{
  if(y>top+1.35||Math.abs(x-cx)>hx+6.88||Math.abs(z-cz)>hz+6.88)return false;
  if(!boxes){
   // The game's hull uses Euler YXZ, also shared by the authoritative camera.
   const m=[[c*cr+s*sp*sr,-c*sr+s*sp*cr,s*cp],[cp*sr,cp*cr,-sp],[-s*cr+c*sp*sr,s*sr+c*sp*cr,c*cp]];
   const map=(u,v,w,row)=>row[0]*u+row[1]*v+row[2]*w;
   boxes=FIT_AIRFRAME.filter(a=>!a[0]||z<76).map(([,a,b,c,d,e,f])=>{
    const centre=[(a+d)/2,(b+e)/2,(c+f)/2],half=[(d-a)/2,(e-b)/2,(f-c)/2];
    return [x,y,z].map((p,i)=>{
     const row=m[i],o=p+map(...centre,row),r=map(...half,row.map(Math.abs))+.023;
     return [o-r,o+r]
    });
   });
  }
  return boxes.some(([xx,yy,zz])=>yy[0]<top&&xx[0]<cx+hx&&xx[1]>cx-hx&&zz[0]<cz+hz&&zz[1]>cz-hz);
 };
 const hit=(cx,s,w,d,top)=>occupied(cx,-s,w,d,top);
 for(const [cx,s,w,d] of runwayStores)if(hit(cx,s,w*.5+.22,d*.5+.21,V+4.22))return 'warehouse';
 if(hit(runwayTower[0],runwayTower[1],2.82,2.82,16.23)||hit(runwayTower[0],runwayTower[1],.22,.22,19.36))return 'tower';
 for(const station of approachLights)for(const sign of [-1,1]){
  const x=sign*11.6;
  if(hit(x,station,.05,.05,V+5.6)||hit(x-sign*.34,station,.388,.102,V+5.615))return 'light';
 }
 for(const [cx,s]of approachShips){
  if(hit(cx,s,5.15,25.2,2.96)||hit(cx,s+17,5.04,3.25,8.18)||hit(cx,s+17,.12,.12,11.6))return 'pier-vessel';
 }
 return null;
}
// Reuse the actual road/contact trimesh and visible concrete slab. No
// changes to the original wheel qualification, approach envelope or route.
const [slabX,slabStation,slabWidth,slabLength]=runwaySlab;
const slabTop=portSlabVertical.centre+portSlabVertical.height/2;
const runwayRows=(()=>{
 const mesh=deck(),rows=new Map();
 for(let i=0;i<mesh.position.length;i+=3){
  const x=mesh.position[i],y=mesh.position[i+1],z=mesh.position[i+2];
  if(z<0)continue;
  let row=rows.get(z);if(!row)rows.set(z,row={z,min:x,max:x,y});
  row.min=Math.min(x,row.min);row.max=Math.max(x,row.max);
 }
 return [...rows.values()].sort((a,b)=>a.z-b.z);
})();
function slabOutside(x,z){
 return Math.max(0,Math.abs(x-slabX)-slabWidth/2,Math.abs(z+slabStation)-slabLength/2);
}
export function tideWingMayContact({x,y,z}){
 return y<=V+6.8&&slabOutside(x,z)<=6.8;
}
const tideAirWaterQuery=p=>gameAirShellWaterGap(p,!!p.ground||tideWingMayContact(p));
const tideWaterExposed=w=>tidalOpenApproachWater(w.x,w.z);
export function tideWaterMayContact(p){
 const w=tideAirWaterQuery(p);return !!w&&tideWaterExposed(w);
}
export function firstTideAirWaterShellContact(old,next){
 return firstGameAirShellPlaneContact(old,next,tideAirWaterQuery,tideWaterExposed);
}
function pavement(x,z){
 let height=slabOutside(x,z)===0?slabTop:-Infinity;
 if(z<runwayRows[0].z||z>runwayRows.at(-1).z)return height;
 let lo=0,hi=runwayRows.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(z<runwayRows[mid].z)hi=mid;else lo=mid;}
 const a=runwayRows[lo],b=runwayRows[hi],u=(z-a.z)/(b.z-a.z);
 if(x>=a.min+(b.min-a.min)*u&&x<=a.max+(b.max-a.max)*u)height=Math.max(height,a.y+(b.y-a.y)*u);
 return height;
}
export function tidalWingClearance(p){
 if(!tideWingMayContact(p))return null;
 const c=Math.cos(p.bank),s=Math.sin(p.bank),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
 let nearest=null;
 for(const [l,h,u] of LEFT_WING_BOUNDARY)for(const side of [-1,1]){
  const x0=side*l*c-h*s,y0=side*l*s+h*c,z0=y0*sp+u*cp;
  const x=p.x+x0*cy+z0*sy,z=p.z-x0*sy+z0*cy,y=p.y+y0*cp-u*sp;
  const surface=pavement(x,z),depth=y-surface;
  if(Number.isFinite(depth)&&(!nearest||depth<nearest.depth))nearest={x,y,z,surface,depth};
 }
 return nearest;
}
// A/D heading corrections should not silently add an excessive *automatic*
// wing tilt close to the actual slab. Fade only the turn-added bank target,
// within the original smoothing law. Full player-requested Q/E (and mouse
// micro-roll) remains separate; no movement, yaw, pitch or input is replaced.
export function tidalAutomaticBankWeight(p){
 const near=1-ease(slabOutside(p.x,p.z)/6.8);
 const height=ease((p.y-V-.48)/3.10);
 return 1-near*(1-height);
}
function firstWingContact(old,next){
 if((tidalWingClearance(next)?.depth??Infinity)>0)return null;
 const pose=t=>({x:old.x+(next.x-old.x)*t,y:old.y+(next.y-old.y)*t,z:old.z+(next.z-old.z)*t,
  yaw:angle(old.yaw+angle(next.yaw-old.yaw)*t),bank:old.bank+(next.bank-old.bank)*t,pitch:old.pitch+(next.pitch-old.pitch)*t});
 if((tidalWingClearance(old)?.depth??Infinity)<=0)return pose(0);
 let lo=0,hi=1;
 for(let k=0;k<13;k++){
  const t=(lo+hi)*.5;
  if((tidalWingClearance(pose(t))?.depth??Infinity)<=0)hi=t;else lo=t;
 }
 return pose(hi);
}
function signed(a,b){return -(a.x-b.x)*Math.sin(b.yaw)-(a.z-b.z)*Math.cos(b.yaw);}
export function crossedBeacon(a,b,g){
 const d0=signed(a,g),d1=signed(b,g);
 if(d0>=0||d1<0)return null;
 const u=-d0/(d1-d0),x=a.x+(b.x-a.x)*u-g.x,z=a.z+(b.z-a.z)*u-g.z;
 const lateral=x*Math.cos(g.yaw)-z*Math.sin(g.yaw),dy=a.y+(b.y-a.y)*u+.47-g.y;
 // Horizontal centre envelope no wider than old allowance, plus vertical
 // geometry and actual normal plane; a visual flyover is not a checkpoint.
 return Math.abs(lateral)<=3.55&&(lateral/4.12)**2+(dy/5.35)**2<=1;
}
export function flightAdvice(f){
 const degree=(Math.round(-f.yaw*180/Math.PI+360)%360).toString().padStart(3,'0');
 const near=f.z<=79&&f.z>=RUNWAY.to&&Math.abs(f.x)<20;
 const index=f.rings.findIndex(v=>v===null),q=airBeacons[index],look=q?angle(Math.atan2(-(q.x-f.x),f.z-q.z)-f.yaw):0;
 // Uncaptured real beacons remain available. Keep the ordinary onward
 // guide unless the player is already approaching a missed physical
 // aperture from its original forward side.
 const missed=f.rings.filter(v=>v===false).length;
 const reentry=f.ground?null:airBeacons.map((g,i)=>{
  if(f.rings[i]!==false||signed(f,g)>=0||Math.cos(f.yaw-g.yaw)<.45)return null;
  const distance=Math.hypot(g.x-f.x,g.z-f.z),bearing=angle(Math.atan2(-(g.x-f.x),f.z-g.z)-f.yaw);
  return distance<=80&&Math.abs(bearing)<.85?{index:i,look:bearing,distance}:null;
 }).filter(Boolean).sort((a,b)=>a.distance-b.distance)[0]??null;
 const room=f.x< AIR_BOX.minX+13||f.x>AIR_BOX.maxX-13||f.z>AIR_BOX.far-13||f.z<AIR_BOX.near+1;
 const stopRoom=Math.max(0,(f.v*f.v-.85*.85)/(2*23.20));
 // Advisory only: a brief continuation of the actual descent plus either
 // permitted game roll at the current visible pavement, never a motion command.
 const cautionPose={...f,y:f.y+Math.min(0,f.dy)*.35};
 return {degree,height:f.y,vertical:f.dy,index,look,missed,reentry,near,ground:f.ground,park:f.park,room,stopRoom,
  lateral:f.x,speed:displayedGameNoseSpeed(f,f.v),onApproach:f.y<15&&Math.abs(f.x)<4.6&&Math.cos(f.yaw)>.974,
  runwayAligned:Math.abs(f.x)<=1.05&&Math.cos(f.yaw)>.990,runwayDistance:f.z-RUNWAY.parkFrom,
  pastParkBox:f.ground&&f.z<RUNWAY.parkTo,
  wingAdvisory:!f.ground&&tideWingMayContact(cautionPose)&&[-.82,.82].some(bank=>(tidalWingClearance({...cautionPose,bank})?.depth??Infinity)<1.25),
  wingRisk:!f.ground&&Math.abs(f.bank)>.13&&(tidalWingClearance(f)?.depth??Infinity)<1.35};
}
export function flightStep(f,input,onMark=()=>{},boost=null){
 const before={x:f.x,y:f.y,z:f.z,yaw:f.yaw,bank:f.bank,pitch:f.pitch},oldGround=f.ground,brake=!!input.brake,gas=!!input.gas&&!brake;
 const kb=input.airControlMode==='keyboard'&&!oldGround;
 const axes=kb?keyboardFlightAxes(input,true,DT):scenarioFlightAxes(input,!oldGround,DT),{turn:control,lift,roll}=axes;
 if(oldGround)clearGameNose(f);
 const lo=f.ground?0:12,hi=30;
 const initial=oldGround?f.v:(boost?.normalSpeed(f.v)??f.v);
 const normal=clamp(initial+(gas?(f.ground?(initial<19?3.8:-1.7):8.2):f.ground?-1.7:-.9)*DT-(brake?(f.ground?21.5:13):0)*DT,lo,hi);
 f.v=normal+(boost?.step(DT,{allowed:f.y>6&&!oldGround,brake,normalSpeed:normal,ground:oldGround,held:kb&&input.airBoostHeld===true})??0);
 const want=control*(oldGround?.52*clamp(f.v/5):(.62-.17*clamp((f.v-12)/18))*(kb?keyboardTurnProfile.rateScale*axes.turnScale:1));
 const cross=want*f.turn<0,slew=cross?2.55:control?1.62:2.49;
 const feel=kb?(cross?keyboardTurnProfile.reverseScale:control?keyboardTurnProfile.riseScale:keyboardTurnProfile.releaseScale)*axes.turnScale:1;
 f.turn=oldGround&&f.v<.03?0:move(f.turn,want,DT*slew*feel);
 f.yaw=angle(f.yaw-f.turn*DT);
 const nose=kb?gameNoseMotion(f,axes,DT,f.v,10.1,14.8):null;
 f.dy=oldGround?0:nose?.vertical??move(f.dy,lift*(lift<0?14.8:10.1),DT*(lift?29:30));
 const yHigh=f.y>=AIR_BOX.high&&f.dy>0;
 if(yHigh)f.dy=0;
 const autoBank=tidalAutomaticBankWeight(f);
 f.bank=move(f.bank,oldGround?0:kb?keyboardBank(-f.turn*.38*autoBank,-roll):-f.turn*.49*autoBank,(kb?2.36:.66)*DT);
 f.pitch=nose?.pitch??move(f.pitch,oldGround?0:.015*f.dy,.79*DT);
 const forward=nose?.horizontal??f.v,x=f.x-Math.sin(f.yaw)*forward*DT,z=f.z-Math.cos(f.yaw)*forward*DT;
 if(x<AIR_BOX.minX||x>AIR_BOX.maxX||z>AIR_BOX.far||z<AIR_BOX.near)return 'outside';
 const strip=insideStrip(x,z,f.yaw);
 if(oldGround&&!strip)return 'runway-exit';
 let y=oldGround?RUNWAY.y:Math.min(AIR_BOX.high,f.y+f.dy*DT);
 // Match physical altitude to repeated view extents without seeking x/z
 // or setting flight height to a station-derived value.
 const object=obstacle(x,y,z,f.yaw,f.pitch,f.bank);
 if(object)return object;
 if(!strip&&y<=V+.01&&Math.abs(x)<=runwaySlab[2]/2&&Math.abs(z+runwaySlab[1])<=runwaySlab[3]/2)return 'off-runway';
 if(!oldGround){
  const wet=firstTideAirWaterShellContact(before,{x,y,z,yaw:f.yaw,bank:f.bank,pitch:f.pitch});
  if(wet){Object.assign(f,wet.pose);return 'water-contact';}
 }
 if(y<.44)return 'water-contact';
 const contact=firstWingContact(before,{x,y,z,yaw:f.yaw,bank:f.bank,pitch:f.pitch});
 if(contact){Object.assign(f,contact);return 'wing-touch';}
 if(!oldGround&&strip&&y<=RUNWAY.y){
  if(f.v>22.6||Math.cos(f.yaw)<.969||f.dy< -5.9)return 'hard-landing';
  y=RUNWAY.y;f.ground=true;f.dy=0;f.touchAt=z;
 }
 f.x=x;f.y=y;f.z=z;commitGameNoseTravel(f,nose,before,DT);
 if(!oldGround)for(const [i,g]of airBeacons.entries()){
  if(f.rings[i]===true)continue;
  const result=crossedBeacon(before,f,g);
  // A miss is historical feedback, not a permanently consumed checkpoint.
  // Still demand the same forward plane and actual visible aperture.
  // Repeated misses and crossings of an already captured beacon add nothing.
  if(result===true||result===false&&f.rings[i]===null){f.rings[i]=result;onMark(i,result);}
 }
 f.park=f.ground&&f.z<=RUNWAY.parkFrom&&f.z>=RUNWAY.parkTo&&Math.abs(f.x)<RUNWAY.parkHalf&&
    Math.cos(f.yaw)>.992&&f.v<=.85;
 return f.park&&input.interact?'parked':null;
}
