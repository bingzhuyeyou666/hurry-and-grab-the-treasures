// ATV-only existing low-roof opening. This is camera presentation, not a
// new collision object, movement route, steering input or vehicle state.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>v*v*(3-2*v);
// Near-plane footprint at the existing normal / wide / narrow chase lenses
// is smaller than this local clearance probe. No dynamic lens or fake shake.
const RADIUS=.12,APPROACH=1.0,GUARD=.13,LOW_MARGIN=.035;
const identity={x:0,y:0,z:0,w:1};
export function createATVOverheadChase(){
 let owner=null,world=null,lintel=null;
 const yAxis=new T.Vector3(0,1,0),direction=new T.Vector3(),mid=new T.Vector3(),low=new T.Vector3(),blended=new T.Vector3(),rotation=new T.Quaternion(),right=new T.Vector3(),shoulder=new T.Vector3(),safeEye=new T.Vector3();
 const near=new R.Ball(RADIUS),boom=new R.Capsule(Math.hypot(3.31,1.01)/2,RADIUS);
 function registered(r){
  if(owner!==r.atv||world!==r.world){
   owner=r.atv;world=r.world;lintel=null;
   if(owner)for(const [h,ref] of r.refs)if(ref.id==='atv-gate-lintel'){lintel=world.getCollider(h);break;}
  }
  return lintel?.isEnabled()&&lintel.shape?.halfExtents?lintel:null;
 }
 function clear(r,from,to){
  direction.subVectors(to,from);const length=direction.length();
  if(length<.001)return false;direction.multiplyScalar(1/length);
  const hit=r.world.castShape(from,identity,direction,near,0,length,true,undefined,undefined,undefined,r.body,
   c=>c.isEnabled()&&(c.handle===r.floor.handle||r.refs.has(c.handle)));
  return !hit;
 }
 // Retain the caller's exact historical chase everywhere except when the
 // actual registered low beam is near the full stock chase boom. The
 // capsule is only a proximity query; it never joins the physics world.
 function adjust(r,pivot,eye){
  const roof=registered(r);if(!roof)return false;
  const c=roof.translation(),h=roof.shape.halfExtents;
  if(Math.abs(pivot.x-c.x)>h.x+3.31+APPROACH+RADIUS||
     Math.abs(pivot.z-c.z)>h.z+3.31+APPROACH+RADIUS)return false;
  direction.subVectors(eye,pivot).normalize();
  rotation.setFromUnitVectors(yAxis,direction);mid.copy(pivot).lerp(eye,.5);
  const contact=roof.contactShape(boom,mid,rotation,APPROACH);
  if(!contact||contact.distance>=APPROACH)return false;
  low.copy(eye);low.y=Math.min(low.y,c.y-h.y-RADIUS-LOW_MARGIN);
  if(low.y>=eye.y||low.y<=pivot.y)return false;
  // Begin the height adjustment with real measured clearance, before the
  // old point ray can suddenly clip against the beam. There is no fixed
  // station, no target route, no render-time tween while paused.
  const f=smooth(clamp((APPROACH-contact.distance)/(APPROACH-GUARD)));
  blended.copy(eye).lerp(low,f);
  if(!clear(r,pivot,blended)){
   // If the low path isn't clear of all real solids, the existing
   // ordinary obstacle camera remains responsible for the shot.
   if(!clear(r,pivot,low))return false;
   blended.copy(low);
  }
  // From the measured real opening width, keep a small right-shoulder
  // view past the actual rider instead of losing the center of the road.
  // Its extent fades with the actual height adjustment and is bounded
  // by the real aperture and near probe, never by a scripted station.
  const amount=Math.max(0,Math.min(.34,h.x-RADIUS-.065))*
   clamp((eye.y-blended.y)/(eye.y-low.y));
  right.set(Math.cos(r.atv.yaw),0,-Math.sin(r.atv.yaw));
  const fit=t=>{
   shoulder.copy(blended).addScaledVector(right,amount*t);
   return clear(r,pivot,shoulder)&&clear(r,blended,shoulder);
  };
  if(amount<.001){eye.copy(blended);return true;}
  if(fit(1)){eye.copy(shoulder);return true;}
  // Actual side walls may leave less lateral room in a different travel
  // direction. Keep the verified centered shot, and choose only a tested
  // clear point toward the preferred shoulder. Bounded six-query refine.
  let a=0,b=1;safeEye.copy(blended);
  for(let i=0;i<6;i++){
   const u=(a+b)*.5;
   if(fit(u)){a=u;safeEye.copy(shoulder);}else b=u;
  }
  eye.copy(safeEye);return true;
 }
 return {adjust};
}
