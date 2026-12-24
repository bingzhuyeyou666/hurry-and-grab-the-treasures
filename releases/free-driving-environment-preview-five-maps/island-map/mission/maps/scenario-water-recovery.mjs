// Rapier-only game movement. Local maps supply their current and whether this
// is the genuine eligible target. False markers and reward logic never enter.
import {hasBrake} from './sea-pursuit.mjs'
import {readWaterBody,createWaterContactHull,relativeClosure,genuineWaterContact,beginWaterCoast,coastWaterBodies} from './rapier-water-recovery.mjs'
export function scenarioWaterRecovery({seat,realTargetAuthorized=()=>true,waterFits,waterAt,floatingY=.04,substeps=1,installColliderPair=null}){
 const valid=(r,f)=>realTargetAuthorized(r)&&!!f&&(f.hp===0||hasBrake(r.pursuit,f));
 const releasePair=r=>{
  const c=r.physicalRecovery;
  if(c?.exact){c.exact.revert();c.exact=null;}
 };
 const clear=r=>{
  releasePair(r);
  if(r.physicalRecovery&&r.world)r.world.removeRigidBody(r.physicalRecovery.hull);
  r.physicalRecovery=null
 };
 const set=(r,enabled)=>{
  if(r.stage!=='air'||r.ticks!==0||!r.freeWater)return false;
  r.physicalFinish=enabled===true;return true
 };
 const read=r=>{
  const c=r.physicalRecovery;
  if(!c)return null;
  return {...readWaterBody(c.hull,r.lift),contact:c.contact,ticks:c.ticks,
   settled:!!c.contact&&c.quiet>=22,smoke:c.smoke??null}
 };
 function puff(c,p){
  c.smoke.push({tick:c.ticks,x:p.x,y:p.y,z:p.z,yaw:p.yaw});
  if(c.smoke.length>7)c.smoke.shift()
 }
 function prepare(r){
  if(!r.physicalFinish||!r.pursuit||!r[seat]||r.hit)return;
  const f=r.pursuit.real;
  if(!valid(r,f)){if(r.physicalRecovery&&!r.physicalRecovery.contact)clear(r);return;}
  let c=r.physicalRecovery;
  if(!c){
   const dx=f.x-r.location.x,dz=f.s-r.s;
   // The genuine stopped craft can be re-approached from either end.
   // Build its existing hull before contact; live slowed targets keep the old trigger.
   const stopped=f.hp===0&&f.v===0;
   if((!stopped&&dz<-2.1)||Math.abs(dz)>7.2||Math.abs(dx)>4||!waterFits(f.x,-f.s,0))return;
   c=r.physicalRecovery={...createWaterContactHull(r.world,{x:f.x,y:r.lift+floatingY,z:-f.s,half:r.shape.halfExtents}),
    contact:null,ticks:0,quiet:0,closure:0};
   if(installColliderPair)c.exact=installColliderPair(r,c);
  }
  const p=c.hull.translation(),v={x:Math.max(-.62,Math.min(.62,(f.x-p.x)*6)),y:0,z:f.hp===0?0:-f.v};
  c.hull.setLinvel(v,true);c.closure=relativeClosure(r.body,c.hull,v)
 }
 function admit(r){
  const c=r.physicalRecovery,f=r.pursuit?.real;
  if(!c||c.contact||!valid(r,f)||r.hit)return false;
  const p=readWaterBody(r.body,r.lift);
  if(!waterFits(p.x,p.z,p.yaw))return false;
  const solved=genuineWaterContact(r.world,c.exact?.own??r.collider,c.exact?.other??c.collider,c.closure);
  if(!solved)return false;
  c.contact={method:f.hp===0?'durability':'item',tick:r.ticks,clock:r.t,closure:c.closure,...solved,
   rivalStart:readWaterBody(c.hull,r.lift),playerStart:readWaterBody(r.body,r.lift)};
  c.smoke=[];puff(c,c.contact.rivalStart);beginWaterCoast(r.body,c.hull);
  return true
 }
 function coast(r){
  const c=r.physicalRecovery,{player:p,rival:f,settled}=coastWaterBodies(r.world,r.body,c.hull,r.lift,c,substeps);
  const flow=waterAt(p.x,p.z,r.t),dv=r.body.linvel();
  r.location={x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:0,ratio:1,t:{x:-Math.sin(p.yaw),y:0,z:-Math.cos(p.yaw)}};
  r.s=p.s;r.v=p.speed;r.wind=flow;r.steer=0;
  Object.assign(r[seat],{yaw:p.yaw,u:p.speed,vx:dv.x,vz:dv.z,lean:0,pitch:0,groundSpeed:p.speed});
  if(c.ticks%15===0)puff(c,f);
  return settled
 }
 return {clear,releasePair,set,read,prepare,admit,coast};
}
