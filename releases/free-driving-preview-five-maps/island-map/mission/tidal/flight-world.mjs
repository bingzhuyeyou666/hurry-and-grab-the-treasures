import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
// Arcade model for the existing fictional Tidal Port player craft. State and
// collision envelope are world coordinates; scenery beacons are only missions.
import {V,DT,clamp,point,altitude,axis,rings} from './routes.mjs'
import {FIT_AIRFRAME} from './airframe-contact.mjs'
import {approachLights,approachShips,runwaySlab,runwayStores,runwayTower} from './approach-art.mjs'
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
 const room=f.x< AIR_BOX.minX+13||f.x>AIR_BOX.maxX-13||f.z>AIR_BOX.far-13||f.z<AIR_BOX.near+1;
 const stopRoom=Math.max(0,(f.v*f.v-.85*.85)/(2*23.20));
 return {degree,height:f.y,vertical:f.dy,index,look,near,ground:f.ground,park:f.park,room,stopRoom,
  lateral:f.x,speed:f.v,onApproach:f.y<15&&Math.abs(f.x)<4.6&&Math.cos(f.yaw)>.974,
  runwayAligned:Math.abs(f.x)<=1.05&&Math.cos(f.yaw)>.990,runwayDistance:f.z-RUNWAY.parkFrom,
  pastParkBox:f.ground&&f.z<RUNWAY.parkTo};
}
export function flightStep(f,input,onMark=()=>{},boost=null){
 const before={x:f.x,y:f.y,z:f.z},oldGround=f.ground,brake=!!input.brake,gas=!!input.gas&&!brake;
 const {turn:control,lift}=scenarioFlightAxes(input,!oldGround,DT);
 const lo=f.ground?0:12,hi=30;
 const initial=oldGround?f.v:(boost?.normalSpeed(f.v)??f.v);
 const normal=clamp(initial+(gas?(f.ground?(initial<19?3.8:-1.7):8.2):f.ground?-1.7:-.9)*DT-(brake?(f.ground?21.5:13):0)*DT,lo,hi);
 f.v=normal+(boost?.step(DT,{allowed:f.y>6&&!oldGround,brake,normalSpeed:normal,ground:oldGround})??0);
 const want=control*(oldGround?.52*clamp(f.v/5):.62-.17*clamp((f.v-12)/18));
 f.turn=oldGround&&f.v<.03?0:move(f.turn,want,DT*(want*f.turn<0?2.55:control?1.62:2.49));
 f.yaw=angle(f.yaw-f.turn*DT);
 f.dy=oldGround?0:move(f.dy,lift*(lift<0?14.8:10.1),DT*(lift?29:30));
 const yHigh=f.y>=AIR_BOX.high&&f.dy>0;
 if(yHigh)f.dy=0;
 f.bank=move(f.bank,oldGround?0:-f.turn*.49,.66*DT);
 f.pitch=move(f.pitch,oldGround?0:.015*f.dy,.79*DT);
 const x=f.x-Math.sin(f.yaw)*f.v*DT,z=f.z-Math.cos(f.yaw)*f.v*DT;
 if(x<AIR_BOX.minX||x>AIR_BOX.maxX||z>AIR_BOX.far||z<AIR_BOX.near)return 'outside';
 const strip=insideStrip(x,z,f.yaw);
 if(oldGround&&!strip)return 'runway-exit';
 let y=oldGround?RUNWAY.y:Math.min(AIR_BOX.high,f.y+f.dy*DT);
 // Match physical altitude to repeated view extents without seeking x/z
 // or setting flight height to a station-derived value.
 const object=obstacle(x,y,z,f.yaw,f.pitch,f.bank);
 if(object)return object;
 if(!strip&&y<=V+.01&&Math.abs(x)<=runwaySlab[2]/2&&Math.abs(z+runwaySlab[1])<=runwaySlab[3]/2)return 'off-runway';
 if(y<.44)return 'water-contact';
 if(!oldGround&&strip&&y<=RUNWAY.y){
  if(f.v>22.6||Math.cos(f.yaw)<.969||f.dy< -5.9)return 'hard-landing';
  y=RUNWAY.y;f.ground=true;f.dy=0;f.pitch=0;f.bank=0;f.touchAt=z;
 }
 f.x=x;f.y=y;f.z=z;
 if(!oldGround)for(const [i,g]of airBeacons.entries()){
  if(f.rings[i]!==null)continue;
  const result=crossedBeacon(before,f,g);
  if(result!==null){f.rings[i]=result;onMark(i,result);}
 }
 f.park=f.ground&&f.z<=RUNWAY.parkFrom&&f.z>=RUNWAY.parkTo&&Math.abs(f.x)<RUNWAY.parkHalf&&
    Math.cos(f.yaw)>.992&&f.v<=.85;
 return f.park&&input.interact?'parked':null;
}
