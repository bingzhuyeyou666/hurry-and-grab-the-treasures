/* Optional, unscored game practice. Coordinates and response describe this
 * game's original White Tower asset, not any real aircraft or runway. */
import {airfield49 as strip} from './relief/airfield-apron-r49.mjs';
import {AIR_AREA,createWorldAirControl,signedAngle} from './islands-free-air-controls.mjs';
import {IslandsFlightPractice} from './islands-flight-practice.mjs';
import {manualParkRead} from './islands-apron-parking.mjs';
import {canConfirmManualPark} from './handoff-input.mjs';
const DT=1/60,cap=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const approach=(v,t,step)=>v+cap(t-v,-step,step);
const yawAxis=h=>Math.acos(cap(Math.abs(Math.cos(h)),0,1));
// Lowest rendered rubber from air-A.glb (LandingGear) at fleet scale .78.
// The conservative footprint pad also covers the outermost tire width.
export const WHITE_TOWER_WHEELS=Object.freeze([
 Object.freeze([-.8346,.006096,.5538]),Object.freeze([0,.006096,-2.106]),Object.freeze([.8346,.006096,.5538])
]);
const pad=.097;
export function whiteTowerDeck(x,z,margin=0){
 return Math.abs(x-strip.x)<=strip.hw-margin&&Math.abs(z-strip.z)<=strip.halfLength-margin;
}
function wheelLocal(p){
 // Renderer order is YXZ; the original model nose points along local -Z.
 const cy=Math.cos(p.h+Math.PI),sy=Math.sin(p.h+Math.PI),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),
  cr=Math.cos(p.bank),sr=Math.sin(p.bank);
 return WHITE_TOWER_WHEELS.map(([x,y,z])=>{
  const a=x*cr-y*sr,b=x*sr+y*cr,r=b*cp-z*sp,t=b*sp+z*cp;
  return [p.x+a*cy+t*sy,r,p.z-a*sy+t*cy];
 });
}
export function whiteTowerSupport(p,ground){
 return wheelLocal(p).map(([x,y,z])=>{
  const paved=whiteTowerDeck(x,z,pad),yGround=ground(x,z),floor=paved?Math.max(strip.deck,yGround):yGround;
  return {x,z,floor,localY:y,gap:p.y+y-floor,paved};
 });
}
const sample=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
 h:a.h+signedAngle(b.h,a.h)*t,pitch:a.pitch+(b.pitch-a.pitch)*t,bank:a.bank+(b.bank-a.bank)*t,
 speed:a.speed+(b.speed-a.speed)*t,verticalSpeed:b.verticalSpeed,verticalActual:b.verticalActual,horizontalActual:b.horizontalActual});
