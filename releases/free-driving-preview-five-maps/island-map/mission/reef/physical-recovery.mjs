// White Reef's own bathymetry and opponent eligibility, using the same game
// solver as Tide Port. The existing Rapier seabed is the real bedAt mesh.
import {hasBrake} from '../maps/sea-pursuit.mjs'
import {keel,minDraft} from './routes.mjs'
import {readWaterBody,createWaterContactHull,relativeClosure,genuineWaterContact,beginWaterCoast,coastWaterBodies} from '../maps/rapier-water-recovery.mjs'
const eligible=(r,f)=>f.hp===0||hasBrake(r.pursuit,f);
function record(c,p){
 c.smoke.push({tick:c.ticks,x:p.x,y:p.y,z:p.z,yaw:p.yaw});
 if(c.smoke.length>7)c.smoke.shift()
}
export function clearReefRecovery(r){
 if(r.physicalRecovery&&r.world)r.world.removeRigidBody(r.physicalRecovery.hull);
 r.physicalRecovery=null;
}
export function prepareReefRecovery(r,f){
 if(!r.physicalFinish||!r.reefSki||!r.pursuit||r.hit)return;
 if(!eligible(r,f)){if(r.physicalRecovery&&!r.physicalRecovery.contact)clearReefRecovery(r);return;}
 let c=r.physicalRecovery;
 if(!c){
  const y=.04,dx=f.x-r.location.x,dz=f.s-r.s;
  if(dz<-2.1||Math.abs(dz)>7.2||Math.abs(dx)>4||keel(f.x,f.s,0)<minDraft+.016)return;
  // Set the lower face at -minDraft, so the real triangle mesh collides
  // with the wreck at the actual authored draft even though Y is locked.
  const {x,z}=r.shape.halfExtents,half={x,y:r.lift+y+minDraft,z};
  const bodies=createWaterContactHull(r.world,{x:f.x,y:r.lift+y,z:-f.s,half});
  c=r.physicalRecovery={...bodies,contact:null,ticks:0,quiet:0,closure:0};
 }
 if(c.contact)return;
 const p=c.hull.translation(),v={x:Math.max(-.62,Math.min(.62,(f.x-p.x)*6)),y:0,z:f.hp===0?0:-f.v};
 c.hull.setLinvel(v,true);c.closure=relativeClosure(r.body,c.hull,v)
}
export function contactReefRecovery(r){
 const c=r.physicalRecovery,f=r.pursuit?.real;
 if(!c||c.contact||!f||!eligible(r,f)||r.hit||r.depth<minDraft)return false;
 const solved=genuineWaterContact(r.world,r.collider,c.collider,c.closure);
 if(!solved)return false;
 c.contact={method:f.hp===0?'durability':'item',tick:r.ticks,clock:r.t,closure:c.closure,...solved,
  rivalStart:readWaterBody(c.hull,r.lift),playerStart:readWaterBody(r.body,r.lift)};
 c.smoke=[];record(c,c.contact.rivalStart);
 beginWaterCoast(r.body,c.hull);
 return true
}
export function finishReefRecovery(r){
 const c=r.physicalRecovery,{player:p,rival:f,settled}=coastWaterBodies(r.world,r.body,c.hull,r.lift,c);
 r.location={x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:0,ratio:1,t:{x:-Math.sin(p.yaw),y:0,z:-Math.cos(p.yaw)}};
 r.s=p.s;r.v=p.speed;r.depth=keel(p.x,p.s,p.yaw);
 Object.assign(r.reefSki,{yaw:p.yaw,motion:p.yaw,u:p.speed,roll:0,pitch:0,steer:0});
 if(c.ticks%15===0)record(c,f);
 return settled
}
export function reefRecoveryRead(r){
 const c=r.physicalRecovery;if(!c)return null;
 const f=readWaterBody(c.hull,r.lift);
 return {...f,depth:keel(f.x,f.s,f.yaw),contact:c.contact,ticks:c.ticks,settled:!!c.contact&&c.quiet>=22,smoke:c.smoke??null};
}
