export const canBoostReefCraft=p=>!!p&&!p.onDeck&&p.y>REEF_STRIP.floor+4.55;
import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
// In-game lagoon flight, no spline forces or automatic course/landing.
import {DT,V,clamp,ease,point,bedAt,rings} from './routes.mjs'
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
export function moveReefCraft(p,input,award,boost=null){
 if(!Number.isFinite(p.x+p.y+p.z+p.v))return 'invalid';
 const {gas,brake,interact}=input,{turn:steer,lift:vert}=scenarioFlightAxes(input,!p.onDeck,DT),old={...p};
 const powered=gas&&!brake;
 if(p.onDeck){
  const cap=11.2;p.v=clamp(p.v+(brake?-15.2:powered?9.8:-2.75)*DT,0,cap);
  const authority=clamp(p.v/2.9)*(.95-.40*clamp(p.v/cap));
  p.turn=step(p.turn,steer*authority,DT*(steer?3.10:4.0));
  p.dy=0;
 }else{
  const initial=boost?.normalSpeed(p.v)??p.v;
  const normal=clamp(initial+(brake?-13.4:powered?9.0:-.69)*DT,12.75,32);
  p.v=normal+(boost?.step(DT,{allowed:p.y>REEF_STRIP.floor+4.55,brake,normalSpeed:normal,ground:false})??0);
  const authority=.88+.21*(1-clamp(p.v/32))-(brake?.062:0);
  p.turn=step(p.turn,steer*authority,DT*(steer?3.18:4.35));
  const desired=vert>0?7.25:vert<0?-9.35:0;
  p.dy=step(p.dy,desired,DT*(vert?10.6:14.2));
 }
 const k=p.v>.083?p.turn:0;
 const middle=wrap(p.yaw-k*DT*.5);
 p.yaw=wrap(p.yaw-k*DT);p.x-=Math.sin(middle)*p.v*DT;p.z-=Math.cos(middle)*p.v*DT;p.y+=p.dy*DT;
 p.bank=step(p.bank,p.onDeck?0:-k*.28,DT*1.21);
 p.pitch=step(p.pitch,p.onDeck?0:clamp(p.dy/(p.v+5)*.59,-.18,.16),DT*.94);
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
 if(p.onDeck){
  if(!fits)return 'left-runway';
  p.y=V+.006;p.dy=0;
 }else if(fits&&p.y<=V+.007){
  if(Math.cos(p.yaw)<.881||p.dy<-5.10||p.v>26.0)
   return 'rough-touchdown';
  p.y=V+.006;p.onDeck=true;p.dy=0;p.turn=0;
 }else{
  if(p.y<.19)return 'water-contact';
  for(const q of sample(p.x,p.z,p.yaw,shell))if(p.y<Math.max(0,bedAt(q.x,-q.z))+.18)return 'shore-contact';
 }
 p.parked=p.onDeck&&Math.abs(p.x)<=REEF_STRIP.parkHalf&&p.z>=REEF_STRIP.parkA&&p.z<=REEF_STRIP.parkB&&Math.cos(p.yaw)>.982&&p.v<=.12;
 return p.parked&&interact?'parked':null;
}