export function whiteTowerShellSweep(from,to,shell){
 if(!shell)return null;
 const start=shell.query(from);
 if(start)return {pose:from,fraction:0,witness:start};
 // Sweep bounded substeps over the requested fixed-step movement and
 // locate the earliest sampled physical shell crossing by refinement.
 let lo=0,hi=null,witness=null;
 for(const t of [.25,.5,.75,1]){
  const q=shell.query(sample(from,to,t));
  if(q){hi=t;witness=q;break;}lo=t;
 }
 if(hi===null)return null;
 for(let i=0;i<18;i++){
  const t=(lo+hi)/2,q=shell.query(sample(from,to,t));
  if(q){hi=t;witness=q;}else lo=t;
 }
 return {pose:sample(from,to,hi),fraction:hi,witness};
}
export function whiteTowerContact(from,to,ground,shell=null){
 const shellHit=whiteTowerShellSweep(from,to,shell);
 const reject=hit=>({pose:hit.pose,wheels:whiteTowerSupport(hit.pose,ground),accepted:false,why:'body-contact',witness:hit.witness});
 const end=whiteTowerSupport(to,ground);
 if(!end.some(w=>w.gap<=0))return shellHit?reject(shellHit):null;
 // Sweep the actual tire crossings; this only locates contact within the
 // already requested fixed-step movement, and never writes a new route or heading.
 let lo=0,hi=1;
 if(!whiteTowerSupport(from,ground).some(w=>w.gap<=0))
  for(let j=0;j<18;j++){
   const t=(lo+hi)/2;
   if(whiteTowerSupport(sample(from,to,t),ground).some(w=>w.gap<=0))hi=t;else lo=t;
  }
 else hi=0;
 if(shellHit&&shellHit.fraction<=hi)return reject(shellHit);
 const pose=sample(from,to,hi),wheels=whiteTowerSupport(pose,ground);
 const allOn=wheels.every(w=>w.paved),fit=Math.max(...wheels.map(w=>w.gap))<=.40;
 const safe=allOn&&fit&&yawAxis(pose.h)<=.27&&Math.abs(pose.bank)<=.16&&Math.abs(pose.pitch)<=.19&&
  Number.isFinite(pose.verticalActual)&&pose.verticalActual>=-4.8&&pose.speed<=11;
 if(!safe)return {pose,wheels,accepted:false,why:!allOn?'off-strip':'too-hard'};
 // Remove only sub-step numerical penetration along the contact normal.
 pose.y+=Math.max(0,...wheels.map(w=>-w.gap));pose.verticalSpeed=0;
 return {pose,wheels:whiteTowerSupport(pose,ground),accepted:true};
}

