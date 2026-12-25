// Fictional game movement, not an aviation system. Modern mouse travel sets
// a bounded actual scene attitude rather than a short-lived vertical stick.
// Map-specific speed envelopes/obstacle/qualification rules remain outside.
const controls=new WeakMap();
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x)),toward=(a,b,d)=>a+clamp(b-a,-d,d);
export const GAME_NOSE_LIMIT=1.27; // intentionally broad, below vertical singularity
export function clearGameNose(actor){controls.delete(actor);}
export function gameNoseMotion(actor,axes,dt,speed,upCap,downCap){
 if(!axes||axes.explicitLift&&!axes.levelHeld){controls.delete(actor);return null;}
 let s=controls.get(actor);
 const delta=axes.pitchCaptured?axes.pitchDelta:0;
 if(!s&&!delta)return null;
 if(!s){s={target:actor.pitch||0,idle:0,autoLevel:axes.pitchAutoLevel};controls.set(actor,s);}
 if(axes.pitchCaptured)s.autoLevel=axes.pitchAutoLevel;
 if(axes.levelHeld){
  // Both current rise/lower keys intentionally level a mouse-owned nose.
  // One key alone retains the original independent vertical controls.
  s.target=0;s.idle=0;
 }else if(delta){
  s.target=clamp(s.target+delta,-GAME_NOSE_LIMIT,GAME_NOSE_LIMIT);
  s.idle=0;
 }else{
  s.idle+=dt;
  // Default: mouse release still holding capture keeps the chosen game
  // attitude, not a hidden temporary elevator. Optional explicit leveling
  // assist or actual ownership loss may safely return toward neutral.
  if(!axes.pitchCaptured||s.autoLevel&&s.idle>.28)s.target=toward(s.target,0,dt*(axes.pitchCaptured?1.18:1.70));
 }
 const pitch=toward(actor.pitch||0,s.target,3.35*dt);
 if(!delta&&Math.abs(pitch)<1e-7&&Math.abs(s.target)<1e-7){controls.delete(actor);return null;}
 const vertical=speed*Math.sin(pitch),cap=vertical<0?downCap:upCap;
 // Same virtual speed envelope and existing map-specific vertical limits.
 // The committed displacement vector follows the actual scene nose instead
 // of continuing full horizontal speed with decorative exaggerated pitch.
 const factor=Math.abs(vertical)>cap&&Math.abs(vertical)>1e-9?Math.max(0,cap)/Math.abs(vertical):1;
 return {pitch,horizontal:speed*Math.cos(pitch)*factor,vertical:vertical*factor};
}

// HUD uses committed game displacement only while that mode owns the body;
// normal keyboard/legacy speed and original eligibility stay unchanged.
export function commitGameNoseTravel(actor,nose,previous,dt){
 const c=controls.get(actor);if(c&&nose)c.actualSpeed=Math.hypot(actor.x-previous.x,actor.y-previous.y,actor.z-previous.z)/dt;
}
export function displayedGameNoseSpeed(actor,fallback){
 const speed=actor&&controls.get(actor)?.actualSpeed;return Number.isFinite(speed)?speed:fallback;
}
