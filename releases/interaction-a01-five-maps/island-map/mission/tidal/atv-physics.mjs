import R from '@dimforge/rapier3d-compat'
import {DT,V,axis,point,width,clamp,ease} from './routes.mjs'
import {ATV,TRAITS,trialSolids,SLOT_X,SLOT_WIDTH,GATE_S} from './atv-course.mjs'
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
 r.atv={cols,yaw,turn:0,drive:0,spin:0,reverseHeld:0,reversing:false,from:null,through:null,clearance:null, support:null};
 for(let i=0;i<4;i++)r.world.step();
 sampleATV(r)
}
function identify(r){
 let touch=null,min=.0038;
 const pos=r.body.translation();
 // CCD may stop at geometric contact without keeping a persistent manifold that
 // tick. Query the real solved positions against the nearby solid shapes.
 r.world.collidersWithAabbIntersectingAabb({x:pos.x,y:pos.y+.53,z:pos.z},{x:.97,y:.69,z:.98},other=>{
  const solid=r.refs.get(other.handle);if(!solid||!other.isEnabled())return true;
  for(const {c,id} of r.atv.cols){
   const hit=c.contactCollider(other,min>0?min:.0038);const d=hit?.distance??Infinity;
   if(d<min){min=d;touch={id:solid.id,part:id,dist:d}}
  }
  return true
 });
 return touch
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
 r.location={...point(r.branch,-pos.z,pos.x-axis(r.branch,-pos.z)),x:pos.x,y:pos.y,z:pos.z,yaw:a.yaw};
}
export function stepATV(r,gas,brake,direction){
 const a=r.atv,tr=TRAITS[ATV],old=r.body.translation(), oldS=r.s, id=r.branch;
 const upper=id==='yard'?tr.max:tr.max-.25;
 r.steer=move(r.steer,direction*tr.steer,DT*17.7);
 // Roll into reverse only on a continuous brake-only hold. Both pedals
 // apply the existing service brake, never retain/request reverse drive.
 if(!brake||gas){a.reverseHeld=0;a.reversing=false}
 else if(a.drive<=.12){a.reverseHeld+=DT;if(a.reverseHeld>.23)a.reversing=true}
 else a.reverseHeld=0;
 if(r.hit){
  if(a.reversing){
   if(!a.from)a.from=r.s;
   if(a.from-r.s>.24){r.hit=null;r.event('restart',{reverse:true});a.from=null}
  }else{
   a.drive=0;
   r.steer=move(r.steer,0,DT*26)
  }
 }
 if(a.reversing)a.drive=move(a.drive,-tr.reverse,DT*7.7);
 else if(!r.hit){
  if(a.drive<0)a.drive=move(a.drive,0,DT*(brake?17:gas?15:9));
  else a.drive=clamp(a.drive+DT*(gas&&!brake?tr.accel:brake?-17:-tr.drag),0,upper);
 }
 const slot=id==='yard'&&r.options.atvTrial&&r.s>115&&r.s<136;
 const precise=slot&&r.s>115&&r.s<130.4&&Math.abs(old.x-SLOT_X)<.62;
 const scale=precise?.23:slot?.74:1;
 const lateral=r.steer*scale*(a.reversing?.62:1)*(r.hit&&!a.reversing?.26:1);
 const f=a.drive*(1-Math.min(.19,Math.abs(lateral)*.043));
 const forward=r.hit&&!a.reversing?0:precise&&f>0?Math.min(7.75,f):f;
 const goalS=Math.max(0,r.s+DT*forward/point(id,r.s).ratio);
 const limit=Math.max(0,width(id,goalS)-.478)*ease((238-goalS)/24);
 const stride=point(id,goalS,clamp(r.offset+DT*lateral,-limit,limit));
 const vx=(stride.x-old.x)/DT,vz=(stride.z-old.z)/DT;
 const maxTurn=slot?.041:.24;
 const look=point(id,r.s+Math.min(2.2,Math.max(0,forward*.12)));
 const desiredYaw=look.yaw-clamp(lateral*.085,-maxTurn,maxTurn)*(a.reversing?-1:1);
 const desiredTurn=clamp(-lateral*.078,-angleMax,angleMax)*(a.reversing?-1:1);
 const cyaw=move(a.yaw,desiredYaw,DT*2.85),turn=move(a.turn,desiredTurn,DT*2.64);
 if(posesClear(r,cyaw,turn)){
  if(cyaw!==a.yaw)r.body.setRotation(yawQ(cyaw),true);
  if(turn!==a.turn)for(const w of a.cols.filter(p=>p.wheel<2))w.c.setRotationWrtParent(mul(yawQ(turn),AXLE));
  a.yaw=cyaw;a.turn=turn
 }
 let bumped=false;
 for(let i=0;i<N;i++){
  r.body.setLinvel({x:bumped?0:vx,y:r.body.linvel().y,z:bumped?0:vz},true);
  r.world.step();
  const c=identify(r);
  if(c){
   a.clearance=c;
   if(!r.hit&&!a.reversing&&(Math.abs(forward)>.15||Math.abs(lateral)>.24)){
    r.hit={id:c.id,part:c.part,at:r.t,stop:r.s};r.strikes++;r.event('impact',{object:c.id,part:c.part});
    a.drive=0;bumped=true;r.body.setLinvel({x:0,y:r.body.linvel().y,z:0},true);
   }
  }else a.clearance=null
 }
 const pos=r.body.translation();
 r.s=-pos.z;r.offset=pos.x-axis(id,r.s);
 const d=Math.hypot(pos.x-old.x,pos.z-old.z);
 const sign=r.s-oldS>.00002?1:r.s-oldS<-.00002?-1:0;
 a.spin+=sign*d/RADIUS;
 r.v=sign*d/DT;
 if(slot&&oldS<GATE_S+1.92&&r.s>=GATE_S+1.92&&Math.abs(pos.x-SLOT_X)<SLOT_WIDTH/2){
  a.through=true;r.event('atv-slot')
 }
 sampleATV(r)
}
export function atvState(r){
 const a=r.atv;
 return a?{heading:a.yaw,turn:a.turn,spin:a.spin,support:a.support,contact:a.clearance,reversing:a.reversing,pass:a.through===true}:null
}