export class IslandsManualLandingPractice extends IslandsFlightPractice{
 constructor(c={}){
  super(c);this.manualLandingDrill=true;this.parkingPractice=c.requirePark===true;
  this.runwayShell=c.runwayShell??null;
  this.sampleGround=(x,z)=>{
   const px=c.visualAirGround?.(x,z),py=this.terrain(x,z);
   const pavement=this.physicalGround.groundAt(x,z,3.30,.77,.25)?.y;
   return Math.max(py,Number.isFinite(px)?px:-3,Number.isFinite(pavement)?pavement:-3);
  };
 }
 go(mode=this.preferredAirMode){
  if(this.stage!=='ready')return false;
  const ground=this.sampleGround;
  const inFlat=(x,z)=>x>=70&&x<=1119&&z>=48&&z<=559;
  const low=(x,z)=>Math.max(-1.75,ground(x,z)-.35);
  const open={bottom:-2,low,inFlat,legal:(x,y,z)=>inFlat(x,z)&&y>=low(x,z)-1e-8&&y<=AIR_AREA.ceiling};
  const start={x:strip.x,z:strip.z+37,h:Math.PI,y:Math.max(8.25,ground(strip.x,strip.z+37)+2.7),speed:4.8};
  if(!open.legal(start.x,start.y,start.z))return false;
  this.island='A';this.manualState={phase:'approach',pose:null};this.manualGrounded=false;
  this.preferredAirMode=mode==='keyboard'?'keyboard':'legacy';
  this.flight=createWorldAirControl(start,open);
  this.setStage('air');this.publishManualPose(this.flight.read());
  return true;
 }
 publishManualPose(p){
  this.syncPilot(p);
  const s=this.manualState,parked=s.phase==='parked',manual={
   phase:s.phase,why:s.why,contact:s.contact??null,parked,speed:p.speed,headingMiss:yawAxis(p.h),
   runwayBearing:Math.atan2(strip.x-p.x,strip.z-p.z),offset:p.x-strip.x,
   wheelGaps:whiteTowerSupport(p,this.sampleGround).map(w=>w.gap),
   wheelDeck:whiteTowerSupport(p,this.sampleGround).map(w=>w.paved)};
  if(this.parkingPractice)manual.parking=manualParkRead(p,whiteTowerSupport(p,this.sampleGround),this.manualGrounded);
  this.flightSnapshot={pilot:p,gate:{x:strip.x,z:strip.z,alt:p.y,speed:p.speed,near:true,track:!this.manualGrounded&&manual.headingMiss<=.27,
   ready:parked,course:manual.runwayBearing,space:Math.hypot(p.x-strip.x,p.z-strip.z)},ret:'A',manual};
 }
 airTick(input){
  const s=this.manualState;
  if(!this.manualGrounded){
   const before=this.flight.read();
   const after=this.flight.step({...input,airControlMode:this.preferredAirMode,allowAirBoost:false,airBoostHeld:false},DT);
   const hit=whiteTowerContact(before,after,this.sampleGround,this.runwayShell);
   if(!hit){this.publishManualPose(after);return;}
   if(!hit.accepted){this.failManual(hit.pose,hit.why,hit.witness);return;}
   this.manualGrounded=true;s.phase='roll';s.pose=hit.pose;s.rollTicks=0;
   this.emit('training-touch',{x:s.pose.x,z:s.pose.z,speed:s.pose.speed});this.publishManualPose(s.pose);return;
  }
  const packet=input.airMousePrimary===true?input.readFlightPointer?.(DT):null;
  const mouseTurn=Number.isFinite(packet?.mouseSteer)?Math.max(-1,Math.min(1,packet.mouseSteer)):0;
  const p=s.pose,steering=input.airMousePrimary===true?mouseTurn:(+!!input.left)-(+!!input.right),brake=!!input.brake,
   speed=brake?Math.max(0,p.speed-5.6*DT):input.gas?(p.speed<=5?Math.min(5,p.speed+1.9*DT):Math.max(5,p.speed-.58*DT)):Math.max(0,p.speed-.58*DT);
  const yaw=steering*Math.min(p.speed/3.3,1)*.32*DT,mid=p.h+yaw*.5,d=(p.speed+speed)*.5*DT;
  const next={...p,speed,h:signedAngle(p.h+yaw,0),x:p.x+Math.sin(mid)*d,z:p.z+Math.cos(mid)*d,
   bank:approach(p.bank,0,.60*DT),pitch:approach(p.pitch,0,.60*DT),verticalActual:0,horizontalActual:d/DT};
  const support=whiteTowerSupport(next,this.sampleGround);
  if(!support.every(w=>w.paved)){this.failManual(p,'runway-edge');return;}
  // A supporting tire sets the vertical solution; roll/pitch settle at a finite
  // step. Position and heading are solely the player's longitudinal/turn input.
  next.y=Math.max(...support.map(w=>w.floor-w.localY));
  next.verticalActual=(next.y-p.y)/DT;
  const shellHit=whiteTowerShellSweep(p,next,this.runwayShell);
  if(shellHit){this.failManual(shellHit.pose,'body-contact',shellHit.witness);return;}
  s.rollTicks++;s.pose=next;
  const supports=whiteTowerSupport(next,this.sampleGround);
  const rest=s.rollTicks>=12&&canConfirmManualPark(input.airMousePrimary===true?{...input,left:steering>.015,right:steering<-.015}:input)&&next.speed===0&&supports.every(w=>w.gap<=.025);
  const parked=rest&&(this.parkingPractice?manualParkRead(next,supports,true).ready:brake||s.phase==='parked');
  if(parked&&s.phase!=='parked')this.emit('training-stopped',{x:next.x,z:next.z});
  s.phase=parked?'parked':'roll';this.publishManualPose(next);
  if(input.interact&&!this.previous.interact)this.requestAirLanding();
 }
 failManual(p,why,witness=null){
  if(witness)this.manualState.contact=witness;
  this.manualState.phase='failed';this.manualState.why=why;this.manualState.pose=p;this.publishManualPose(p);
  this.reason='training-'+why;this.setStage('lost');
 }
 requestAirLanding(){
  if(this.stage!=='air'||this.manualState?.phase!=='parked')return false;
  this.reason=this.parkingPractice?'practice-marked-parked':'practice-manual-stopped';this.setStage('won');return true;
 }
 report(){return {airDrill:true,manual:true,landed:this.reason==='practice-manual-stopped'||this.reason==='practice-marked-parked',phase:this.manualState?.phase,why:this.manualState?.why};}
}
