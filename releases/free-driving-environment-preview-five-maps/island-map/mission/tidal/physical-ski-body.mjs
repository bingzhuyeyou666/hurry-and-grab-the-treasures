
export const STEP=1/120, VISUAL_SCALE=.64;
export const STILL_WATER_Y=0; // Same datum as the original Tide Port water plane.
// The existing stopped indicator and genuine reverse admission share the
// actual planar (world) stop threshold. Signed forward motion alone is
// not a stop; a collision can leave significant sideways/astern motion.
export const TRUE_SKI_REVERSE_REST=.086;
export function trueSkiReversePressAllowed(api,state,brake,gas,longitudinal,planar){
 if(brake&&((!state.held&&planar>TRUE_SKI_REVERSE_REST)||gas))state.stopOnly=true;
 // Keep the existing per-press priority and forward-velocity guard.
 return api.reversePressAllowed(state,brake,gas,longitudinal,.09);
}
export function trueSkiReverseDwell(allow,wasReverse,longitudinal,planar,hold,dt){
 const ready=wasReverse?(Math.abs(longitudinal)<.09||longitudinal<-.07):planar<=TRUE_SKI_REVERSE_REST;
 return allow&&ready?hold+dt:0;
}

const point=(x=0,y=0,z=0)=>({x,y,z});
const rotate=({x,y,z},q)=>{
 const i=2*(q.y*z-q.z*y),j=2*(q.z*x-q.x*z),k=2*(q.x*y-q.y*x);
 return point(x+q.w*i+q.y*k-q.z*j,y+q.w*j+q.z*i-q.x*k,z+q.w*k+q.x*j-q.y*i);
};
const add=(a,b)=>point(a.x+b.x,a.y+b.y,a.z+b.z);
const sc=(a,k)=>point(a.x*k,a.y*k,a.z*k);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const qYaw=yaw=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)});
const floats=[point(-.307,-.109,-.589),point(.307,-.109,-.589),point(-.307,-.116,.646),point(.307,-.116,.646)];
const jet=point(0,.058,.831),keel=point(0,-.075,.31);
const MASS=1.84,GRAVITY=9.81,EQ_DRAFT=.088;
// No external new hull asset. Fit a convex envelope to the original lower
// shell's actual mesh vertices; the cockpit above y=.80m is visual only.
export function originalSkiHull(bytes){
 const u=bytes instanceof ArrayBuffer?new Uint8Array(bytes):bytes;
 const d=new DataView(u.buffer,u.byteOffset,u.byteLength);
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)throw Error('expected water-ski GLB 2');
 const jsonN=d.getUint32(12,true),g=JSON.parse(new TextDecoder().decode(u.subarray(20,20+jsonN)));
 const shell=g.nodes.find(x=>x.name==='AR_water-ski.batched shell');
 if(!shell||shell.translation||shell.scale||shell.rotation)throw Error('stock jet ski shell mismatch');
 const base=28+jsonN,positions=[],names=new Set();
 const fit=new Set(['graphite','slate','ash','basalt','ivory','chalk','warm','shadow','orange','sun','oxide','pit','blue trim']);
 const seen=new Set();
 const box={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(const prim of g.meshes[shell.mesh].primitives){
  const name=g.materials[prim.material].name;if(!fit.has(name))continue;names.add(name);
  const a=g.accessors[prim.attributes.POSITION],bv=g.bufferViews[a.bufferView];
  if(a.componentType!==5126||a.type!=='VEC3'||bv.buffer!==0)throw Error('unexpected original hull accessor');
  const stride=bv.byteStride??12,start=base+(bv.byteOffset??0)+(a.byteOffset??0);
  for(let i=0;i<a.count;i++){
   const raw=[0,4,8].map(k=>d.getFloat32(start+i*stride+k,true));
   if(raw[1]>.80)continue;
   const clean=raw.map(x=>Math.round(x*VISUAL_SCALE*1e5)/1e5),id=clean.join(':');
   if(seen.has(id))continue;seen.add(id);positions.push(...clean);
   clean.forEach((v,j)=>{box.min[j]=Math.min(box.min[j],v);box.max[j]=Math.max(box.max[j],v);});
  }
 }
 if(positions.length<900||box.min[2]>-1.10||box.max[2]<1.03||box.max[0]<.41)throw Error('original stock lower hull out of fit');
 return {vertices:new Float32Array(positions),bounds:box,materials:[...names]};
}

