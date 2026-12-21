// Camera-only. These are metres in the original road-moto and Hero-D geometry,
// not a chase point attached to the steering input or an invisible vehicle.
export const BIKE_EYE=Object.freeze([0,1.637,-.060]);
export const BIKE_LENS=Object.freeze({fov:75,near:.028,lead:5.8,pitch:-.37});
export function createBikeView(){
 let view='chase';
 return {
  get view(){return view;},
  toggle(allowed){if(!allowed)return false;view=view==='rider'?'chase':'rider';return true;},
  reset(){view='chase';},
  sync(keep){if(!keep)view='chase';},
 };
}
export function bikeEyes(eye,aim,actor,bikeScale=.66,point=BIKE_EYE){
 // The external mesh and wrists still lean as in ordinary riding. The head
 // floats level to the road heading; the stock chase view is not filtered.
 const s=Math.sin(actor.heading),c=Math.cos(actor.heading);
 const nx=point[0]*bikeScale,fwd=-point[2]*bikeScale;
 const x=actor.p.x-c*nx+s*fwd,y=actor.p.y+point[1]*bikeScale,z=actor.p.z+s*nx+c*fwd;
 eye.set(x,y,z);
 aim.set(x+s*BIKE_LENS.lead,y+BIKE_LENS.lead*BIKE_LENS.pitch,z+c*BIKE_LENS.lead);
}

// Preserve calm motion for small changes. A genuine sustained turn must
// not leave the forward path stuck at the edge of the chase view. Smoothly
// increase correction only with accumulated actual heading error, never
// with the buttons held. The remaining camera easing still applies.
export function reducedBikeFollowYaw(previous,heading,dt){
 const error=Math.atan2(Math.sin(heading-previous),Math.cos(heading-previous));
 const need=Math.max(0,Math.min(1,(Math.abs(error)-.085)/.22));
 const rate=.88+.57*need*need*(3-2*need);
 return previous+Math.sign(error)*Math.min(Math.abs(error),Math.max(0,dt)*rate);
}
