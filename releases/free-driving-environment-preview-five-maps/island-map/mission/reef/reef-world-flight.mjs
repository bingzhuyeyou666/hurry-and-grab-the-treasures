import {gameNoseMotion,clearGameNose,commitGameNoseTravel} from '../game-nose-motion.mjs';
export const canBoostReefCraft=p=>!!p&&!p.onDeck&&p.y>REEF_STRIP.floor+4.55;
import {keyboardFlightAxes,keyboardBank} from '../keyboard-led-flight.mjs'
import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
import {LEFT_WING_BOUNDARY} from '../air-a-wing-boundary.mjs'
import {firstReefAirWaterShellContact} from './air-water-shell.mjs';
// In-game lagoon flight, no spline forces or automatic course/landing.
import {DT,V,clamp,ease,point,bedAt,rings,deck} from './routes.mjs'
const step=(x,y,b)=>x+clamp(y-x,-b,b);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const REEF_STRIP=Object.freeze({floor:V,highZ:80.78,lowZ:.28,parkA:8.5,parkB:16.5,parkHalf:1.62,ceiling:81.5});
const width=z=>10.65+(3.85-10.65)*ease((12-z)/12);
const ring=id=>rings.map((q,i)=>{
 const p=point(id,q.s,q.lane);
 return {...p,i,id,gameY:p.y+1.11,shape:id==='airReef'?'circle':'diamond'};
});
export const reefGates=Object.freeze({airReef:ring('airReef'),airCape:ring('airCape')});
const tyres=[[-.84,.57],[.84,.57],[0,-2.10]];
const shell=[[0,0],[-4.72,1.11],[4.72,1.11],[0,4.01],[0,-4.86],[-2.83,-.44],[2.83,-.44]];
function sample(x,z,yaw,points){
 const sy=Math.sin(yaw),cy=Math.cos(yaw);
 return points.map(([side,fore])=>({x:x+side*cy+fore*sy,z:z+fore*cy-side*sy}));
}
export function startReefCraft(){
 const q=point('airReef',-278);
 return {x:q.x,y:q.y,z:q.z,yaw:q.yaw,v:21,dy:0,turn:0,bank:0,pitch:0,onDeck:false,parked:false,witness:[null,null,null],confirmed:null};
}
function crosses(a,b,g){
 const side=(p)=>-(p.x-g.x)*Math.sin(g.yaw)-(p.z-g.z)*Math.cos(g.yaw);
 const x0=side(a),x1=side(b);if(!(x0<0&&x1>=0))return null;
 const u=-x0/(x1-x0),x=a.x+(b.x-a.x)*u-g.x,z=a.z+(b.z-a.z)*u-g.z;
 const l=x*Math.cos(g.yaw)-z*Math.sin(g.yaw),y=a.y+(b.y-a.y)*u+1.11-g.gameY;
 const d=g.shape==='diamond'?(Math.abs(l)/4.10+Math.abs(y)/4.7):Math.hypot(l/4.10,y/4.7);
 return d<=1?d:null;
}
export function reefFlightRead(p,prefer){
 const ix=p.witness.findIndex(a=>a===null),id=p.confirmed??prefer;
 const a=ix<0?{x:0,y:V,z:REEF_STRIP.parkB}:reefGates[id][ix],ang=wrap(Math.atan2(-(a.x-p.x),-(a.z-p.z))-p.yaw);
 return {index:ix,group:id,angle:ang,heading:(Math.round(-p.yaw*180/Math.PI)+360)%360,height:p.y,desiredY:a.y,
  ground:p.onDeck,park:p.parked,near:p.z<96,brakeSpace:p.v*p.v/(2*15.2),remaining:p.z-REEF_STRIP.parkB};
}
// Use the actual first runway triangle group from the shared visible deck.
// Its taper is piecewise linear, not the smoothed tyre-qualification width.
const pavement=(()=>{
 const mesh=deck(),vertices=new Map();
 for(const i of mesh.groups.find(g=>g.id==='runway').idx){
  const [x,y,z]=mesh.position.subarray(i*3,i*3+3),prior=vertices.get(z);
  if(!prior||Math.abs(x)>prior.half)vertices.set(z,{z,half:Math.abs(x),y});
 }
 return [...vertices.values()].sort((a,b)=>a.z-b.z);
})();
export function reefWingMayContact({x,y,z}){
 return y<=V+6.8&&Math.abs(x)<=pavement.at(-1).half+6.8&&z>=pavement[0].z-6.8&&z<=pavement.at(-1).z+6.8;
}
function pavedSurface(x,z){
 if(z<pavement[0].z||z>pavement.at(-1).z)return -Infinity;
 let lo=0,hi=pavement.length-1;
 while(hi-lo>1){const n=(lo+hi)>>1;if(z<pavement[n].z)hi=n;else lo=n;}
 const a=pavement[lo],b=pavement[hi],u=(z-a.z)/(b.z-a.z),half=a.half+(b.half-a.half)*u;
 return Math.abs(x)<=half?a.y+(b.y-a.y)*u:-Infinity;
}
export function reefWingPavementClearance(p){
 if(!reefWingMayContact(p))return null;
 const c=Math.cos(p.bank),s=Math.sin(p.bank),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
 let nearest=null;
 for(const [l,h,u] of LEFT_WING_BOUNDARY)for(const side of [-1,1]){
  // World geometry follows the model's exact YXZ attitude, not the camera.
  const x0=side*l*c-h*s,y0=side*l*s+h*c,z0=y0*sp+u*cp;
  const x=p.x+x0*cy+z0*sy,z=p.z-x0*sy+z0*cy,y=p.y+y0*cp-u*sp;
  const surface=pavedSurface(x,z),depth=y-surface;
  if(Number.isFinite(depth)&&(!nearest||depth<nearest.depth))nearest={x,y,z,surface,depth};
 }
 return nearest;
}
function firstWingPavementContact(old,next){
 if((reefWingPavementClearance(next)?.depth??Infinity)>0)return null;
 const pose=t=>({x:old.x+(next.x-old.x)*t,y:old.y+(next.y-old.y)*t,z:old.z+(next.z-old.z)*t,
  yaw:wrap(old.yaw+wrap(next.yaw-old.yaw)*t),bank:old.bank+(next.bank-old.bank)*t,pitch:old.pitch+(next.pitch-old.pitch)*t});
 if((reefWingPavementClearance(old)?.depth??Infinity)<=0)return pose(0);
 let lo=0,hi=1;
 for(let j=0;j<13;j++){
  const t=(lo+hi)*.5;
  if((reefWingPavementClearance(pose(t))?.depth??Infinity)<=0)hi=t;else lo=t;
 }
 return pose(hi);
}

