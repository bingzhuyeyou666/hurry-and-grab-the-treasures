import {physicalSkiPracticeClass} from './physical-ski-practice.mjs'
import {deployFormalSki} from './formal-rapier-ski.mjs'
import {deployFormalPickup} from './formal-rapier-pickup.mjs'
import {registerPickupPracticeLand,releasePickupLand} from './physical-land-registry.mjs'
import {installATVApronShoulder,removeATVApronShoulder} from './atv-apron-shoulder.mjs'
import {physicalPickupPracticeClass} from './physical-pickup-practice.mjs'
import {createAirBoost,AIR_BOOST_PROFILE} from '../arcade-air-boost.mjs'
import {createHeldFlightEnergy} from '../keyboard-led-flight.mjs'
import {clearPhysicalRecovery,preparePhysicalRecovery,admitPhysicalContact,stepPhysicalFinish,physicalRecoveryPose} from './physical-recovery.mjs'
import {releaseBrakeIntent} from '../maps/free-pickup-brake-intent.mjs'
import {initTruck,tickTruck} from './default-pickup-contact.mjs'
import {addWaterBoundaries,beginBoat,stopBoat,freeBoatStep,slowBoat,OUTLET} from './tidal-water-collision.mjs'
import {placeParkedAirframe,clearParkedAirframe} from './parked-airframe.mjs'
import {initialFlight,flightStep,flightAdvice} from './flight-world.mjs'
import {ATV_DOCK,PICKUP_DOCK_MAX,atvDockWindow} from './atv-dock-feedback.mjs'
import {beginPursuit,fleetPose,advancePursuit,catchWindow,pursuedExit,pursuitHint} from '../maps/sea-pursuit.mjs'
import {freshIntercept,tickIntercept,interceptState} from './intercept.mjs'
import R from '@dimforge/rapier3d-compat'
import {V,DT,TIDE,LIMIT,ASSISTED_LIMIT,SWITCH_A,SWITCH_B,clamp,ease,axis,point,margin,deck,solids,course,rings,target} from './routes.mjs'
import {ATV,PICKUP} from './atv-course.mjs'
import {addTrialCourse,spawnATV,stepATV,atvState} from './atv-physics.mjs'
const Y=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)})
let physics;
export function initPhysics(){return physics??=R.init().then(()=>R.version())}
export class Race{
 static atvPracticeClass(){return TidalATVPractice;}
 static physicalSkiPracticeClass(){return physicalSkiPracticeClass(Race,R);}
 static physicalPickupPracticeClass(){return physicalPickupPracticeClass(Race,R);}
 constructor(options={}){
  this.options={atvTrial:options.atvTrial===true,freeAir:options.freeAir===true,freeBoat:options.freeBoat===true,freeTruck:options.freeTruck===true,manualDock:options.manualDock===true};this.initialManualDock=this.options.manualDock;this.landVehicle=PICKUP;
  const world=this.world=new R.World({x:0,y:-9.81,z:0});
  world.timestep=DT;world.maxCcdSubsteps=4;
  const ground=deck();this.floor=world.createCollider(R.ColliderDesc.trimesh(ground.position,ground.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0).setContactSkin(.001));
  this.refs=new Map;this.parkedBodies=[];
  for(const o of solids){
   const {center:c,half:h}=o;
   const col=world.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(c.x,c.y,c.z).setRotation(Y(o.yaw)).setFriction(.25));
   if(o.type==='gate')this.gate=col;
   this.refs.set(col.handle,o);
  }
  if(this.options.atvTrial)this.trialObjs=addTrialCourse(this);
  this.waterBoundaries=this.options.freeBoat?addWaterBoundaries(this):[];
  this.reset()
 }
 free(){this.formalRigidTruck?.free();this.formalRigidTruck=null;this.formalRigidSki?.free();this.formalRigidSki=null;this.clearFormalPickupLand();this.formalPickupLandSource=null;this.clearFormalATVLand();this.formalATVLandSource=null;this.world.free()}
 setIntercept(enabled,key=''){
  if(this.stage!=='air'||this.ticks!==0||(enabled&&this.formalRapierSki))return false;
  this.intercept=freshIntercept(enabled===true,key);if(enabled===true){this.assistedClock=false;this.physicalFinish=false;}return true
 }
 get deadline(){return this.assistedClock?ASSISTED_LIMIT:LIMIT}
 setClockAssist(enabled){
  if(this.stage!=='air'||this.ticks!==0||this.intercept.enabled)return false;
  this.assistedClock=enabled===true;
  return true
 }
 setPhysicalFinish(enabled){
  if(this.stage!=='air'||this.ticks!==0||this.intercept.enabled||!this.options.freeBoat||(!enabled&&this.formalRapierSki))return false;
  this.physicalFinish=enabled===true;return true
 }
 setTidalContactGeometry(resources){
  if(this.stage!=='air'||this.ticks!==0||!this.physicalFinish||typeof resources!=='function')return false;
  this.tidalExactContactSource=resources;return true;
 }
 collisionRecoveryRead(){return physicalRecoveryPose(this)}
 setLandVehicle(id){
  if(!this.options.atvTrial||(id!==ATV&&id!==PICKUP)||this.stage!=='air'||this.ticks!==0)return false;
  this.landVehicle=id;return true
 }
 setManualDock(on){
  if(this.stage!=='air'||this.ticks!==0||!this.options.atvTrial||!this.options.freeTruck)return false;
  this.options.manualDock=on===true;return true;
 }
 setFormalRapierPickup(on,landSource=null){
  if(this.stage!=='air'||this.ticks!==0||this.landVehicle!==PICKUP||!this.options.freeTruck||!this.options.atvTrial)return false;
  this.formalRapierPickup=on===true;
  this.formalPickupLandSource=this.formalRapierPickup&&typeof landSource==='function'?landSource:null;return true;
 }
 setFormalATVConnected(on,landSource=null){
  if(this.stage!=='air'||this.ticks!==0||this.landVehicle!==ATV||!this.options.atvTrial||(on===true&&typeof landSource!=='function'))return false;
  this.formalATVConnected=on===true;
  this.formalATVLandSource=this.formalATVConnected?landSource:null;return true;
 }
 setFormalRapierSki(on,resources){
  if(this.stage!=='air'||this.ticks!==0||!this.options.freeBoat||this.intercept.enabled||(on&&typeof resources!=='function'))return false;
  this.formalRapierSki=on===true;this.formalSkiResources=this.formalRapierSki?resources:null;
  if(this.formalRapierSki)this.physicalFinish=true;
  return true;
 }
 rival(){return fleetPose(this.pursuit,target(this.t,this.token))}
 reset(){
  this.options.manualDock=this.initialManualDock;this.airBoost?.release();this.keyboardAir=false;this.airBoost=this.options.freeAir?createAirBoost():null;
  clearPhysicalRecovery(this);this.physicalFinish=false;this.tidalExactContactSource=null;
  this.pursuit=null;this.recoveryPath=null;this.terminalView=null;this.landingHeld=0;this.formalRapierPickup=false;this.formalPickupLandSource=null;this.formalATVConnected=false;this.formalATVLandSource=null;this.formalRapierSki=false;this.formalSkiResources=null;this.dockEntryPhysical=null;
  this.parkedBodies=clearParkedAirframe(this,this.parkedBodies);
  stopBoat(this);this.unload();this.stage='air';this.branch='air';this.t=0;this.ticks=0;this.s=-277;this.v=19;this.offset=0;this.steer=0;this.timeInStage=0;
  this.dockTruck=null;this.dockATV=null;this.parkIntent=false;this.hit=null;this.strikes=0;this.passes=0;this.marks=[];this.events=[];this.preferLand='bank';this.preferSea='lock';this.land=null;this.sea=null;this.clamped=false;this.divert=false;this.tagged=false;
  this.intercept=freshIntercept();this.assistedClock=false;
  this.gate.setEnabled(false);this.location=point('air',this.s);this.initial='air';this.fly=this.options.freeAir?initialFlight(this.location,this.v):null;this.parkedAir=null;this.airFailure=null;this.airInteract=false;this.landInteract=false;
 }
 event(id,args={}){this.events.push({id,t:+this.t.toFixed(3),s:+this.s.toFixed(2),...args})}
 choose(which){
  if(this.stage==='air'||this.stage==='apron'||(this.stage==='land'&&!this.land))this.preferLand=which===1?'yard':'bank';
  if(this.stage==='dock'||(this.stage==='sea'&&!this.sea))this.preferSea=which===1?'lock':'ocean';
 }
 get permit(){return this.passes>=2}
 get open(){if(this.boat)return this.waterAccess??(this.t<=TIDE||this.permit);return this.sea?this.sea==='lock':this.t<=TIDE||this.permit}
 get done(){return ['won','lost'].includes(this.stage)}
 clearFormalPickupLand(){if(this.formalPickupLand){releasePickupLand(R,this,this.formalPickupLand);this.formalPickupLand=null;}}
 clearFormalATVLand(){
  if(this.formalATVShoulder){removeATVApronShoulder(this.formalATVShoulder);this.formalATVShoulder=null;}
  if(this.formalATVLand){releasePickupLand(R,this,this.formalATVLand);this.formalATVLand=null;}
 }
 unload(){this.formalRigidTruck?.free();this.formalRigidTruck=null;this.pickupPose=null;this.clearFormalPickupLand();this.formalRigidSki?.free();this.formalRigidSki=null;if(this.body)this.world.removeRigidBody(this.body);this.body=this.collider=null;this.atv=null;this.truck=null;this.clearFormalATVLand();this.world.timestep=DT;this.world.numSolverIterations=4}
 deploy(water){
  this.unload();
  if(water&&this.formalRapierSki){this.formalRigidSki=deployFormalSki(this,R,this.formalSkiResources);return}
  if(!water&&this.landVehicle===PICKUP&&this.formalRapierPickup){
   // Only the actual optional land stage, after legal flight handoff and
   // before the same original chassis spawn. The dock keeps that chassis
   // and support; sea/retry/disposal unload both without changing rules.
   if(this.formalPickupLandSource)this.formalPickupLand=registerPickupPracticeLand(R,this,this.formalPickupLandSource());
   this.formalRigidTruck=deployFormalPickup(this,R);return
  }
  if(!water&&this.landVehicle===ATV){
   spawnATV(this,0,this.s);
   // Optional only: use the actual connected port support and its owned
   // static shapes. Preserve the original ATV chassis, input and trial gates.
   if(this.formalATVConnected&&this.formalATVLandSource){
    const art=this.formalATVLandSource();
    try{
     this.formalATVLand=registerPickupPracticeLand(R,this,art);
     this.formalATVShoulder=installATVApronShoulder(R,this,art);
    }catch(e){this.clearFormalATVLand();throw e;}
   }
   return;
  }
  const [x,y,z]=water?[.46,.49,1.13]:[.536,.46,1.17];
  this.lift=water?.315:y;this.height=water?.036:V+.004;
  this.body=this.world.createRigidBody(R.RigidBodyDesc.dynamic()
    .setTranslation(0,this.lift+this.height,-this.s).lockRotations().enabledTranslations(true,!water,true)
    .setGravityScale(water?0:1).setCanSleep(false).setCcdEnabled(true));
  this.shape=new R.Cuboid(x,y,z);
  this.collider=this.world.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(0).setRestitution(0),this.body);
  this.world.step();
  if(!water&&this.options.freeTruck&&this.landVehicle===PICKUP)initTruck(this);
 }
 // A key release can occur before the next fixed step. Re-arm only the
 // released direction (or both when the input owner clears all held keys).
 releaseControl(action){
  this.formalRigidSki?.release(action);
  // The ATV arms reverse only during one continuous brake-only hold.
  // A pedal edge or input-owner clear can arrive between fixed updates.
  // Re-arm from zero without touching drive momentum, pose or contact.
  if(this.atv&&(action===undefined||action==='brake'||action==='gas')){
   this.atv.reverseHeld=0;this.atv.reversing=false;
  }
  // A true release may occur between two fixed updates. Leave the old
  // rolling/rear-contact direction intact until its ordinary update.
  if(action===undefined||action==='brake'){
   if(this.atv)this.atv.brakeStop=false;
   if(this.formalRigidTruck)this.formalRigidTruck.release(action);
   else if(this.truck){releaseBrakeIntent(this.truck.brakeIntent);this.truck.reverseArm=0;}
  }
  if(this.atv&&(action===undefined||action==='gas'))this.atv.gasHeld=false;
  if(this.options.manualDock&&(action===undefined||action==='interact'))this.landInteract=false;
  if(action===undefined){this.landingHeld=0;this.airBoost?.clearPending();}
  else if(action==='left')this.landingHeld&=~1;
  else if(action==='right')this.landingHeld&=~2;
 }
 enter(stage){
  // Unlike the islands that unload on a result, Tide Port keeps its real
  // bodies and actor inputs frozen. Only the actual phase and its animation
  // time would otherwise be lost in the ordinary terminal transition.
  if(stage==='lost')this.terminalView=Object.freeze({stage:this.stage,timeInStage:this.timeInStage});
  this.landingHeld=0;if(stage!=='air')this.airBoost?.release();
  this.stage=stage;this.timeInStage=0;this.event(stage);
  if(this.done){this.v=0;return}
  // Keep the same live chassis during the dock handoff. It physically
  // rolls to rest under the parking brake, on the original transfer clock.
  if(stage!=='dock'||!this.formalRigidTruck)this.unload();
  this.offset=this.steer=this.v=0;
  if(stage==='land'&&this.parkedAir)this.parkedBodies=placeParkedAirframe(this,this.parkedAir);
  if(stage==='dock'||stage==='sea')this.parkedBodies=clearParkedAirframe(this,this.parkedBodies);
  if(stage==='land'||stage==='sea'){
   const sea=stage==='sea';this.s=sea?250:0;this.branch=sea?this.preferSea:this.preferLand;
   this.location=point(this.branch,this.s);this.deploy(sea);if(sea){this.pursuit=beginPursuit('tidal',target(this.t,this.token));if(this.options.freeBoat)beginBoat(this)}
  }
 }
 // Separate opt-in engineering sample. The real visible B2 aperture and
 // original heading/level constraints are retained; this reads actual
 // planar speed/support, not the route progress alone.
 manualDockReady(){
  const vehicle=this.atv||this.truck,p=this.location;
  if(!this.options.manualDock||this.stage!=='land'||!vehicle||this.hit||vehicle.edge||!atvDockWindow(this.s,p.x,p.y,V,vehicle.yaw,this.v))return false;
  const vel=this.body?.linvel(),planar=this.formalRigidTruck?this.pickupPose?.planar:(vel?Math.hypot(vel.x,vel.z):Infinity);
  const support=this.formalRigidTruck?this.pickupPose?.groundCount:this.atv?this.atv.support?.filter(q=>Number.isFinite(q.ground)).length:3;
  return Number.isFinite(planar)&&planar<=.055&&Math.abs(this.v)<=.055&&support>=3&&
   !(this.atv?.reversing||this.truck?.reverse||this.pickupPose?.reversing);
 }
 step(input={}){
  if(this.done)return;
  if(this.ticks===0&&input.airControlMode==='keyboard')this.setKeyboardAir();
  if(this.physicalRecovery?.contact){
   if(stepPhysicalFinish(this)){
    this.recoveryPath=this.physicalRecovery.contact.method;this.tagged=true;this.enter('won');
   }
   return
  }
  const gas=+!!input.gas,brake=+!!input.brake;
  let direction=(+!!input.right)-(+!!input.left);
  const old=this.s,trail=this.location;
  this.t=++this.ticks*DT;this.timeInStage+=DT;
  if(this.t>=this.deadline){this.enter('lost');return}
  if(this.stage==='apron'){
   if(this.timeInStage>=SWITCH_A){
    this.enter('land');
    if(this.options.manualDock)this.landInteract=!!input.interact;
    this.landingHeld=(input.left?1:0)|(input.right?2:0);
    // Carrying the aircraft brake through the handoff is not a new reverse press.
    if(brake&&this.formalRigidTruck)this.formalRigidTruck.inheritBrake();
    else if(this.truck&&brake)Object.assign(this.truck.brakeIntent,{held:true,stopOnly:true});
    if(this.atv&&brake)this.atv.brakeStop=true;
   }
   return
  }
  if(this.stage==='dock'){
   this.formalRigidTruck?.park();
   if(this.timeInStage>=SWITCH_B){this.enter('sea');this.formalRigidSki?.inheritBrake(brake===1);}
   return
  }
  if(this.stage==='air'&&this.fly){
   const f=this.fly,pressed=!!input.interact&&!this.airInteract;
   this.airInteract=!!input.interact;
   const result=flightStep(f,{...input,interact:pressed},(index,ok)=>{
    if(ok)this.passes++;
    this.event(ok?'signal':'miss',{passes:this.passes,index});
   },this.airBoost);
   if(f.ground)this.airBoost?.release();
   this.s=-f.z;this.offset=f.x;this.steer=f.turn;this.v=f.v;
   this.location={x:f.x,y:f.y,z:f.z,yaw:f.yaw,pitch:f.pitch,ratio:1};
   if(result==='parked'){
    this.parkedAir={...this.location};this.enter('apron');
   }else if(result){this.airFailure=result;this.enter('lost')}
   return
  }
  if(this.stage==='air'){
   // Preserve the existing brake-only approach even if throttle is still held.
   // Leave the map's route guidance, landing, truck, ATV and water pedals untouched.
   this.v=clamp(this.v+(gas&&!brake?7:-.8)*DT-(brake?13:0)*DT,12,30);
   this.steer+=(direction*10-this.steer)*Math.min(1,DT*7);
   this.s=Math.min(-10,this.s+this.v*DT/point('air',this.s).ratio);
   const lim=margin('air',this.s);
   this.offset=clamp(this.offset+this.steer*DT,-lim,lim);
   this.location=point('air',this.s,this.offset);
   for(const ring of rings)if(old<ring.s&&this.s>=ring.s){
    const ok=Math.abs(this.offset-ring.lane)<=3.55;if(ok)this.passes++;
    this.marks.push(ok);this.event(ok?'signal':'miss',{passes:this.passes})
   }
   if(this.s>=-10)this.enter('apron');
   return
  }
  const water=this.stage==='sea';
  const manualPressed=this.options.manualDock&&!water&&!!input.interact&&!this.landInteract;
  if(this.options.manualDock&&!water)this.landInteract=!!input.interact;
  // Steering the aircraft or holding a direction during exit does not preload
  // the wheels. After takeover, either direction can be used afresh.
  if(this.stage==='land'&&this.landingHeld){
   this.landingHeld&=(input.left?1:0)|(input.right?2:0);
   direction=(input.right&&!(this.landingHeld&2)?1:0)-(input.left&&!(this.landingHeld&1)?1:0);
  }
  if(!water&&!this.truck&&!this.atv&&!this.land&&this.s>=30){
   this.land=this.branch=this.preferLand;this.event(this.branch);
  }
  if(water&&this.boat){
   if(this.waterAccess===null&&this.s>=OUTLET.tidePost){
    this.waterAccess=this.t<=TIDE||this.permit;this.gate.setEnabled(!this.waterAccess);
    this.divert=!this.waterAccess&&this.preferSea==='lock';
   }
   const shore=(axis('lock',OUTLET.split)+axis('ocean',OUTLET.split))*.5;
   if(!this.sea&&this.s>=OUTLET.split){
    if(this.location.x>=shore)this.sea='ocean';
    else if(this.waterAccess)this.sea='lock';
    if(this.sea){
     this.branch=this.sea;this.clamped=this.sea==='lock';
     this.event(this.sea,{permit:this.permit,divert:this.divert});
    }
   }
   if(this.physicalFinish&&this.pursuit)preparePhysicalRecovery(this,this.pursuit.real);
   if(this.formalRigidSki)this.formalRigidSki.tick(input);
   else freeBoatStep(this,gas,brake,direction);
   if(this.physicalFinish&&admitPhysicalContact(this)){
    this.event('physical-recovery-contact',{path:this.physicalRecovery.contact.method});
    return
   }
   this.offset=this.location.x-axis(this.branch,this.s);
   this.finishWaterStep(trail,input);
   if(!this.done&&(this.s<OUTLET.back||this.location.x<OUTLET.basinLeft||this.location.x>OUTLET.basinRight))this.enter('lost');
   return
  }
  if(water&&!this.sea&&this.s>=281){
   const isOpen=this.open;this.divert=this.preferSea==='lock'&&!isOpen;
   this.sea=this.branch=this.divert?'ocean':this.preferSea;this.clamped=this.sea==='lock';this.gate.setEnabled(!this.clamped);
   this.event(this.branch,{permit:this.permit,divert:this.divert})
  }
  const id=this.branch;
  if(!water&&this.truck){
   if(this.formalRigidTruck)this.formalRigidTruck.tick(gas,brake,direction);
   else tickTruck(this,gas,brake,direction);
   if(!this.land&&this.s>=66){
    const x=this.location.x;this.land=this.branch=Math.abs(x-axis('yard',this.s))<Math.abs(x-axis('bank',this.s))?'yard':'bank';this.event(this.branch);
   }
   this.offset=this.location.x-axis(this.branch,this.s);
   const approaching=atvDockWindow(this.s,this.location.x,this.location.y,V,this.truck.yaw,this.v);
   this.parkIntent=approaching;
   if(this.options.manualDock?manualPressed&&!gas&&this.manualDockReady():approaching&&this.v<=PICKUP_DOCK_MAX){
    if(this.formalRigidTruck)this.formalRigidTruck.dockStart();
    else this.dockTruck={...this.location,s:this.s,wheels:{steer:this.truck.steer,spin:this.truck.spin}};
    this.enter('dock');
   }
   return
  }
  if(!water&&this.atv){
   stepATV(this,gas,brake,direction);
   // Treat the player's chosen real branch as a fact. Menu preference and
   // city signs are advisory, never a velocity or pose target.
   if(!this.land&&this.s>=66){
    const here=this.location.x;
    this.land=this.branch=Math.abs(here-axis('yard',this.s))<Math.abs(here-axis('bank',this.s))?'yard':'bank';
    this.event(this.branch);
   }
   const approaching=atvDockWindow(this.s,this.location.x,this.location.y,V,this.atv.yaw,this.v);
   this.parkIntent=approaching;
   if(this.options.manualDock?manualPressed&&!gas&&this.manualDockReady():approaching&&this.v<=ATV_DOCK.max){
    this.dockATV={...this.location,s:this.s,view:atvState(this)};
    if(!this.options.manualDock)this.location=point(id,239);
    this.enter('dock');
   }
   return
  }
  this.steer+=(direction*(water?5.2:3.7)-this.steer)*Math.min(1,DT*10);
  let next,allowSteer=true;
  if(this.hit){
   const elapsed=this.t-this.hit.at;
   this.v=0;this.steer=0;allowSteer=false;
   next=this.hit.stop-this.hit.recoil*ease((elapsed-.40)/.96);
   if(elapsed>1.36){this.hit=null;this.event('restart')}
  }else{
   const limit=water?(id==='ocean'?18:19):(id==='bank'?14:14.6);
   this.v=clamp(this.v+DT*((gas?(water?11:9):-3)-(brake?20:0)),0,limit);
   next=this.s+this.v*DT/point(id,this.s).ratio
  }
  const max=margin(id,next);
  const lateral=clamp(this.offset+(allowSteer?this.steer*DT:0),-max,max);
  const aim=point(id,next,lateral);
  const raw=this.body.translation(), turn=Y(aim.yaw);
  const vel={x:(aim.x-raw.x)/DT,y:0,z:(aim.z-raw.z)/DT};
  const hit=this.world.castShape(raw,turn,vel,this.shape,.012,DT,true,undefined,undefined,this.collider,this.body,c=>this.refs.has(c.handle));
  if(hit&&!this.hit&&(this.v>0||Math.abs(this.steer)>.1)){
    const o=this.refs.get(hit.collider.handle);
    this.hit={id:o.id,at:this.t,stop:this.s,recoil:Math.min(5.4,this.s-course[id][0])};
    this.strikes++;this.v=this.steer=0;vel.x=vel.z=0;this.event('impact',{object:o.id})
  }
  this.body.setRotation(turn,true);
  this.body.setLinvel({x:vel.x,y:this.body.linvel().y,z:vel.z},true);
  this.world.step();
  const pos=this.body.translation();
  this.s=-pos.z;this.offset=pos.x-axis(id,this.s);
  this.location={...point(id,this.s,this.offset),x:pos.x,y:pos.y-this.lift+(water?0:.003),z:pos.z};
  if(!water&&this.s>=239){this.s=239;this.location=point(id,239);this.enter('dock');return}
  if(water)this.finishWaterStep(trail,input);
 }
 finishWaterStep(trail,input){
   tickIntercept(this,trail);slowBoat(this);
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival();
   if(!this.physicalFinish&&catchWindow(this.pursuit,f,player,3.7,2.35)){this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.enter('won')}
   else if(pursuedExit(this.pursuit)||this.s>f.s+3.7||this.s>course[this.branch][1]+.16)this.enter('lost')
 }
 setKeyboardAir(){
  if(this.stage!=='air'||this.ticks!==0||!this.fly)return false;
  if(!this.keyboardAir){this.airBoost=createHeldFlightEnergy(AIR_BOOST_PROFILE.tidal);this.keyboardAir=true;}
  return true;
 }
 queueAirBoost(brake=false){return this.stage==='air'&&!!this.fly&&this.airBoost?.queue?.({allowed:!this.fly.ground&&this.fly.y>6,brake})===true;}
 clearAirBoostRequest(){this.airBoost?.clearPending();}
 flightRead(){return this.fly&&this.stage==='air'?{...flightAdvice(this.fly),boost:this.fly.ground?null:this.airBoost?.read(this.fly.y>6)}:null;}
 pursuitRead(){return pursuitHint(this.pursuit,{s:this.s,x:this.location.x})}
 snapshot(){
  return {stage:this.stage,...(this.formalATVConnected?{formalATVConnected:true,formalATVLandCoverage:!!this.formalATVLand,formalATVShoulderTriangles:this.formalATVShoulder?.triangles??0}:{}),...(this.formalRapierSki?{formalRapierSki:true,physicalSki:this.skiPose??null,waterAccess:this.waterAccess,realGateClosed:this.gate.isEnabled()}:{}),...(this.formalRapierPickup?{formalRapierPickup:true,dockEntryPhysical:this.dockEntryPhysical,dockTruck:this.dockTruck,rapierPose:this.pickupPose}:{}),intercept:interceptState(this),landVehicle:this.landVehicle,atv:atvState(this),dockATV:this.dockATV,parkIntent:this.parkIntent,t:+this.t.toFixed(3),s:+this.s.toFixed(3),elapsed:+this.timeInStage.toFixed(3),offset:+this.offset.toFixed(3),v:+this.v.toFixed(3),strikes:this.strikes,passes:this.passes,permit:this.permit,land:this.land,sea:this.sea,divert:this.divert,tagged:this.tagged,open:this.open,location:this.location,events:this.events}
 }
}


