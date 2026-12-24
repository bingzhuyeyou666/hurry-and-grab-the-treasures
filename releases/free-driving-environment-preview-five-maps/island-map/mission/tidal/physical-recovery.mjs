// Tide Port only: the game's existing player hull and the rival hull meet in
// the same Rapier world. No displacement/rotation keyframes or scripted push.
import {readWaterBody,createWaterContactHull,relativeClosure,genuineWaterContact,beginWaterCoast,coastWaterBodies} from '../maps/rapier-water-recovery.mjs'
import {hasBrake} from '../maps/sea-pursuit.mjs'
import {installTidalExactHullPair} from './tidal-ski-contact-pair.mjs'
const eligible=(race,f)=>f.hp===0||hasBrake(race.pursuit,f);
function recordStern(c,p){
 c.smoke.push({tick:c.ticks,x:p.x,y:p.y,z:p.z,yaw:p.yaw});
 if(c.smoke.length>7)c.smoke.shift()
}
export function clearPhysicalRecovery(race){
 const c=race.physicalRecovery;
 if(c){c.exact?.revert();race.world.removeRigidBody(c.hull);}
 race.physicalRecovery=null;
}
export function preparePhysicalRecovery(race,f){
 if(!race.physicalFinish||!race.boat||!race.pursuit||race.hit)return;
 let c=race.physicalRecovery;
 if(!eligible(race,f)){
  if(c&&!c.contact)clearPhysicalRecovery(race);
  return;
 }
 // Keep the existing ally-facing camera/AI approach until there is a real
 // recoverable rival in reach. Spawn at its existing world pose, not at
 // the player; the peer is a physical craft only in this explicit mode.
 if(!c){
  const dz=f.s-race.s,dx=f.x-race.location.x;
  if(dz<-2.1||Math.abs(dz)>7.2||Math.abs(dx)>4.0)return;
  const shape=race.shape.halfExtents;
  const {hull,collider}=createWaterContactHull(race.world,{x:f.x,y:race.lift+.036,z:-f.s,half:shape});
  c=race.physicalRecovery={hull,collider,contact:null,ticks:0,quiet:0,closure:0};
  if(race.tidalExactContactSource){
   c.exact=installTidalExactHullPair(race,c,race.tidalExactContactSource().geometry.vertices);
   if(!c.exact)throw Error('正式潮港实碰需要原艇壳几何');
  }
 }
 if(c.contact)return;
 const target=c.hull.translation();
 const vel={x:Math.max(-.62,Math.min(.62,(f.x-target.x)*6)),y:0,z:f.hp===0?0:-f.v};
 c.hull.setLinvel(vel,true);
 c.closure=relativeClosure(race.body,c.hull,vel);
}
export function admitPhysicalContact(race){
 const c=race.physicalRecovery,f=race.pursuit?.real;
 if(!c||c.contact||!f||!eligible(race,f)||race.hit||c.closure<=.24)return false;
 const solved=genuineWaterContact(race.world,c.exact?.own??race.collider,c.exact?.other??c.collider,c.closure);
 if(!solved)return false;
 c.contact={method:f.hp===0?'durability':'item',tick:race.ticks,clock:race.t,closure:c.closure,...solved,
  rivalStart:readWaterBody(c.hull,race.lift),playerStart:readWaterBody(race.body,race.formalRigidSki?0:race.lift)};
 c.smoke=[];recordStern(c,c.contact.rivalStart);
 // Only fluid drag changes here. Neither craft receives a scripted shove,
 // position adjustment or angular velocity. The impact has already occurred.
 beginWaterCoast(race.body,c.hull);
 return true
}
export function stepPhysicalFinish(race){
 const c=race.physicalRecovery;
 if(race.formalRigidSki){
  const {rival,settled}=race.formalRigidSki.coast(c);
  if(c.ticks%15===0)recordStern(c,rival);
  return settled;
 }
 const {player:p,rival:f,settled}=coastWaterBodies(race.world,race.body,c.hull,race.lift,c);
 race.location={x:p.x,y:p.y,z:p.z,yaw:p.yaw,ratio:1};race.s=p.s;race.v=p.speed;
 const v=race.body.linvel();
 Object.assign(race.boat,{x:p.x,z:p.z,yaw:p.yaw,vx:v.x,vz:v.z,u:p.speed,bank:0,pitch:0,rudder:0});
 if(c.ticks%15===0)recordStern(c,f);
 return settled;
}
export function physicalRecoveryPose(race){
 const c=race.physicalRecovery;
 if(!c)return null;
 const f=readWaterBody(c.hull,race.lift);
 return {...f,contact:c.contact,ticks:c.ticks,settled:c.contact!==null&&c.quiet>=22,smoke:c.smoke??null};
}
