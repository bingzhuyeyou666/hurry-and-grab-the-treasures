import R from '@dimforge/rapier3d-compat'
import {DT,V,axis,point,width,clamp,ease} from './routes.mjs'
import {ATV,TRAITS,trialSolids,SLOT_X,SLOT_WIDTH,GATE_S} from './atv-course.mjs'
import {limitATVVisualDroop} from './atv-apron-shoulder.mjs'
export const SCALE=.64,RADIUS=.310*SCALE,WHEEL_NAMES=['frontL','frontR','rearL','rearR'];
export const WHEELS=WHEEL_NAMES.map((_,i)=>({x:(i%2?.493:-.493)*SCALE,y:RADIUS,z:(i<2?-.670:.672)*SCALE}));
export const STEP=DT/2, N=2;
const tyreHalf=.1010,angleMax=.20944;
const Q=(x,y,z,w)=>({x,y,z,w}), yawQ=y=>Q(0,Math.sin(y/2),0,Math.cos(y/2)), AXLE=Q(0,0,Math.SQRT1_2,Math.SQRT1_2);
const mul=(a,b)=>Q(a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,a.w*b.y+a.y*b.w+a.z*b.x-a.x*b.z,a.w*b.z+a.z*b.w+a.x*b.y-a.y*b.x,a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z);
const rotate=(p,yaw)=>({x:p.x*Math.cos(yaw)+p.z*Math.sin(yaw),y:p.y,z:p.z*Math.cos(yaw)-p.x*Math.sin(yaw)});
const length=(p)=>Math.hypot(p.x,p.z);
const move=(value,toward,max)=>value+clamp(toward-value,-max,max);
export const ATVBODY=Object.freeze([
 {x:0,y:.37,z:-.032,hx:.363,hy:.235,hz:.684,id:'fairing'},
 {x:0,y:.682,z:-.273,hx:.345,hy:.165,hz:.235,id:'grips'},
 {x:0,y:.959,z:.083,hx:.243,hy:.238,hz:.382,id:'rider-top'}
]);
function makeCollider(r,o){
 const c=r.world.createCollider(R.ColliderDesc.cuboid(o.half.x,o.half.y,o.half.z).setTranslation(o.center.x,o.center.y,o.center.z).setRotation(yawQ(o.yaw)).setFriction(.25).setContactSkin(.0015));
 r.refs.set(c.handle,o);return c
}
export function addTrialCourse(r){return trialSolids.map(o=>makeCollider(r,o))}
export function addProbe(r,o){return makeCollider(r,o)}
export function spawnATV(r,x,s,yaw=0){
 r.world.timestep=STEP;r.world.numSolverIterations=12;
 r.body=r.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,V+.001,-s).setRotation(yawQ(yaw))
  .lockRotations().setCanSleep(false).setCcdEnabled(true).setSoftCcdPrediction(.24));
 const cols=[];
 for(const p of ATVBODY){
  const c=r.world.createCollider(R.ColliderDesc.cuboid(p.hx,p.hy,p.hz).setTranslation(p.x,p.y,p.z).setDensity(p.id==='fairing'?1.2:.35).setFriction(.22),r.body);
  cols.push({c,p,id:p.id});
 }
 for(let i=0;i<4;i++){
  const p=WHEELS[i],c=r.world.createCollider(R.ColliderDesc.cylinder(tyreHalf,RADIUS).setTranslation(p.x,p.y,p.z).setRotation(AXLE).setDensity(.46).setFriction(.34),r.body);
  cols.push({c,p,id:WHEEL_NAMES[i],wheel:i});
 }
 r.collider=cols[0].c;
 r.atv={cols,yaw,turn:0,drive:0,spin:0,reverseHeld:0,reversing:false,brakeStop:false,gasHeld:false,planarSpeed:0,from:null,through:null,clearance:null, support:null};
 for(let i=0;i<4;i++)r.world.step();
 sampleATV(r)
}
function identify(r,vx,vz){
 let touch=null,min=.0038,impact=null,impactMin=.0038;
 const pos=r.body.translation();
 // CCD may stop at geometric contact without keeping a persistent manifold that
 // tick. Query the real solved positions against the nearby solid shapes.
 r.world.collidersWithAabbIntersectingAabb({x:pos.x,y:pos.y+.53,z:pos.z},{x:.97,y:.69,z:.98},other=>{
  const solid=r.refs.get(other.handle);if(!solid||!other.isEnabled())return true;
  for(const {c,id} of r.atv.cols){
   const hit=c.contactCollider(other,.0038),d=hit?.distance??Infinity;
   if(d<min){min=d;touch={id:solid.id,part:id,dist:d};}
   // Keep the closest physical contact for clearance, but a departing or
   // tangential contact cannot hide a different object we are closing on.
   if(d<impactMin&&vx*hit.normal1.x+vz*hit.normal1.z>.018){
    impactMin=d;impact={id:solid.id,part:id};
   }
  }
  return true
 });
 return {touch,impact}
}
export function shapeClearance(r,col,limit=.1){
 let d=Infinity;for(const o of r.atv.cols){const hit=o.c.contactCollider(col,limit);if(hit)d=Math.min(d,hit.distance)}
 return d
}
function posesClear(r,yaw,turn){
 const a=r.atv,pos=r.body.translation(),q=yawQ(yaw);
 for(const {c,p,wheel} of a.cols){
  const off=rotate(p,yaw);
  const rot=wheel===undefined?q:mul(yawQ(yaw+(wheel<2?turn:0)),AXLE);
  // A rotation is not a linear cast. Check the actual target shapes, and retain the
  // last clean pose while the dynamic body continues to resolve translation.
  const hit=r.world.intersectionWithShape({x:pos.x+off.x,y:pos.y+off.y,z:pos.z+off.z},rot,c.shape,undefined,undefined,undefined,r.body,o=>r.refs.has(o.handle));
  if(hit)return false;
 }
 return true
}
function sampleATV(r){
 const a=r.atv,pos=r.body.translation(),support=[];
 for(const w of WHEELS){
  const off=rotate(w,a.yaw),origin={x:pos.x+off.x,y:pos.y+w.y+.125,z:pos.z+off.z};
  const ray=r.world.castRay(new R.Ray(origin,{x:0,y:-1,z:0}),.55,false,undefined,undefined,undefined,r.body,c=>c.handle===r.floor.handle);
  const y=ray?origin.y-ray.timeOfImpact:null;
  const gap=y===null?null:pos.y-y;
  // Cosmetic droop/compression only; tyres are actual separate contact shapes,
  // frame/rider stay together. Visual tyre travel is capped at 12 mm game units.
  support.push({ground:y,gap,travel:gap===null?-.012:clamp(-gap+.0007,-.012,.008)})
 }
 a.support=support;
 if(r.formalATVShoulder)limitATVVisualDroop(r);
 r.location={...point(r.branch,-pos.z,pos.x-axis(r.branch,-pos.z)),x:pos.x,y:pos.y,z:pos.z,yaw:a.yaw};
}
export function freeATVCameraDistance(r,from,to){
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
 const len=Math.hypot(dx,dy,dz);
 if(len<.001)return 1;
 const hit=r.world.castRay(new R.Ray(from,{x:dx/len,y:dy/len,z:dz/len}),len,true,undefined,undefined,undefined,r.body,c=>r.refs.has(c.handle)&&c.isEnabled());
 return hit?Math.max(.025,(hit.timeOfImpact-.18)/len):1;
}
const wheelBase=(.670+.672)*SCALE;
function onDeck(r,x,z,y,yaw){
 const probe=r.atv.cols.filter(c=>c.wheel!==undefined);
 let supports=0;
 for(const w of probe){
  const offset=rotate(w.p,yaw),origin={x:x+offset.x,y:y+.46,z:z+offset.z};
  const hit=r.world.castRay(new R.Ray(origin,{x:0,y:-1,z:0}),.78,false,undefined,undefined,undefined,r.body,c=>c.handle===r.floor.handle);
  if(hit)++supports;
 }
 // Boundary comes from the very same rendered trimesh used by Rapier,
 // independent of the route's progress number, lane widths and branches.
 return supports>=3;
}
export function stepATV(r,gas,brake,direction){
 const a=r.atv,tr=TRAITS[ATV],old=r.body.translation(),oldS=r.s;
 r.steer=move(r.steer,direction,DT*4.1);
 // When a solid has stopped the body, the reverse motor request is not
 // inertia. A neutral step can clear reversing before that request decays.
 // Stop carrying it only on a fresh unopposed forward press. Use actual
 // planar displacement, so sideways motion is not mistaken for rest.
 const freshGas=gas&&!a.gasHeld;a.gasHeld=!!gas;
 if(freshGas&&!brake&&a.drive<0&&a.clearance&&a.planarSpeed<.025)a.drive=0;
 // A brake used while rolling forward is a service stop, even if
 // the driver still holds the accelerator. A fresh depression while
 // coasting astern, or both pedals interrupting active reverse, is also
 // a service stop. An already armed, uninterrupted reverse is not.
 // Releasing throttle is not a new brake press; release the brake and
 // press again from rest to deliberately reverse.
 if(!brake)a.brakeStop=false;
 else if(r.v>.035||(r.v<-.035&&(!a.reversing||gas)))a.brakeStop=true;
 if(!brake||gas||a.brakeStop){a.reverseHeld=0;a.reversing=false;}
 else if(a.drive<=.12){a.reverseHeld+=DT;if(a.reverseHeld>.23)a.reversing=true;}
 else a.reverseHeld=0;
 if(r.hit&&!a.reversing)a.drive=0;
 if(a.reversing)a.drive=move(a.drive,-tr.reverse,DT*7.7);
 else if(!r.hit){
  if(a.drive<0)a.drive=move(a.drive,0,DT*(brake?17:gas?15:9));
  else a.drive=clamp(a.drive+DT*(gas&&!brake?tr.accel:brake?-17:-tr.drag),0,tr.max);
 }
 const actual=Number.isFinite(r.v)?r.v:0;
 const rateMax=Math.min(.58-.23*clamp(Math.abs(actual)/tr.max,0,1),
  Math.atan(.013+5.70*wheelBase/Math.max(.11,actual*actual)));
 const desired=-r.steer*rateMax;
 const turn=move(a.turn,desired,DT*2.64);
 const pace=r.hit&&!a.reversing?0:a.drive;
 // Real displacement permission while rolling; no rotation from stationary
 // steering alone and no backwards pose inferred from global route station.
 const speed=Math.abs(actual)>.035?Math.sign(pace||actual)*Math.min(Math.abs(pace),Math.abs(actual)):0;
 let delta=speed*Math.tan(turn)/wheelBase*DT;
 delta=clamp(delta,-DT*1.8,DT*1.8);
 const angle=Math.atan2(Math.sin(a.yaw+delta),Math.cos(a.yaw+delta));
 if(posesClear(r,angle,turn)){
  if(angle!==a.yaw)r.body.setRotation(yawQ(angle),true);
  if(turn!==a.turn)for(const w of a.cols.filter(x=>x.wheel<2))w.c.setRotationWrtParent(mul(yawQ(turn),AXLE));
  a.yaw=angle;a.turn=turn;
 }
 const fx=-Math.sin(a.yaw),fz=-Math.cos(a.yaw);
 let vx=pace*fx,vz=pace*fz,bumped=false;
 a.edge=!onDeck(r,old.x+vx*DT,old.z+vz*DT,old.y,a.yaw);
 if(a.edge){vx=vz=0;a.drive=0;a.reverseHeld=0;}
 for(let i=0;i<N;i++){
  r.body.setLinvel({x:bumped?0:vx,y:r.body.linvel().y,z:bumped?0:vz},true);
  r.world.step();
  const {touch,impact}=identify(r,vx,vz);
  a.clearance=touch;
  // A rearward request has a real physical stop, never a *forward*
  // crash latch that would require backing farther into the same solid.
  if(impact&&!r.hit&&pace>.15){
   r.hit={id:impact.id,part:impact.part,at:r.t,stop:r.s,x:old.x,z:old.z};
   r.strikes++;r.event('impact',{object:impact.id,part:impact.part});a.drive=0;bumped=true;
   r.body.setLinvel({x:0,y:r.body.linvel().y,z:0},true);
  }
 }
 const pos=r.body.translation();
 const dx=pos.x-old.x,dz=pos.z-old.z;
 a.planarSpeed=Math.hypot(dx,dz)/DT;
 const longitudinal=dx*fx+dz*fz;
 if(r.hit&&a.reversing&&Math.hypot(pos.x-r.hit.x,pos.z-r.hit.z)>.245&&!a.clearance){
  r.hit=null;r.event('restart',{reverse:true});
 }
 r.s=-pos.z;r.offset=pos.x-axis(r.branch,r.s);
 r.v=Math.abs(longitudinal)<.00002?0:longitudinal/DT;
 a.spin+=longitudinal/RADIUS;
 if(r.options.atvTrial&&oldS<GATE_S+1.92&&r.s>=GATE_S+1.92&&Math.abs(pos.x-SLOT_X)<SLOT_WIDTH/2&&!a.through){
  a.through=true;r.event('atv-slot');
 }
 sampleATV(r);
}
export function atvState(r){
 const a=r.atv;
 return a?{heading:a.yaw,turn:a.turn,spin:a.spin,support:a.support,contact:a.clearance,reversing:a.reversing,edge:!!a.edge,pass:a.through===true}:null
}
