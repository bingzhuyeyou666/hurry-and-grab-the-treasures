// GAME ONLY: a free rigid-body motorcycle, driven by two ray-supported
// single-contact tire approximations. No route reference/pose write after spawn.
const vec=(x=0,y=0,z=0)=>({x,y,z});
const add=(a,b)=>vec(a.x+b.x,a.y+b.y,a.z+b.z), mul=(a,n)=>vec(a.x*n,a.y*n,a.z*n);
const sub=(a,b)=>add(a,mul(b,-1)), dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const mag=a=>Math.hypot(a.x,a.y,a.z), unit=a=>mul(a,1/(mag(a)||1));
const cross=(a,b)=>vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
const flat=(a,n)=>sub(a,mul(n,dot(a,n))), clamp=(a,k,j)=>Math.min(j,Math.max(k,a));
const approach=(a,b,dt)=>a+clamp(b-a,-dt,dt);
const rotate=(v,q)=>{const k=vec(q.x,q.y,q.z),a=mul(cross(k,v),2);return add(v,add(mul(a,q.w),cross(k,a)));};
export const BIKE_HZ=120;
const DT=1/BIKE_HZ, MASS=20, G=6.4746, PI=Math.PI;
const worldUp=vec(0,1,0), localFront=vec(0,0,-1), localRight=vec(-1,0,0);
const massCenter=vec(0,.298,.026), limits={forward:2.88,walk:.43};
export function createDynamicMotorcycle(R,{ground,solids=[],bodyCloud,wheels,seed,verticalFloor=2.38}){
 if(wheels?.length!==2||!ground.length||bodyCloud.length<24)throw new Error('Original wheel/deck geometry required');
 const {x:ox,z:oz}=seed,OY=seed.y;
 const world=new R.World(vec(0,-G,0));
 world.timestep=DT;world.numSolverIterations=8;world.maxCcdSubsteps=3;
 const tags=new Map(), groundIds=new Set();
 const queue=new R.EventQueue(true);
 function mesh(tris,id,driveable=false){
  const verts=new Float32Array(tris.flat(1).map((v,i)=>v-[ox,OY,oz][i%3]));
  const ids=Uint32Array.from({length:verts.length/3},(_,i)=>i);
  const d=R.ColliderDesc.trimesh(verts,ids,R.TriMeshFlags.MERGE_DUPLICATE_VERTICES|R.TriMeshFlags.FIX_INTERNAL_EDGES)
   .setFriction(driveable?.73:.57).setRestitution(0);
  const col=world.createCollider(d);
  tags.set(col.handle,id);if(driveable)groundIds.add(col.handle);
 }
 for(const g of ground)mesh(g.tris,g.id,true);
 for(const s of solids){
  if(s.tris)mesh(s.tris,s.id);
  else {
   const halfH=(s.y1-s.y0)*.5;
   const d=R.ColliderDesc.cuboid(s.w,halfH,s.l).setTranslation(s.x-ox,(s.y0+s.y1)*.5-OY,s.z-oz)
    .setRotation({x:0,y:Math.sin(s.h/2),z:0,w:Math.cos(s.h/2)}).setFriction(.63);
   tags.set(world.createCollider(d).handle,s.id);
  }
 }
 const front=wheels[0],rear=wheels[1],wheelbase=rear.z-front.z;
 const heading=seed.h+PI;
 const q0={x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)};
 const rigid=world.createRigidBody(R.RigidBodyDesc.dynamic().setRotation(q0)
  .setTranslation(0,.017,0).setCanSleep(false).setCcdEnabled(true)
  .setLinearDamping(.025).setAngularDamping(.105)
  .setAdditionalMassProperties(MASS,massCenter,vec(2.65,3.35,1.63),{x:0,y:0,z:0,w:1}));
 const shell=R.ColliderDesc.convexHull(new Float32Array(bodyCloud));
 if(!shell)throw new Error('Motorcycle convex envelope could not be fitted from stock GLB');
 const addBody=d=>world.createCollider(d.setDensity(0).setFriction(.48).setRestitution(0)
  .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(.08),rigid);
 const added=[addBody(shell)];
 // Stock tread-sized cylinders act as hard-stop hulls, not drive wheels.
 // The 1.5% radial chamfer lets the rays handle tire compliance and roll.
 for(const w of wheels){
  const d=R.ColliderDesc.cylinder(w.width*.5,w.r*.985).setTranslation(0,w.y,w.z)
   .setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2});added.push(addBody(d));
 }
 const bodyIds=new Set(added.map(a=>a.handle));
 let wheel=0,nudge=0,walking=false,driveMode='release',failure=null,unloaded=0,steps=0,traveled=0,driveForce=0,contacts=[],hits=[],support=[];
 world.step(queue);queue.clear();
 let last=rigid.translation();
 function read(){
  const p=rigid.translation(),q=rigid.rotation(),v=rigid.linvel(),n=rotate(worldUp,q),f=rotate(localFront,q);
  const g=unit(flat(f,worldUp)),rr=unit(cross(worldUp,g));
  const speed=dot(v,g),lean=Math.atan2(dot(n,rr),n.y);
  return {x:p.x+ox,y:p.y+OY,z:p.z+oz,q:{x:q.x,y:q.y,z:q.z,w:q.w},h:Math.atan2(f.x,f.z),lean,pitch:Math.asin(clamp(f.y,-1,1)),
   speed,groundSpeed:Math.hypot(v.x,v.z),vel:{x:v.x,y:v.y,z:v.z},wheel,walking,driveMode,driveForce,steps,traveled,failure,
   tire:support.map(w=>({id:w.id,y:w.p.y+OY,load:w.load,slip:w.slip,supportTravel:w.travel})),
   contacts:contacts.slice(),impacts:hits.slice()};
 }
 const release=()=>{nudge=0;walking=false;driveMode='release';};
 return {read,release,releaseParkingChord:()=>{nudge=0;walking=false;},step(input={}){
  steps++;
  const q=rigid.rotation(),p=rigid.translation(),v=rigid.linvel(),a=rigid.angvel();
  const forward=rotate(localFront,q),up=rotate(worldUp,q),right=rotate(localRight,q);
  const flatF=unit(flat(forward,worldUp)),flatR=unit(cross(worldUp,flatF));
  const speed=dot(v,flatF),fast=Math.abs(speed),lean=Math.atan2(dot(up,flatR),up.y);
  if(input.brake&&input.reverse&&!input.gas&&!failure){
   if(Math.hypot(v.x,v.z)<.047||walking)nudge++;
  }else nudge=0;
  walking=nudge>42&&!failure;
  const steer=Number(!!input.left)-Number(!!input.right);
  const cap=Math.min(.579-.102*clamp(fast/2.88,0,1),Math.atan(2.42*wheelbase/Math.max(.15,fast*fast)));
  wheel=approach(wheel,steer*cap,DT*(steer===0?4.7:fast<.46?3.6:2.95));
  // Only this articulated wheel collider turns on its mounting axis.
  // No body transform is changed after spawn.
  const sy=Math.sin(wheel/2)*Math.SQRT1_2,cy=Math.cos(wheel/2)*Math.SQRT1_2;
  added[1].setRotationWrtParent({x:sy,y:sy,z:cy,w:cy});
  rigid.resetForces(true);rigid.resetTorques(true);
  support=[];driveForce=0;
  const worldCOM=add(p,rotate(massCenter,q));
  const rollMoment=[];
  for(let i=0;i<2;i++){
   const w=wheels[i],axle=add(p,rotate(vec(0,w.y,w.z),q));
   const rayOrigin=add(axle,mul(worldUp,.088)),ray=new R.Ray(rayOrigin,vec(0,-1,0));
   const axis=i===0?add(mul(right,Math.cos(wheel)),mul(forward,-Math.sin(wheel))):right;
   const widthProjection=Math.sqrt(Math.max(0,1-axis.y*axis.y));
   const projectedRadius=w.r*widthProjection+w.width*.5*Math.abs(axis.y);
   const hit=world.castRayAndGetNormal(ray,projectedRadius+.145,true,undefined,undefined,undefined,rigid,c=>groundIds.has(c.handle));
   if(!hit)continue;
   const pt=ray.pointAt(hit.timeOfImpact);
   const n=hit.normal.y<0?mul(hit.normal,-1):hit.normal;
   if(n.y<.63)continue;
   const travel=projectedRadius+.027-(hit.timeOfImpact-.088);
   const velAt=add(v,cross(a,sub(pt,worldCOM)));
   const load=clamp(4300*travel-100*dot(velAt,n),0,247);
   if(load===0)continue;
   const face=i===0?add(mul(forward,Math.cos(wheel)),mul(right,Math.sin(wheel))):forward;
   const direction=unit(flat(face,n)),lateral=unit(cross(n,direction));
   const slip=dot(velAt,lateral),vLong=dot(velAt,direction);
   const motor=!failure&&!input.brake&&input.gas?clamp((limits.forward-vLong)*155,0,MASS*2.70):0;
   const resistance=failure?66:walking?2.6:input.brake?(.34*MASS/DT):input.gas?1.05:7.6;
   let longitudinal=walking?(i===1?clamp((-limits.walk-vLong)*125,-MASS*2.4,MASS*2.4):0)
    :i===1?motor:0;
   longitudinal-=clamp(vLong*resistance,-MASS*1.77,MASS*1.77);
   const grip=Math.max(.06,Math.tanh(fast*4.5));
   let side=-slip*(i===0?115:155)*grip;
   // A turned front wheel while parked cannot yaw or propel the body;
   // this low-speed side stabilizer dissipates drift but reads no steering.
   if(fast<.13)side=-dot(velAt,unit(cross(n,unit(flat(forward,n)))))*59;
   if(failure){side=0;longitudinal=0;}
   const budget=load*(i===0?.87:.93),usage=Math.hypot(longitudinal,side);
   if(usage>budget){longitudinal*=budget/usage;side*=budget/usage;}
   const tireForce=add(mul(direction,longitudinal),mul(lateral,side));
   rigid.addForceAtPoint(add(mul(n,load),tireForce),pt,true);
   rollMoment.push(dot(cross(sub(pt,worldCOM),tireForce),flatF));
   support.push({i,p:pt,load,slip,travel,id:tags.get(hit.collider.handle)});
   driveForce+=longitudinal;
  }
  driveMode=failure?'failed':walking?'walking':input.brake?'brake':input.gas?'gas':'release';
  if(support.length===0)unloaded++;else unloaded=0;
  if(!failure&&(Math.abs(lean)>.76||unloaded>18||p.y+OY<verticalFloor))failure=Math.abs(lean)>.76?'fallen':'off-deck';
  // Game-speed balance is limited torque, only while on both wheels. The
  // lean command is derived from actual motion/turn rate, not pressed keys.
  // The chassis can roll over at the edge or under a hard side contact.
  if(failure)driveMode='failed';
  if(!failure&&support.length===2){
   const yaw=dot(a,worldUp);
   const target=clamp(Math.atan2(speed*yaw,G),-.42,.42)*clamp((fast-.45)/.80,0,1);
   const subtractMoment=rollMoment.reduce((a,b)=>a+b,0)*.84;
   const rollTorque=clamp(-(target-lean)*52-dot(a,flatF)*16-subtractMoment,-26,26);
   rigid.addTorque(mul(flatF,rollTorque),true);
  }
  world.step(queue);
  const j=rigid.translation();
  traveled+=Math.hypot(j.x-last.x,j.z-last.z);last=j;
  contacts=[];
  queue.drainContactForceEvents(e=>{
   const a=e.collider1(),b=e.collider2(),other=bodyIds.has(a)?b:bodyIds.has(b)?a:null;
   if(other==null)return;
   const id=tags.get(other);if(!id)return;
   const torque=e.totalForceMagnitude();
   contacts.push({id,impulse:torque*DT});
   if(!groundIds.has(other)&&torque*DT>1.5){hits.push({id,impulse:torque*DT,step:steps,preSpeed:speed});if(hits.length>32)hits.shift();}
  });
  return read();
 },dispose(){queue.free();world.free();}};
}
