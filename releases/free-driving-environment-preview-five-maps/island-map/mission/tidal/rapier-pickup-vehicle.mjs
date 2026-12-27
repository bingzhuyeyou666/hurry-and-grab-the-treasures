// Optional practice and formal Tide Port pickup. This module only owns forces; it never judges the mission.
// All coordinates come from the original production Tide Port world and
// the original pickup's four GLB pivots. UI controls request forces only.
export const STEP=1/120,MODEL_SCALE=.394,RADIUS=.5902196764945984*MODEL_SCALE;
export const PATCH_ANCHORS=Object.freeze([
 [-1.013,.584,-1.720],[1.013,.584,-1.720],[-1.013,.584,1.760],[1.013,.584,1.760]
].map(v=>Object.freeze(v.map(x=>x*MODEL_SCALE))));
const rest=.127,down={x:0,y:-1,z:0},wheelAxis={x:1,y:0,z:0};
export const TRUE_PICKUP_REVERSE_REST=.074;
// Signed nose speed can vanish while the original rigid vehicle is still
// moving across the road after real rail contact. A first brake during
// that actual motion is a stop request for the complete depression.
export function truePickupReversePressAllowed(api,state,brake,gas,longitudinal,planar){
 if(brake&&((!state.held&&planar>=TRUE_PICKUP_REVERSE_REST)||gas))state.stopOnly=true;
 return api.reversePressAllowed(state,brake,gas,longitudinal,TRUE_PICKUP_REVERSE_REST);
}
export function truePickupReverseDwell(allow,wasReverse,longitudinal,planar,held,dt){
 const signedReady=Math.abs(longitudinal)<TRUE_PICKUP_REVERSE_REST||wasReverse&&longitudinal<-.07;
 return allow&&signedReady&&(wasReverse||planar<TRUE_PICKUP_REVERSE_REST)?held+dt:0;
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const approach=(v,w,d)=>v+clamp(w-v,-d,d);
const rotation=yaw=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)});
function forward(q){return {x:-2*(q.x*q.z+q.w*q.y),y:-2*(q.y*q.z-q.w*q.x),z:-(1-2*(q.x*q.x+q.y*q.y))};}
const PLANES=Object.freeze([
 // The stock closed mesh is approximately X ±.489, Y .171–.906,
 // Z -1.152–1.107. The width .536 is the original game's pickup
 // collision envelope (includes mirrors + tolerance). A literal narrow
 // lower shell let the pickup through the existing ATV-only 1.05u gate.
 {id:'lower-original-shell',x:0,y:.367,z:-.0225,hx:.536,hy:.196,hz:1.1295},
 {id:'original-cab',x:0,y:.670,z:-.155,hx:.426,hy:.225,hz:.490}
]);
export const PROTOTYPE_PARTS=PLANES;
export function makePhysicalPickup({R, Race, practiceWorld, setStart, brakeAPI}){
 const r=practiceWorld??new Race({atvTrial:true}), w=r.world;
 const {createBrakeIntent,releaseBrakeIntent}=brakeAPI;
 const pose=setStart;
 if(![pose.x,pose.y,pose.z,pose.yaw].every(Number.isFinite))throw Error('Original Tide Port pose required.');
 w.timestep=STEP;w.numSolverIterations=12;
 const body=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pose.x,pose.y+.042,pose.z)
  .setRotation(rotation(pose.yaw)).setCanSleep(false).setLinearDamping(.15).setAngularDamping(.55).setCcdEnabled(true).setSoftCcdPrediction(.24));
 const shells=PLANES.map(p=>{const coll=w.createCollider(R.ColliderDesc.cuboid(p.hx,p.hy,p.hz).setTranslation(p.x,p.y,p.z)
  .setMass(p.id==='original-cab'?.19:1.68).setFriction(.36).setRestitution(.025).setContactSkin(.001),body);
  return {part:p.id,coll};});
 const mass=body.mass(),car=w.createVehicleController(body);
 car.indexUpAxis=1;car.setIndexForwardAxis=2;
 const points=PATCH_ANCHORS.map(([x,y,z])=>({x,y:y+rest,z}));
 points.forEach((p,i)=>{
  car.addWheel(p,down,wheelAxis,rest,RADIUS);
  car.setWheelSuspensionStiffness(i,49);
  car.setWheelSuspensionCompression(i,4.35);
  car.setWheelSuspensionRelaxation(i,5.1);
  car.setWheelMaxSuspensionTravel(i,.134);
  car.setWheelMaxSuspensionForce(i,52);
  car.setWheelFrictionSlip(i,1.22);
  car.setWheelSideFrictionStiffness(i,1.05);
 });
 let steer=0,brakeHeld=0,reversing=false,step=0,maximumOverlap=0,floorLoss=0;
 const brakeIntent=createBrakeIntent(),obstacles=r.refs;
 const onRealDeck=c=>c.handle===r.floor.handle;
 // Attached fixture query and wheel telemetry only read from Rapier; no
 // pose/velocity setters or artificial recovery exist after initialization.
 function physicalContacts(){
  const hit=[];
  for(const {part,coll} of shells)w.contactPairsWith(coll,other=>{
   const o=obstacles.get(other.handle);
   if(!o)return;
   const c=coll.contactCollider(other,.0022);if(c?.distance<=.0022){
    maximumOverlap=Math.max(maximumOverlap,Math.max(0,-c.distance));
    let loaded=0,contactPoints=0;
    w.contactPair(coll,other,m=>{for(let i=0;i<m.numContacts();i++){loaded+=Math.max(0,m.contactImpulse(i));contactPoints++;}});
    hit.push({id:o.id,part,clearance:c.distance,contactPoints,impulse:loaded});
   }
  });
  return hit;
 }
 function wheelRead(i){
  const touching=car.wheelIsInContact(i),collider=car.wheelGroundObject(i);
  const contact=touching&&collider?.handle===r.floor.handle;
  return {ground:contact,hit:contact?car.wheelContactPoint(i):null,force:contact?car.wheelSuspensionForce(i):0,
   localCenter:{...points[i],y:points[i].y-(car.wheelSuspensionLength(i)??rest)},steer:car.wheelSteering(i)??0,
   spin:car.wheelRotation(i)??0,forwardImpulse:car.wheelForwardImpulse(i)??0,sideImpulse:car.wheelSideImpulse(i)??0};
 }
 function read(){
  const loc=body.translation(),q=body.rotation(),lin=body.linvel(),f=forward(q),contacts=physicalContacts(),wheels=points.map((_,i)=>wheelRead(i));
  return {present:true,time:step*STEP,pos:loc,rot:q,forward:f,yaw:Math.atan2(-f.x,-f.z),velocity:lin,speed:lin.x*f.x+lin.y*f.y+lin.z*f.z,planar:Math.hypot(lin.x,lin.z),
   angular:body.angvel(),wheels,hits:contacts,maximumOverlap,floorLoss,mass,reversing,steer,groundCount:wheels.filter(v=>v.ground).length,
   engineForce:points.map((_,i)=>car.wheelEngineForce(i)),brakeImpulse:points.map((_,i)=>car.wheelBrake(i))};
 }
 function advance(input={},parking=false){
  const q=body.rotation(),speed=body.linvel(),nose=forward(q);
  const signed=speed.x*nose.x+speed.y*nose.y+speed.z*nose.z;
  const pedal=!!input.brake,gas=!!input.gas,move=(+!!input.left)-(+!!input.right);
  const planar=Math.hypot(speed.x,speed.z);
  const allow=!parking&&truePickupReversePressAllowed(brakeAPI,brakeIntent,pedal,gas,signed,planar);
  brakeHeld=truePickupReverseDwell(allow,reversing,signed,planar,brakeHeld,STEP);
  reversing=allow&&brakeHeld>=.25;
  const braking=parking||pedal&&!reversing||gas&&signed<-.075;
  const steeringLimit=Math.min(.54,Math.atan(7.2*1.37112/Math.max(1,signed*signed+.35)));
  steer=approach(steer,move*steeringLimit,STEP*(move?2.5:3.65));
  const forwardCap=14.6,reverseCap=3.8;
  const requested=reversing?-mass*4.7*clamp(1-(Math.abs(signed)/reverseCap)**3,0,1)
   :gas&&!braking?mass*8.35*clamp(1-(signed/forwardCap)**4,0,1):0;
  const stop=Math.abs(signed)>.056||Math.hypot(speed.x,speed.z)>.065?15.2:11;
  for(let i=0;i<4;i++){
   car.setWheelSteering(i,i<2?steer:0);
   car.setWheelEngineForce(i,i<2?requested*.24:requested*.26);
   car.setWheelBrake(i,braking?mass*stop*.25*STEP:0);
  }
  car.updateVehicle(STEP,undefined,undefined,onRealDeck);
  w.step();
  if(!points.some((_,i)=>car.wheelIsInContact(i)))floorLoss++;
  step++;
  return read();
 }
 // Establish queries with zero propulsion from the unaltered start.
 w.step();for(let i=0;i<90;i++)advance();step=0;floorLoss=0;
 return {read,advance,holdParkingBrake:()=>advance({},true),inheritBrake(){Object.assign(brakeIntent,{held:true,stopOnly:true});},release(a){if(a===undefined||a==='brake'){releaseBrakeIntent(brakeIntent);brakeHeld=0;reversing=false;}},free(){w.removeVehicleController(car);if(practiceWorld)w.removeRigidBody(body);else r.free();},
  floor:r.floor.handle,colliderCount:r.refs.size,originalWorld:r};
}
