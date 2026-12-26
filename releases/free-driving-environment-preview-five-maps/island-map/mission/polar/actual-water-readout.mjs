// Only the Polar mounted game's display data. The normal step measures
// actual ground displacement including current. Once an actual collision
// has occurred, use the player's live Rapier body's planar velocity.
export function polarDisplayedGroundSpeed(r){
 if(!r.polarSki)return undefined;
 const v=r.physicalRecovery?.contact&&r.body?.linvel();
 const speed=v?Math.hypot(v.x,v.z):r.polarSki.groundSpeed;
 return Number.isFinite(speed)&&speed>=0?speed:undefined;
}
// The genuine target identity belongs to the original scanner. Do not
// expose the visible hull coordinates as a guide before that confirmation.
// The render fleet already draws the prepared physical hull before contact.
export function polarKnownTargetReadout({identified,own,visibleTarget}){
 if(!identified||![own?.x,own?.z,visibleTarget?.x,visibleTarget?.s].every(Number.isFinite))
  return {objectiveDistance:null,bearing:null};
 const dx=visibleTarget.x-own.x,forward=visibleTarget.s+own.z;
 const bearing=Number.isFinite(own.yaw)?Math.atan2(-dx,forward)-own.yaw:null;
 return {objectiveDistance:Math.hypot(dx,forward),
  bearing:bearing===null?null:Math.atan2(Math.sin(bearing),Math.cos(bearing))};
}