/* Separate unscored land session. Uses the same physical deck, solids,
   axle contact, CCD and driver model. No aircraft handoff/rival/sea clock. */
import {createATVGateLesson,sampleATVGateLesson} from './atv-gate-lesson.mjs';
export class TidalATVPractice extends Race{
 get practiceMode(){return 'atv';}
 clearATVPracticeLand(){
  if(this.atvPracticeLand){releasePickupLand(R,this,this.atvPracticeLand);this.atvPracticeLand=null;}
 }
 unload(){super.unload();this.clearATVPracticeLand();}
 free(){this.clearATVPracticeLand();super.free();}
 startPractice({lesson=false,land=null}={}){
  if(!this.setLandVehicle(ATV))throw Error('ATV practice requires a fresh Tide Port physics world');
  this.enter('land'); // Exact surveyed driven handoff pose; no extra movement.
  // Free ATV shares the actual authored port ground and static shapes with
  // the verified pickup land source, not its controls or body. The directed
  // gate lesson and all official runs keep their original exact course.
  if(lesson!==true&&land)this.atvPracticeLand=registerPickupPracticeLand(R,this,land);
  this.atvLesson=lesson===true?createATVGateLesson(sampleATVGateLesson(this)):null;
 }
 step({gas,brake,left,right}={}){
  if(this.stage!=='land'||!this.atv||this.atvLesson?.read().outcome)return;
  this.t=++this.ticks*DT;this.timeInStage+=DT;
  stepATV(this,+!!gas,+!!brake,(+!!right)-(+!!left));
  if(!this.land&&this.s>=66){
   const x=this.location.x;
   this.land=this.branch=Math.abs(x-axis('yard',this.s))<Math.abs(x-axis('bank',this.s))?'yard':'bank';
  }
  // The published real B2 box remains a place to practice stopping.
  // Unlike a hunt, touching it cannot initiate a second vehicle session.
  this.parkIntent=atvDockWindow(this.s,this.location.x,this.location.y,V,this.atv.yaw,this.v);
  if(this.atvLesson)this.atvLesson.observe(sampleATVGateLesson(this),{gas,brake,left,right});
 }
}
