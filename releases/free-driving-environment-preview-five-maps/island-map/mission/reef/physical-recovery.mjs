// White Reef's own bathymetry and opponent eligibility, using the same game
// solver as Tide Port. The existing Rapier seabed is the real bedAt mesh.
import R from '@dimforge/rapier3d-compat'
import {installTidalExactHullPair as installVisibleSkiPair} from '../tidal/tidal-ski-contact-pair.mjs'
import {hasBrake} from '../maps/sea-pursuit.mjs'
import {keel,minDraft} from './routes.mjs'
import {readWaterBody,createWaterContactHull,relativeClosure,genuineWaterContact,beginWaterCoast,coastWaterBodies} from '../maps/rapier-water-recovery.mjs'
const eligible=(r,f)=>f.hp===0||hasBrake(r.pursuit,f);
const REEF_OPEN_COAST_DAMPING=1.24;
const reefBedCache=new WeakMap();
// The actual Reef solver bed is a fixed triangular grid. Use the collider's
// vertices, not the smooth display terrain or the old route's centre line.
function deepReefCoastFits(r,c){
 const bed=r.seabed;if(!bed?.isEnabled())return false;
 let grid=reefBedCache.get(bed);
 if(!grid){
  const vertices=bed.vertices(),step=vertices[3]-vertices[0];
  if(!Number.isFinite(step)||step<=0)return false;
  let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity;
  for(let i=0;i<vertices.length;i+=3){
   left=Math.min(left,vertices[i]);right=Math.max(right,vertices[i]);
   near=Math.min(near,vertices[i+2]);far=Math.max(far,vertices[i+2])
  }
  grid={vertices,diagonal:Math.SQRT2*(step+.001),left,right,near,far};
  reefBedCache.set(bed,grid)
 }
 const p=r.body,v=c.hull,x=v.translation(),pm=p.mass(),vm=v.mass(),pv=p.linvel(),vv=v.linvel(),a=v.angvel().y;
 if(Math.hypot(vv.x,vv.z)<.60)return false;
 // Allow for exchanged momentum on a second hull contact: use the initial
 // horizontal energy in both hulls plus the target's rotation, not just an
 // assumed straight-line drift. Decay cannot be slower than the chosen drag.
 const energy=pm*(pv.x**2+pv.z**2)+vm*(vv.x**2+vv.z**2)+v.principalInertia().y*a*a;
 const radius=Math.sqrt(energy/Math.min(pm,vm))*(1/REEF_OPEN_COAST_DAMPING+r.world.timestep)
  +Math.hypot(r.shape.halfExtents.x,r.shape.halfExtents.z)+.47;
 if(!Number.isFinite(radius)||x.x-radius<grid.left||x.x+radius>grid.right||
  x.z-radius<grid.near||x.z+radius>grid.far)return false;
 const test=(radius+grid.diagonal)**2,pts=grid.vertices;
 // A triangle that intersects the envelope has every vertex within one
 // cell diagonal. If any such vertex is shallow we keep the existing drag.
 for(let i=0;i<pts.length;i+=3)if((pts[i]-x.x)**2+(pts[i+2]-x.z)**2<=test&&pts[i+1]>-.80)return false;
 const fixtures=o=>r.refs.has(o.handle)&&o.isEnabled();
 return !r.world.intersectionWithShape(x,{x:0,y:0,z:0,w:1},new R.Cuboid(radius,c.collider.shape.halfExtents.y,radius),
  undefined,undefined,c.collider,v,fixtures)
}
function record(c,p){
 c.smoke.push({tick:c.ticks,x:p.x,y:p.y,z:p.z,yaw:p.yaw});
 if(c.smoke.length>7)c.smoke.shift()
}
export function clearReefRecovery(r){
 if(r.physicalRecovery&&r.world){r.physicalRecovery.exact?.revert();r.world.removeRigidBody(r.physicalRecovery.hull);}
 r.physicalRecovery=null;
}
export function prepareReefRecovery(r,f){
 if(!r.physicalFinish||!r.reefSki||!r.pursuit||r.hit)return;
 if(!eligible(r,f)){if(r.physicalRecovery&&!r.physicalRecovery.contact)clearReefRecovery(r);return;}
 let c=r.physicalRecovery;
 if(!c){
  const y=.04,dx=f.x-r.location.x,dz=f.s-r.s;
  // A stopped target can be re-approached from either end in free water.
  // Activate its real hull before contact; live slowed rivals keep the old trigger.
  const stopped=f.hp===0&&f.v===0;
  if((!stopped&&dz<-2.1)||Math.abs(dz)>7.2||Math.abs(dx)>4||keel(f.x,f.s,0)<minDraft+.016)return;
  // Set the lower face at -minDraft, so the real triangle mesh collides
  // with the wreck at the actual authored draft even though Y is locked.
  const {x,z}=r.shape.halfExtents,half={x,y:r.lift+y+minDraft,z};
  const bodies=createWaterContactHull(r.world,{x:f.x,y:r.lift+y,z:-f.s,half});
  c=r.physicalRecovery={...bodies,contact:null,ticks:0,quiet:0,closure:0};
  if(r.reefRecoveryShell){
   // Reef has its own seabed, draft and half-height above. The massless
   // pair only changes which actual surfaces solve a player/rival hit.
   c.exact=installVisibleSkiPair(r,c,r.reefRecoveryShell().vertices);
   if(!c.exact)throw Error('白礁实碰需要原白礁艇壳');
  }
 }
 if(c.contact)return;
 const p=c.hull.translation(),v={x:Math.max(-.62,Math.min(.62,(f.x-p.x)*6)),y:0,z:f.hp===0?0:-f.v};
 c.hull.setLinvel(v,true);c.closure=relativeClosure(r.body,c.hull,v)
}
export function contactReefRecovery(r){
 const c=r.physicalRecovery,f=r.pursuit?.real;
 if(!c||c.contact||!f||!eligible(r,f)||r.hit||r.depth<minDraft)return false;
 const solved=genuineWaterContact(r.world,c.exact?.own??r.collider,c.exact?.other??c.collider,c.closure);
 if(!solved)return false;
 c.contact={method:f.hp===0?'durability':'item',tick:r.ticks,clock:r.t,closure:c.closure,...solved,
  rivalStart:readWaterBody(c.hull,r.lift),playerStart:readWaterBody(r.body,r.lift)};
 c.smoke=[];record(c,c.contact.rivalStart);
 beginWaterCoast(r.body,c.hull);
 c.openReefCoast=deepReefCoastFits(r,c);
 if(c.openReefCoast)c.hull.setLinearDamping(REEF_OPEN_COAST_DAMPING);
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
 return {...f,depth:keel(f.x,f.s,f.yaw),contact:c.contact,ticks:c.ticks,settled:!!c.contact&&c.quiet>=22,openReefCoast:c.openReefCoast===true,smoke:c.smoke??null};
}
