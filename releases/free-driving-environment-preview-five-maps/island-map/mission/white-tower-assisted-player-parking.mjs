// The original, explicitly assisted White Tower third-loop game scene.
// The same visible stop is now the actual animated actor position. This
// is scene animation, not autonomous free flight or a real aircraft model.
import {CurvePath,CubicBezierCurve3,LineCurve3,Vector3} from 'three';
import {airfield49 as strip} from './relief/airfield-apron-r49.mjs';
import {STOP_Y,STAGING_TAXI} from './apron.js';
const P=(x,y,z)=>new Vector3(x,y,z),cap=(x,a,b)=>Math.min(b,Math.max(a,x));
const clock=u=>{
 u=cap(u,0,1);const f=.085;
 return u<=1-f?u/(1-f/2):1-(1-u)**2/(2*f*(1-f/2));
};
export function whiteTowerAssistedPlayerParking(position,heading,nodeZ){
 const start=position.clone(),d=start.z>nodeZ?-1:1,y=STOP_Y;
 // Preserve the old visible seat and waiting-foot geometry. The existing
 // wheel gap is a separate asset/animation debt; lowering that seat adds
 // real skin penetration, so do not claim a new physical gear support.
 const park=P(strip.x,y,nodeZ+d*STAGING_TAXI);
 // Entry-from-the-north tail clearance is governed by the actual raised road
 // face; end the authored approach further along the existing clear slab.
 const settle=P(strip.x,y,park.z-d*(d<0?.20:.75));
 const align=P(strip.x,8.6,park.z-d*16.25);
 const room=Math.abs(start.z-align.z),lead=cap(room*.32,1,10),join=cap(room*.25,1,6);
 const path=new CurvePath();
 path.add(new CubicBezierCurve3(start,P(start.x+Math.sin(heading)*lead,start.y,start.z+Math.cos(heading)*lead),
  P(strip.x,align.y+1.9*join/6,align.z-d*join),align));
 path.add(new CubicBezierCurve3(align,P(strip.x,align.y-1.9,align.z+d*6),P(strip.x,y,settle.z-d*.34),settle));
 path.add(new LineCurve3(settle,park));
 return {
  getPointAt(u){return path.getPoint(clock(u));},
  getTangentAt(u){
   if(u<=0)return P(Math.sin(heading),0,Math.cos(heading));
   if(u>=1)return P(0,0,d);
   return path.getTangent(Math.min(clock(u),1-1e-8));
  }
 };
}