export function makePhysicalSki({R,practiceWorld:r,start,geometry,banks,terminals,brakeAPI,warmupSteps=150,formalDrive=null}){
 const w=r.world,added=[];
 const old={solver:w.numSolverIterations,substeps:w.maxCcdSubsteps,dt:w.timestep,gate:r.gate.isEnabled(),water:r.waterBoundaries.map(c=>c.isEnabled()),floor:r.refs.get(r.floor.handle)};
 const addStatic=(c,id)=>{added.push(c);r.refs.set(c.handle,{id});};
 w.timestep=STEP;w.numSolverIterations=10;w.maxCcdSubsteps=4;
 for(const c of r.waterBoundaries)c.setEnabled(true);
 r.gate.setEnabled(false); // Explicitly open port in unscored practice.
 for(const b of banks){
  const c=w.createCollider(R.ColliderDesc.trimesh(b.vertices,b.indices,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.48).setContactSkin(.001));
  addStatic(c,b.id);
 }
 for(const x of terminals){
  const c=w.createCollider(R.ColliderDesc.cuboid(x.w*.5,x.h*.5,x.d*.5).setTranslation(x.x,x.y,-x.s).setFriction(.32));
  addStatic(c,x.id);
 }
 r.refs.set(r.floor.handle,{id:'original-road-and-dock-deck'});
 const q=qYaw(start.yaw),body=w.createRigidBody(R.RigidBodyDesc.dynamic()
  .setTranslation(start.x,start.y,start.z).setRotation(q).setCanSleep(false).setSoftCcdPrediction(.14).setCcdEnabled(true)
  .setLinearDamping(.035).setAngularDamping(.235)
  .setAdditionalMassProperties(MASS,point(0,.051,.022),point(.68,.73,.18),qYaw(0)));
 const fit=R.ColliderDesc.convexHull(geometry.vertices);
 if(!fit)throw Error('original water-ski lower convex hull rejected');
 const hull=w.createCollider(fit.setMass(0).setRestitution(.028).setFriction(.29).setContactSkin(.0011)
  .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(.014),body);
 const queue=new R.EventQueue(true);
 body.recomputeMassPropertiesFromColliders();
 const mass=body.mass(),brakeIntent=brakeAPI.createBrakeIntent();
 let reports=[],tick=0,reverseHold=0,reverse=false,helm=0,applied={thrust:0,buoyancy:0,wetCells:0,jetWater:0},maxPenetration=0;
 const face=()=>rotate(point(0,0,-1),body.rotation());
 const yaw=()=>{const f=face();return Math.atan2(-f.x,-f.z)};
 const nudge=(a,b,d)=>a+clamp(b-a,-d,d);
 function groundUnder(){
  const p=body.translation(),query=w.castRay(new R.Ray(point(p.x,6,p.z),point(0,-1,0)),20,true,undefined,undefined,hull,body,c=>r.refs.has(c.handle));
  if(!query)return null;return {id:r.refs.get(query.collider.handle)?.id,y:6-query.timeOfImpact};
 }
 function contacts(){
  const result=[];
  w.contactPairsWith(hull,other=>{
   const id=r.refs.get(other.handle)?.id;
   if(!id)return;
   // The shape distance is evaluated at the actual resolved pose. The
   // solver manifold also supplies real impulses for curved shore triangles.
   const exact=hull.contactCollider(other,.003);
   let impulse=0,points=0,solverClearance=Infinity,loaded=0;
   w.contactPair(hull,other,c=>{
    for(let i=0;i<c.numContacts();i++){
     const j=Math.max(0,c.contactImpulse(i));impulse+=j;if(j>1e-6)loaded++;
     points++;solverClearance=Math.min(solverClearance,c.contactDist(i));
    }
    for(let i=0;i<c.numSolverContacts();i++)solverClearance=Math.min(solverClearance,c.solverContactDist(i));
   });
   if(!points||(!(impulse>1e-6)&&!exact))return;
   const clearance=exact?.distance??solverClearance;
   if(exact)maxPenetration=Math.max(maxPenetration,-clearance);
   result.push({id,clearance,kind:exact?'actual-pose':'solver-manifold',solverClearance,impulse,points,loaded});
  });
  return result;
 }
 function read(){
  const p=body.translation(),rot=body.rotation(),vel=body.linvel(),f=face(),up=rotate(point(0,1,0),rot),dir=yaw();
  return {tick,t:tick*STEP,pos:p,rot,station:-p.z,yaw:dir,pitch:Math.asin(clamp(f.y,-1,1)),bank:Math.atan2(dot(up,point(Math.cos(dir),0,-Math.sin(dir))),up.y),forward:f,velocity:vel,angular:body.angvel(),
   signed:(vel.x*f.x+vel.z*f.z)/Math.max(.015,Math.hypot(f.x,f.z)),speed:Math.hypot(vel.x,vel.z),reverseReady:Math.hypot(vel.x,vel.z)<=TRUE_SKI_REVERSE_REST&&applied.wetCells>0,mass,reverse,helm,...applied,forces:reports,contacts:contacts(),maximumOverlap:maxPenetration};
 }
 function advance(input={}){
  const p=body.translation(),q=body.rotation(),vel=body.linvel(),at=local=>add(p,rotate(local,q));
  const f=rotate(point(0,0,-1),q),right=rotate(point(1,0,0),q);
  const flat=point(f.x,0,f.z),l=Math.hypot(flat.x,flat.z),front=sc(flat,1/Math.max(.02,l)),side=point(-front.z,0,front.x);
  const longitudinal=dot(vel,front),lateral=dot(vel,side);
  const gas=!!input.gas,brake=!!input.brake;
  const left=(+!!input.left)-(+!!input.right);
  const planar=Math.hypot(vel.x,vel.z);
  const allow=trueSkiReversePressAllowed(brakeAPI,brakeIntent,brake,gas,longitudinal,planar);
  reverseHold=trueSkiReverseDwell(allow,reverse,longitudinal,planar,reverseHold,STEP);
  reverse=allow&&reverseHold>=.33;
  const braking=brake&&!reverse||gas&&longitudinal<-.09;
  const steeringCap=.48-.24*clamp(Math.abs(longitudinal)/16,0,1);
  helm=nudge(helm,left*steeringCap,STEP*(left?3.0:4.8));
  body.resetForces(true);body.resetTorques(true);
  let buoyancy=0,wetCells=0;
  for(const local of floats){
   const a=at(local),depth=STILL_WATER_Y-a.y;
   if(depth<=0)continue;
   wetCells++;
   const v=body.velocityAtPoint(a);
   const force=mass*GRAVITY*.25*clamp(depth/EQ_DRAFT-v.y*1.56*clamp(depth/EQ_DRAFT,0,1),0,2.35);
   buoyancy+=force;body.addForceAtPoint(point(0,force,0),a,true);
  }
  const wet=wetCells/4,ankle=at(keel);
  const stroke=clamp((STILL_WATER_Y-(at(point(0,-.08,.73)).y))/.08,0,1),jetWater=wet*stroke;
  // Hydrodynamic resistance acts on true lateral and longitudinal velocity,
  // not a path tangent. Braking dissipates velocity; a new press at rest
  // opens the reverse bucket. Turn authority at idle requires actual flow.
  const dragLong=longitudinal*(.19+.019*Math.abs(longitudinal)+(braking?3.9:0));
  const dragSide=lateral*(2.0+.13*Math.abs(longitudinal)+(braking?1.05:0));
  body.addForceAtPoint(sc(add(sc(front,dragLong),sc(side,dragSide)),-mass*wet),ankle,true);
  const angular=body.angvel();
  body.addTorque(sc(angular,-wet*mass*.43),true);
  const normal=(gas&&!braking?11.1*clamp(1-(Math.max(0,longitudinal)/19)**4,0,1):0);
  const backing=reverse?-3.9*clamp(1-(Math.max(0,-longitudinal)/3.1)**3,0,1):0;
  let magnitude=mass*(normal+backing)*jetWater;
  if(formalDrive&&gas&&!braking){
   const speed=Math.hypot(vel.x,vel.z),cap=formalDrive();
   const governor=clamp((cap-speed)/.85,0,1),hydraulic=clamp(jetWater/.52,0,1);
   // The optional formal boat needs the old playable speed envelope.
   // Apply finite motor force at the nozzle; no coordinate or speed writes.
   const effort=Math.min(29,10.7+Math.max(0,dragLong)+.035*Math.max(0,longitudinal));
   magnitude=mass*effort*governor*hydraulic;
  }
  const nozzleYaw=helm*(reverse?.74:1);
  const drive=add(sc(f,Math.cos(nozzleYaw)),sc(right,Math.sin(nozzleYaw)));
  body.addForceAtPoint(sc(drive,magnitude),at(jet),true);
  const passive=mass*wet*.047*longitudinal*Math.abs(longitudinal)*Math.sin(helm)*(gas&&!braking?.20:braking?.44:1);
  body.addForceAtPoint(sc(side,passive),at(point(0,-.074,.685)),true);
  w.step(queue);
  reports=[];queue.drainContactForceEvents(e=>{
   const key=e.collider1()===hull.handle?e.collider2():e.collider1(),id=r.refs.get(key)?.id;
   if(id)reports.push({id,force:e.totalForceMagnitude(),impulse:e.totalForceMagnitude()*STEP,normal:e.maxForceDirection()});
  });
  tick++;applied={thrust:magnitude,wetCells,buoyancy,jetWater};
  return read();
 }
 for(let i=0;i<warmupSteps;i++)advance({});
 tick=0;maxPenetration=0;
 return {advance,read,groundUnder,body,hull,inheritBrake(held){if(held)Object.assign(brakeIntent,{held:true,stopOnly:true})},release(action){if(action===undefined||action==='brake'){brakeAPI.releaseBrakeIntent(brakeIntent);reverse=false;reverseHold=0}},free(){
  queue.free();w.removeRigidBody(body);
  for(const c of added){r.refs.delete(c.handle);w.removeCollider(c,true);}
  if(old.floor)r.refs.set(r.floor.handle,old.floor);else r.refs.delete(r.floor.handle);
  r.gate.setEnabled(old.gate);r.waterBoundaries.forEach((c,i)=>c.setEnabled(old.water[i]));
  w.numSolverIterations=old.solver;w.maxCcdSubsteps=old.substeps;w.timestep=old.dt;
 },actualColliderCount:r.refs.size};
}

