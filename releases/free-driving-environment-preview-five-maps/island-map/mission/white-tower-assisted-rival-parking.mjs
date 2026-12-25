// Only the original fictional three-circle, 660-step assisted cinematic.
// The same existing rival has one authored scene pose; no extra object,
// input override, free-flight control, pursuit timing, or qualification.
import {Curve,CurvePath,CubicBezierCurve3,LineCurve3,Vector3} from 'three';
import {airfield49 as strip} from './relief/airfield-apron-r49.mjs';
const P=(x,y,z)=>new Vector3(x,y,z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clock=u=>{
 u=Math.max(0,Math.min(1,u));
 const f=.035;return u<=1-f?u/(1-f/2):1-(1-u)**2/(2*f*(1-f/2));
};
export function whiteTowerAssistedRivalParking(position,heading){
 const at=position.clone(),d=at.z<strip.z?1:-1;
 // Same existing physical slab and lowest stock game tyre (.006096u).
 const y=strip.deck-.006096,park=P(strip.x,y,strip.z-18.8*d);
 const align=P(strip.x,25,strip.z-55*d),touch=P(strip.x,y,strip.z-25*d);
 const toward=Math.atan2(align.x-at.x,align.z-at.z),delta=wrap(toward-heading),sign=Math.sign(delta),r=24;
 // A continuous authored curve from the actual old pose and its tangent,
 // not a second aircraft, hidden visual offset, or game control simulation.
 const turn=new class extends Curve{
  getPoint(t,v=new Vector3()){
   const a=heading+delta*t;
   return v.set(at.x+sign*r*(Math.cos(heading)-Math.cos(a)),at.y,at.z+sign*r*(Math.sin(a)-Math.sin(heading)));
  }
 };
 const begin=turn.getPoint(1),lead=Math.min(90,Math.max(20,begin.distanceTo(align)*.18)),path=new CurvePath();
 if(Math.abs(delta)>1e-7)path.add(turn);
 path.add(new CubicBezierCurve3(begin,P(begin.x+Math.sin(toward)*lead,begin.y,begin.z+Math.cos(toward)*lead),P(strip.x,25,strip.z-100*d),align));
 path.add(new CubicBezierCurve3(align,P(strip.x,25,strip.z-42*d),P(strip.x,y,strip.z-29*d),touch));
 path.add(new LineCurve3(touch,park));
 return {
  getPointAt(u){return path.getPoint(clock(u));},
  getTangentAt(u){
   if(u<=0)return P(Math.sin(heading),0,Math.cos(heading));
   if(u>=1)return P(0,0,d);
   return path.getTangent(Math.min(clock(u),1-1e-8));
  }
 };
}