export function moveReefCraft(p,input,award,boost=null){
 if(!Number.isFinite(p.x+p.y+p.z+p.v))return 'invalid';
 const kb=input.airControlMode==='keyboard'&&!p.onDeck;
 const {gas,brake,interact}=input,axes=kb?keyboardFlightAxes(input,true,DT):scenarioFlightAxes(input,!p.onDeck,DT),{turn:steer,lift:vert,roll}=axes,old={...p};let nose=null;
 if(p.onDeck)clearGameNose(p);
 const powered=gas&&!brake;
 if(p.onDeck){
  const cap=11.2;p.v=clamp(p.v+(brake?-15.2:powered?9.8:-2.75)*DT,0,cap);
  const authority=clamp(p.v/2.9)*(.95-.40*clamp(p.v/cap));
  p.turn=step(p.turn,steer*authority,DT*(steer?3.10:4.0));
  p.dy=0;
 }else{
  const initial=boost?.normalSpeed(p.v)??p.v;
  const normal=clamp(initial+(brake?-13.4:powered?9.0:-.69)*DT,12.75,32);
  p.v=normal+(boost?.step(DT,{allowed:p.y>REEF_STRIP.floor+4.55,brake,normalSpeed:normal,ground:false,held:kb&&input.airBoostHeld===true})??0);
  const authority=.88+.21*(1-clamp(p.v/32))-(brake?.062:0);
  // This map's legacy response was faster; leave more fine heading authority on approach.
  const room=kb?clamp((p.y-V-3)/15):0;
  p.turn=step(p.turn,steer*authority*(1+.25*room)*(axes.turnScale??1),DT*(steer?3.18:4.35)*(1+room*(steer?.32:.15))*(axes.turnScale??1));
  const desired=kb?vert*(vert<0?9.35:7.25):vert>0?7.25:vert<0?-9.35:0;
  nose=kb?gameNoseMotion(p,axes,DT,p.v,7.25,9.35):null;
  p.dy=nose?.vertical??step(p.dy,desired,DT*(vert?10.6:14.2));
 }
 const k=p.v>.083?p.turn:0;
 const middle=wrap(p.yaw-k*DT*.5);
 const forward=nose?.horizontal??p.v;p.yaw=wrap(p.yaw-k*DT);p.x-=Math.sin(middle)*forward*DT;p.z-=Math.cos(middle)*forward*DT;p.y+=p.dy*DT;
 p.bank=step(p.bank,p.onDeck?0:kb?keyboardBank(-k*.27,-roll):-k*.28,DT*(kb?2.36:1.21));
 p.pitch=nose?.pitch??step(p.pitch,p.onDeck?0:clamp(p.dy/(p.v+5)*.59,-.18,.16),DT*.94);
 if(!p.onDeck){
  // Passing the route station outside the aperture can advance the
  // guide, but a manual re-approach may still earn the unchanged ring.
  for(let i=0;i<rings.length;i++)if(p.witness[i]===null||p.witness[i]===false){
   const crossed=Object.keys(reefGates).map(key=>[key,crosses(old,p,reefGates[key][i])]).filter(a=>a[1]!==null).sort((a,b)=>a[1]-b[1]);
   if(crossed.length){
    const id=crossed[0][0];p.witness[i]=id;if(!p.confirmed)p.confirmed=id;
    award(i,id);
   }else if(p.witness[i]===null&&p.z< -rings[i].s-17){p.witness[i]=false;award(i,false);}
  }
 }
 if(p.z>343||p.z< -9||Math.abs(p.x)>105||p.y>REEF_STRIP.ceiling)return 'air-limit';
 const fits=sample(p.x,p.z,p.yaw,tyres).every(q=>q.z>=REEF_STRIP.lowZ&&q.z<=REEF_STRIP.highZ&&Math.abs(q.x)<width(q.z)-.08);
 if(!fits&&p.y<=V+.007&&sample(p.x,p.z,p.yaw,shell).some(q=>q.z>=REEF_STRIP.lowZ&&q.z<=REEF_STRIP.highZ&&Math.abs(q.x)<=width(q.z)))return 'runway-edge';
 // Existing runway-edge, air-limit, shoreline and parking rules remain.
 // If the visible outer wing touches the paved strip, stop at that pose
 // before accepting an otherwise legal wheel touchdown.
 if(!p.onDeck||fits){
  const contact=firstWingPavementContact(old,p);
  if(contact){Object.assign(p,contact);return 'wing-touch';}
 }
 if(p.onDeck){
  if(!fits)return 'left-runway';
  p.y=V+.006;p.dy=0;
 }else if(fits&&p.y<=V+.007){
  if(Math.cos(p.yaw)<.881||p.dy<-5.10||p.v>26.0)
   return 'rough-touchdown';
  p.y=V+.006;p.onDeck=true;p.dy=0;p.turn=0;
 }else{
  const waterHit=firstReefAirWaterShellContact(old,p);
  if(waterHit){Object.assign(p,waterHit.pose);return 'water-contact';}
  if(p.y<.19)return 'water-contact';
  for(const q of sample(p.x,p.z,p.yaw,shell))if(p.y<Math.max(0,bedAt(q.x,-q.z))+.18)return 'shore-contact';
 }
 commitGameNoseTravel(p,nose,old,DT);
 p.parked=p.onDeck&&Math.abs(p.x)<=REEF_STRIP.parkHalf&&p.z>=REEF_STRIP.parkA&&p.z<=REEF_STRIP.parkB&&Math.cos(p.yaw)>.982&&p.v<=.12;
 // A fresh dismount request is not permission to interrupt an intentional
 // new take-away command inside the nearly stationary parking tolerance.
 return p.parked&&interact&&!gas?'parked':null;
}
