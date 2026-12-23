// Original game presenter only: a view of the existing fictional cockpit.
// Values below describe its mesh and player camera, never a control system.
export const AIR_EYE=Object.freeze([0,2.037,-1.904]); // air-A local coordinates. Hero-D remains drawn.
export const AIR_LENS=Object.freeze({fov:65,near:.036,lead:21,pitch:-.092,maxBank:.061});
const clamp=(t,m)=>Math.max(-m,Math.min(m,t));
export function createAirView(){
 let view='chase';
 return {
  get view(){return view;},
  toggle(allowed){if(!allowed)return false;view=view==='cockpit'?'chase':'cockpit';return true;},
  reset(){view='chase';},
  sync(keep){if(!keep)view='chase';},
 };
}
export function flightHeading(yaw){
 if(!Number.isFinite(yaw))return null;
 return (((180-yaw*180/Math.PI)%360)+360)%360; // map's north is -Z, not a simulated magnetic bearing
}
export function airViewAim(aim,up,eye,actor,reduce,observation=null){
 const heading=actor.heading+(observation?.yaw||0),s=Math.sin(heading),c=Math.cos(heading);
 const elevation=observation?Math.tan(Math.atan(AIR_LENS.pitch)+(actor.pitch||0)+(observation.pitch||0)):AIR_LENS.pitch;
 const lean=reduce?0:clamp((actor.roll||0)*.18,AIR_LENS.maxBank);
 aim.set(eye.x+s*AIR_LENS.lead,eye.y+AIR_LENS.lead*elevation,eye.z+c*AIR_LENS.lead);
 up.set(c*Math.sin(lean),Math.cos(lean),-s*Math.sin(lean));
 return lean;
}
