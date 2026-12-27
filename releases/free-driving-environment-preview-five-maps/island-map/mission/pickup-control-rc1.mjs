// Original Three Islands pickup, at the existing 60 Hz game step.
// Only accepted longitudinal/side commands; no steering aid, new surface or physics owner.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),approach=(v,to,n)=>v+clamp(to-v,-n,n);
export const PICKUP_REVERSE_STEPS=20;
export const PICKUP_REST_EPS=.025;
// A route reversal is a separate deliberate action from backwards travel.
// Reject just the request: never brake, queue it or alter a pedal to help.
export function pickupTurnGate(speed,gas){
 if(!Number.isFinite(speed)||Math.abs(speed)>PICKUP_REST_EPS)return 'moving';
 return gas?'release-gas':null;
}
export const newPickupControl=()=>({steer:0,reverseSteps:0,brakeHeld:false,holdStop:false});
export function resetPickupControl(s,keepBrake=false){
 s.steer=s.reverseSteps=0;
 if(!keepBrake||!s.holdStop)s.brakeHeld=s.holdStop=false;
}
export function commandPickup(s,{speed,cap,gas,brake,steer,dt,startLocked=false,escape=false,keepServiceBrake=false,serviceBrakeScale=1}){
 const rolling=clamp(Math.abs(speed)/cap,0,1);
 // A single brake depression started while moving forward owns a stop,
 // not a reverse. Releasing the brake rearms the original held reverse.
 // The existing deliberate dual-pedal / release-gas path stays separate.
 // In world driving, throttle lifted while the brake is down and the
 // pickup is still rolling forward also establishes a service stop.
 // Holding both all the way to rest keeps the deliberate reverse gesture.
 // Once owned, the service stop lasts until the brake pedal is released.
 // A new depression in actual free-world reverse motion is likewise a
 // service stop; a continued deliberately armed reverse hold is not new.
 // Keep the historic route-driven pedal and dual-pedal gesture unchanged.
 const newAsternStop=keepServiceBrake&&!s.brakeHeld&&speed<-PICKUP_REST_EPS;
 if(!brake||gas&&!keepServiceBrake)s.holdStop=false;
 else if((!s.brakeHeld||keepServiceBrake)&&!gas&&!startLocked&&(speed>PICKUP_REST_EPS||newAsternStop))s.holdStop=true;
 s.brakeHeld=!!brake;
 if(startLocked||gas||!brake||s.holdStop||speed>PICKUP_REST_EPS)s.reverseSteps=0;
 else s.reverseSteps=Math.min(PICKUP_REVERSE_STEPS+1,s.reverseSteps+1);
 let target,rate;
 if(startLocked){target=0;rate=brake?3.72:2.65;}
 else if(brake){
  const reverse=s.reverseSteps>PICKUP_REVERSE_STEPS;
  target=reverse?-.92:0;rate=3.72*(reverse?1:serviceBrakeScale);
 }else if(gas){target=cap;rate=2.65;}
 else{target=0;rate=2.65;}
 const next=approach(speed,target,rate*dt);
 const escapeSteer=escape&&!startLocked&&Math.abs(speed)<.16;
 const opposite=steer!==0&&Math.sign(steer)!==Math.sign(s.steer);
 const slew=steer===0?11:opposite?12:9-3.8*rolling;
 s.steer=escapeSteer?steer:approach(s.steer,steer,slew*dt);
 // An explicitly held brake keeps a settled pickup still laterally.
 // Pedal-free deliberate lane adjustment is an existing game assist; keep
 // it for the crate bypass, separately from the constrained restart escape.
 const licenseToMove=(!gas&&!brake)?1:clamp((Math.abs(next)-.055)/.29,0,1);
 const sideRate=startLocked?0:escapeSteer?.98*steer:s.steer*(.98-.13*rolling)*licenseToMove;
 return {speed:next,sideRate};
}
