const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const toward=(v,g,d)=>v+clamp(g-v,-d,d),rad=h=>Math.atan2(Math.sin(h),Math.cos(h));
export const MOTO_SCALE=.66;
export const MOTO_FRONT= .785*MOTO_SCALE, MOTO_REAR=.800*MOTO_SCALE;
export const MOTO_AXIS=MOTO_FRONT+MOTO_REAR;
export const MOTO_SPEED_KMH=3.6/MOTO_SCALE;
export const MOTO_SHAPE=Object.freeze({w:.522*MOTO_SCALE,l:.858,pads:[[0,MOTO_FRONT],[0,-MOTO_REAR]],grade:.306});
// Original tire meshes at individual wheel pivots, including tread:
// front R=.34267m; rear R=.36592m. Inner rim parts never define the contact.
export const MOTO_RADII=Object.freeze([.342667*MOTO_SCALE,.365916*MOTO_SCALE]);
// Unified displayed wheel phase for the existing game model and exact
// mesh-contact probes. The old signed path remains the rear-axle arc;
// mechanical practice / historical frames may still use their old travel.
export function motoWheelDistance(p,index){
 const w=p?.wheelTravel?.[index];
 return Number.isFinite(w)?w:Number.isFinite(p?.signedTravel)?p.signedTravel:Number.isFinite(p?.travel)?p.travel:0;
}
export const motoWheelAngle=(p,index)=>-motoWheelDistance(p,index)/MOTO_RADII[index];
const AXLE_YS=Object.freeze([.348*MOTO_SCALE,.371*MOTO_SCALE]);
const TREADS=Object.freeze([.10252*MOTO_SCALE,.12656*MOTO_SCALE]);
const turnReference=(p,d,w)=>{
 const a=d*Math.tan(w)/MOTO_AXIS,h=rad(p.h+a),mid=p.h+a*.5,f=Math.abs(a)<1e-9?1:2*Math.sin(a*.5)/a;
 return {x:p.x-MOTO_REAR*Math.sin(p.h)+Math.sin(mid)*d*f+MOTO_REAR*Math.sin(h),
  z:p.z-MOTO_REAR*Math.cos(p.h)+Math.cos(mid)*d*f+MOTO_REAR*Math.cos(h),h};
};
// A conservative approximation to the original tread cross section, not
// a new collider. Both axle heights are fit to the two measured road contacts.
export function motoVisualFit({front,back,lean,wheel}){
 const r=lean??0,c=Math.cos(r),s=Math.sin(r);
 const frontR=Math.hypot(c,s*Math.sin(wheel??0))*MOTO_RADII[0]+Math.abs(s*Math.cos(wheel??0))*TREADS[0]*.42;
 const backR=c*MOTO_RADII[1]+Math.abs(s)*TREADS[1]*.42;
 const a=front+frontR-c*AXLE_YS[0],b=back+backR-c*AXLE_YS[1];
 return {y:(a*MOTO_REAR+b*MOTO_FRONT)/MOTO_AXIS,pitch:Math.atan2(a-b,MOTO_AXIS)};
}
export function createWorldMoto(seed,contact){
 if(![seed.x,seed.z,seed.h,seed.y].every(Number.isFinite)||typeof contact!=='function')throw Error('moto world requires actual finite pose/contacts');
 const p={...seed,h:rad(seed.h),speed:0,wheel:0,roll:0,pitch:0,blocked:null,stalled:null,walking:false,
  front:seed.y,back:seed.y,visualY:seed.y,travel:0,signedTravel:0};
 let nudge=0,steer=0,heldHit=null,frontTravel=0;
 const probe=o=>contact({...o,y:p.y,roll:p.roll});
 function apply(q){
  p.y=q.y;p.front=q.front;p.back=q.back;
  const fit=motoVisualFit({...p,lean:p.roll});p.visualY=fit.y;p.pitch=fit.pitch;
 }
 const at=probe(p);
 if(at.id)throw Error('moto world spawn obstructed: '+at.id);
 apply(at);
 const resetInputs=()=>{nudge=0;steer=0;};
 return {read:()=>({...p}),readWheelTravel:()=>[frontTravel,p.signedTravel],release:resetInputs,releaseParkingChord(){nudge=0;},step(input,dt,{interact=false,health=100}={}){
  if(!(dt>0)||dt>1/30)throw RangeError('moto fixed step required');
  p.blocked=null;p.walking=false;
  if(p.stalled){
   p.roll=toward(p.roll,0,2.9*dt);apply(p);
   if(!interact)return null;
   p.stalled=null;resetInputs();return {type:'restarted'};
  }
  const v=p.speed,fast=Math.abs(v);
  const drive=!input.brake&&!!input.gas;
  // X is never a discrete pose change. Brake+X is a deliberate slow
  // parking maneuver, available only after a settled brake-only step.
  if(input.reverse&&input.brake&&!input.gas&&v<=.042)nudge++;else nudge=0;
  const parking=nudge>21;
  p.walking=parking;
  const max=2.88*(health<45?.68+.32*health/45:1);
  const desire=parking?-.43:input.brake?0:drive?max:0;
  const rate=parking?1.25:input.brake?3.72:drive?2.70:1.54+.46*fast;
  p.speed=toward(v,desire,rate*dt);
  const delta=Number(!!input.left)-Number(!!input.right);
  steer=toward(steer,delta,(delta===0?7.4:4.9)*dt);
  const angle=Math.min(.585-.08*Math.min(1,fast/2.88),Math.atan(3.20*MOTO_AXIS/Math.max(.15,fast*fast)));
  p.wheel=toward(p.wheel,steer*angle,(fast<.45?4.7:3.5)*dt);
  const dist=(v+p.speed)*.5*dt;let traveled=0,event=null;
  const n=Math.ceil(Math.abs(dist)/.022);
  for(let i=0;i<n;i++){
   const dd=dist/n,theNext=turnReference(p,dd,p.wheel),test=probe(theNext);
   if(!test.id){Object.assign(p,theNext);apply(test);traveled+=dd;continue;}
   let x=0,y=1;
   for(let j=0;j<12;j++){const u=(x+y)*.5;if(probe(turnReference(p,dd*u,p.wheel)).id)y=u;else x=u;}
   if(x>2e-5){const end=turnReference(p,dd*x,p.wheel),land=probe(end);Object.assign(p,end);apply(land);traveled+=dd*x;}
   p.blocked=test.id;
   if(heldHit!==test.id&&!['rival-body','no-wheel-support','grade-break'].includes(test.id)&&Math.abs(p.speed)>.75){
    p.stalled=heldHit=test.id;event={type:'hard-hit',id:test.id};
   }
   p.speed=0;break;
  }
  if(traveled&&!p.blocked)heldHit=null;
  p.travel+=Math.abs(traveled);p.signedTravel+=traveled;
  // turnReference already advances the *rear* axle along each accepted
  // signed arc. A turned front axle travels its own longer arc along its
  // heading. Only accumulate accepted motion (including partial stops
  // and backwards parking); neither steering in place nor a rejected pose
  // contributes. This is a visual path measure, not a drive force.
  frontTravel+=traveled/Math.cos(p.wheel);
  // Opposite of fixed side-slip: body roll uses actual forward arc and
  // signed lateral acceleration, laid over front/back contact heights.
  const moving=traveled>0?p.speed:0;
  const turn=Math.tan(p.wheel)/MOTO_AXIS;
  const centerLoad=moving*moving*turn;
  const gWorld=9.81*MOTO_SCALE;
  const bank=clamp(Math.atan2(centerLoad,gWorld),-.36,.36)*clamp((moving-.45)/.85,0,1);
  p.roll=toward(p.roll,bank,dt*(p.blocked?3.2:1.86));
  apply(p);
  return event;
 }};
}
