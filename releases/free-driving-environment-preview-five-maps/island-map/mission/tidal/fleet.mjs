import {createATVRearObservation} from './atv-rear-view.mjs';
import {createTidalTrueSkiRearView} from './true-ski-rear-view.mjs';
import {bindMeasuredStockSternCarrier} from './stock-stern-cargo-carrier.mjs'
import {tidalOrdinaryBoatGroundSpeed} from './tidal-ski-motion.mjs'
import {tideWingMayContact,tideWaterMayContact} from './flight-world.mjs'
import {originalSkiHull} from './physical-ski-body.mjs'
import {bindMeasuredTidalPickupCab} from './tidal-pickup-cab.mjs'
import {tidalSkiEyes,TIDAL_SEATED_SKI_PROFILE} from './tidal-ski-eyes.mjs'
import cabCluster from '../fleet/pickup-cab-cluster.glb'
import {AIR_EYE,AIR_LENS,airViewAim} from '../air-view.mjs'
import {cabGlassOnly} from '../truck-view.mjs'
import {observeFlightChase,alignFlightChase} from '../game-flight-pointer.mjs'
import {ATV_DOCK,atvDockStripes} from './atv-dock-feedback.mjs'
import {freeATVCameraDistance} from './atv-physics.mjs'
import {createATVOverheadChase} from './atv-overhead-chase.mjs'
import {createPickupPracticeChase,measuredPickupChaseOwner} from './pickup-practice-chase.mjs'
import {interceptRead,seatPoint,MOTION} from './intercept-presentation.mjs'
import {previewTag} from './rival-inset.mjs'
import {createRivalWreckVisual,frameWaterRecovery} from './rival-wreck-visual.mjs'
import rivalPort from './assets/RivalSetPort.clip.json'
import rivalStarboard from './assets/RivalSetStarboard.clip.json'
import rivalPlan from './assets/deployment-contract.json'
import * as T from 'three'
import {bindPaint} from '../maps/paint.mjs'
import {driverLensFov} from '../driver-lens.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import planeSrc from '../fleet/air-A.glb'
import truckSrc from '../fleet/pickup-v04.glb'
import jetSrc from '../fleet/water-ski.glb'
import flyer from '../fleet/hero-fly.glb'
import driver from '../fleet/hero-car.glb'
import rider from '../fleet/hero-ski.glb'
import transferSrc from '../fleet/hero-transitions.glb'
import {embeddedBytes} from '../../embedded-assets.mjs'
import assets,{fingerprints} from '../treasure-assets/catalog.generated.js'
const entries=Object.entries(assets),ids=entries.map(([id])=>id);
import {boardingPath,standFromAircraft,standBefore,actorWalk,atSeat} from './apron.mjs'
import {canopyAngle,doorAngle,startFor} from './transfer.mjs'
import {V,SWITCH_A,SWITCH_B,clamp,ease,rampY,target,axis,point,flightAttitude} from './routes.mjs'
import {ATV} from './atv-course.mjs'
import {atvEyes,ATV_LENS} from './atv-eyes.mjs'
import {bindATV,buildTrialGate} from './atv-view.mjs'
import mountTracks from './assets/ATVMount.clip.json'
import mountPlan from './assets/ATVMount-contract.json'
import {atvApronLift} from './atv-boarding.mjs'
const vec=(...a)=>new T.Vector3(...a)
export function tidalRecoveryGroundSpeed(r){
 // Both original and optional physical skis use this real solver after
 // contact. The parked driving view must read the same player hull.
 const v=r.physicalRecovery?.contact&&r.body?.linvel();
 return v?Math.hypot(v.x,v.z):null;
}
export async function assemble(scene,options={}){
 const loader=new GLTFLoader;
 const parsed=await Promise.all([planeSrc,truckSrc,jetSrc,flyer,driver,rider,transferSrc,...entries.map(i=>i[1])].map(bytes=>loader.parseAsync(embeddedBytes(bytes),'')));
 const [plane,truck,jet,pilot,motorist,mariner,actor,...allPrizes]=parsed.map(g=>g.scene);
 const pickupCab=options.freeTruck?bindMeasuredTidalPickupCab(truck,(await loader.parseAsync(embeddedBytes(cabCluster),'')).scene,motorist):null;
 const quad=options.atvTrial?await bindATV(scene,embeddedBytes):null,trialGate=options.atvTrial?buildTrialGate(scene):null;
 if(trialGate)trialGate.visible=false;
 const boxGeometry=quad?new T.BufferGeometry():null;
 if(boxGeometry)boxGeometry.setAttribute('position',new T.BufferAttribute(atvDockStripes(V+.014),3));
 const parkingBox=boxGeometry?new T.Mesh(boxGeometry,new T.MeshBasicMaterial({color:0x8de8d8,side:T.DoubleSide})):null;
 if(parkingBox){parkingBox.name='ATV_B2_physical_parking_outline';parkingBox.visible=false;scene.add(parkingBox)}
 const foe=jet.clone(true),guard=clone(mariner),rivalGesture=clone(actor);
 const objects=[plane,truck,jet,pilot,motorist,mariner,actor,foe,guard,rivalGesture,...allPrizes];
 for(const group of objects){
  scene.add(group);
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 }
 for(const group of [foe,guard,rivalGesture]){
  previewTag(group);
  group.traverse(o=>{if(!o.isMesh)return;
   o.material=o.material.clone();
   const c=o.material.color;if(c&&c.r>.2)c.lerp(new T.Color(0xc45143),.78)
  })
 }
 plane.scale.setScalar(.78);truck.scale.setScalar(.394);jet.scale.setScalar(.64);foe.scale.setScalar(.64);
 const canopyInView=cabGlassOnly(plane);
 const canopy=plane.getObjectByName('canopy_hinge'),door=truck.getObjectByName('door_driver_hinge');
 const wheels=['frontL','frontR','rearL','rearR'].map(s=>truck.getObjectByName(s));
 const wheelRest=wheels.map(w=>w.position.clone());
 function applyPhysicsWheelPose(p){
  truck.quaternion.set(p.rot.x,p.rot.y,p.rot.z,p.rot.w);
  for(let i=0;i<wheels.length;i++){
   const w=wheels[i],q=p.wheels[i],v=q.localCenter;
   w.position.set(v.x/truck.scale.x,v.y/truck.scale.y,v.z/truck.scale.z);
   w.rotation.set(-q.spin,q.steer,0,'YXZ');
  }
 }
 let liveWheelPose=false;
 const applyLiveWheelPose=p=>{if(p){applyPhysicsWheelPose(p);liveWheelPose=true}};
 const applyParkedWheelPose=p=>{
  if(p?.rapier)applyLiveWheelPose(p.rapier);
  else if(p?.wheels)wheels.forEach((w,i)=>w.rotation.set(p.wheels.spin,i<2?p.wheels.steer:0,0,'YXZ'));
 };
 const cargoCarrier=bindMeasuredStockSternCarrier(foe);
 const gear=plane.getObjectByName('LandingGear');
 const mix=new T.AnimationMixer(actor);
 const rivalMixer=new T.AnimationMixer(rivalGesture);
 const gestures=Object.fromEntries([[1,rivalStarboard,rivalPlan.clip.R],[-1,rivalPort,rivalPlan.clip.L]].map(([side,tracks,fit])=>{
  const clip=T.AnimationClip.parse(tracks),hand=rivalGesture.getObjectByName(fit.handBone);
  if(!hand||Math.abs(rivalPlan.releaseFocus-MOTION.release)>1e-6||Math.abs(clip.duration-rivalPlan.duration_s)>1e-5||
   clip.name!==fit.name||clip.tracks.some(t=>!rivalGesture.getObjectByName(t.name.split('.')[0]))){
   throw Error('货港对手动作与原座位骨架不匹配');
  }
  const action=rivalMixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;
  return [side,{fit,hand,clip,action}];
 }));
 function prepareRival(side,u){
  for(const ix of [1,-1]){
   const g=gestures[ix];g.action.enabled=ix===side;g.action.setEffectiveWeight(ix===side?1:0);
   g.action.time=Math.min(g.clip.duration-.000001,clamp(u/rivalPlan.idleEndFocus)*g.clip.duration);g.action.paused=true;
  }
  rivalMixer.update(0);rivalGesture.updateMatrixWorld(true);
  return gestures[side];
 }
 // Only this map needs the new clip. Use the existing shared hero rig, not a second skeleton/GLB.
 const originals=parsed[6].animations,atvClip=quad?T.AnimationClip.parse(mountTracks):null;
 if(atvClip&&(atvClip.name!==mountPlan.clip||Math.abs(atvClip.duration-mountPlan.duration_s)>.0001||
   Math.abs(mountPlan.ends_apron_s-SWITCH_A)>.0001||atvClip.tracks.some(t=>!actor.getObjectByName(t.name.split('.')[0])))){
  throw Error('货港 ATV 专属动画与原骨架或换乘区间不匹配');
 }
 const actions=[...originals,...(atvClip?[atvClip]:[])].map(c=>{const a=mix.clipAction(c);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();a.paused=true;return {a,name:c.name,t:c.duration}});
 actor.clip=(clip,u,w=1)=>{
  actor.motion=clip;actor.visible=true;
  for(const {a,name,t} of actions){
   const weight=name===clip?w:name==='Idle'?1-w:0;
   a.enabled=weight>0;a.time=Math.min(t-.000001,clamp(u)*t);a.setEffectiveWeight(weight);a.paused=true
  }
  mix.update(0)
 };
 // Two existing authored clips overlap over a single physical step.
 // This captures local rotations/translations, never a bone scale or length.
 const stepBones=[];actor.traverse(b=>{if(b.isBone)stepBones.push({b,p:new T.Vector3(),q:new T.Quaternion()})});
 const stepRoot=new T.Vector3(),stepFacing=new T.Quaternion();
 function dockStep(path,time,parkedSeat,boatSeat){
  const walkStart=3.105,rollEnd=3.385,normalClock=3.72;
  const walkTime=Math.min(time,3.141);
  const walk=()=>actorWalk(actor,path,(walkTime-1.01)/2.22,parkedSeat,boatSeat,(_,z)=>rampY(-z));
  if(time<=walkStart){walk();return}
  const usual=clamp((time-3.23)/1.12);
  // Advance the already-authored knee bend, foot down and hand reach
  // together rather than playing the upright waiting frame over water.
  const hermite=(lo,hi,a,b,dh0,dh1)=>{
   const span=hi-lo,u=clamp((time-lo)/span),u2=u*u,u3=u2*u;
   return (2*u3-3*u2+1)*a+(u3-2*u2+u)*span*dh0+(-2*u3+3*u2)*b+(u3-u2)*span*dh1;
  };
  const clock=time<=rollEnd?hermite(walkStart,rollEnd,0,.267,.58,.31):
   time<normalClock?hermite(rollEnd,normalClock,.267,(normalClock-3.23)/1.12,.31,1/1.12):usual;
  if(time<rollEnd){
   walk();stepRoot.copy(actor.position);stepFacing.copy(actor.quaternion);
   for(const {b,p,q} of stepBones){p.copy(b.position);q.copy(b.quaternion)}
  }
  sit(actor,boatSeat,'SkiDockMount',clock);
  if(time<rollEnd){
   const w=ease((time-walkStart)/(rollEnd-walkStart));
   actor.position.lerp(stepRoot,1-w);actor.quaternion.slerp(stepFacing,1-w);
   for(const {b,p,q} of stepBones){if(b.name==='Hips')b.position.lerp(p,1-w);b.quaternion.slerp(q,1-w);}
  }
  // A measured .014 scene-unit support correction inherited only during the left
  // shoe's stable planted portion (not a board/seat geometry movement).
  actor.position.y-=.014*ease((time-3.325)/.076)*(1-ease((time-3.64)/.085));
 }
 const place=(o,x,y,s,yaw=0)=>{o.position.set(x,y,-s);o.rotation.set(0,yaw,0,'YXZ');o.updateMatrixWorld(true)};
 const seat=o=>{
  const a=o.getObjectByName('seat_driver'),q=a.getWorldQuaternion(new T.Quaternion);
  return {q,p:a.getWorldPosition(vec()).add(vec(0,.013,0).applyQuaternion(q)),scale:o.scale.x}
 };
 function sit(o,s,clip,time){
  o.visible=true;o.position.copy(s.p);o.quaternion.copy(s.q);o.scale.setScalar(s.scale);
  if(clip)o.clip(clip,time)
 }
 place(plane,0,V+.004,-10);place(truck,0,V+.006,0);place(jet,0,.036,250);
 const planeSeat=seat(plane),carStart=seat(truck),exit=standFromAircraft(planeSeat),boot=standBefore(carStart),apron=boardingPath(plane,exit,boot);
 place(truck,0,V+.006,239);
 const parked=seat(truck),carExit=standBefore(parked),waterSeat=seat(jet),jetStep=atSeat(waterSeat,startFor.SkiDockMount);
 const dockWalk={pts:[carExit,vec(-1.02,V,-240.49),vec(-1.03,V,-241.4),vec(0,V,-242.87),jetStep]};
 dockWalk.lens=dockWalk.pts.slice(1).map((p,i)=>p.distanceTo(dockWalk.pts[i]));dockWalk.length=dockWalk.lens.reduce((a,b)=>a+b,0);
 const pickupPracticeChase=createPickupPracticeChase();
 const atvOverheadChase=createATVOverheadChase(),atvRearObservation=createATVRearObservation();
 const trueSkiRearView=createTidalTrueSkiRearView(scene);
 const player=vec(),quadStart={x:0,y:V+.001,z:0,yaw:0};
 if(quad)quad.place(quadStart);
 const atvStart=quad?.seat(),quadBoot=vec(-.84,V,.16);
 const quadApron=quad?boardingPath(plane,exit,quadBoot):null;
 const clipBoot=atvStart&&atSeat(atvStart,mountPlan.standing_root_local_m);
 const clipWalk=clipBoot&&boardingPath(plane,exit,clipBoot);
 let stillAir=null,liveApron=null,rivalWreckVisual=null;
 const mountStart=mountPlan.starts_apron_s,mountLength=mountPlan.duration_s;
 const dockAtvPath=park=>{
   const exitYaw=park.yaw??0, dismount=vec(-.84,0,.08).applyAxisAngle(vec(0,1,0),exitYaw).add(vec(park.x,V,park.z));
   const pts=[dismount,vec(-1.02,V,-240.49),vec(-1.03,V,-241.4),vec(0,V,-242.87),jetStep]
   const lens=pts.slice(1).map((p,i)=>p.distanceTo(pts[i]));return {pts,lens,length:lens.reduce((a,b)=>a+b,0)}
 };

 function update(camera,r,view,clock,selected,reduce=false,driverEye='chase',driverLensChoice='normal',rear=false,flightObservation=null,atvInspect=false){
  const index=ids.indexOf(selected),treasure=allPrizes[index];
  // These practices never reserve a collectible.
  const unscoredLand=['atv','physical-pickup'].includes(r.practiceMode)&&r.stage==='land'&&!r.done&&selected===null&&(view==='run'||view==='paused');
  const unscoredSki=r.practiceMode==='physical-ski'&&r.stage==='sea'&&!r.done&&selected===null&&(view==='run'||view==='paused');
  if(!treasure&&!unscoredLand&&!unscoredSki)throw Error("货港实物不在共享目录");
  // Route history is not an animation phase. On failure keep the exact
  // live Tide Port transfer pose and clock, rather than remounting a driver.
  const terminal=view==='lost'?r.terminalView:null;
  const mode=terminal?.stage??(r.done?(r.sea||r.branch==='lock'||r.branch==='ocean'?'sea':r.land||r.branch==='yard'||r.branch==='bank'?'land':'air'):r.stage);
  const k=terminal?.timeInStage??r.timeInStage,loc=r.location,s=r.s,atv=quad&&r.landVehicle===ATV;
  const showClimb=atv&&atvClip&&!reduce;
  let climbTime=null;
  if(trialGate)trialGate.visible=!!r.options?.atvTrial;quad?.hide();
  if(parkingBox)parkingBox.visible=!!(atv||r.truck)&&mode==='land'&&s>ATV_DOCK.first-45&&s<ATV_DOCK.last+12;
  player.set(loc.x,loc.y,loc.z);
  objects.forEach(o=>o.visible=false);cargoCarrier?.hide();
  canopy.rotation.x=door.rotation.y=0;
  if(liveWheelPose){wheels.forEach((w,i)=>w.position.copy(wheelRest[i]));liveWheelPose=false;}
  // Before the player takes over the stock pickup it is genuinely parked.
  // Neither a previous attempt nor an invisible Rapier frame owns its wheels.
  wheels.forEach(w=>w.rotation.set(0,0,0,'YXZ'));
  const pAir=r.parkedAir;
  if(pAir)place(plane,pAir.x,pAir.y,-pAir.z,pAir.yaw);else place(plane,0,V+.004,-10);
  place(truck,0,V+.006,0);place(jet,0,.036,250);
  plane.visible=!unscoredLand&&(mode==='air'||mode==='apron'||(mode==='land'&&s<30));
  truck.visible=mode==='land'||mode==='dock'||mode==='apron'||mode==='air'&&s>-80||mode==='sea'&&s<279;
  jet.visible=mode==='sea'||mode==='dock'||mode==='land'&&s>160;
  if(atv&&truck.visible){truck.visible=false;quad.place(r.dockATV??quadStart,r.dockATV?.view)}
  // Free flight is not a fixed route station. Show the existing gear
  // assembly while the real game craft is near its runway contact volume
  // or supported on that runway. Keep the older route-only fallback.
  gear.visible=mode!=='air'||(r.fly?r.fly.ground||tideWingMayContact(r.fly):s>-76);
  if(mode==='air'){
   place(plane,loc.x,loc.y,s,loc.yaw);
   const {bank,pitch}=r.fly?{bank:r.fly.bank*(reduce&&!tideWingMayContact(r.fly)&&!tideWaterMayContact(r.fly) ? .54 : 1),pitch:r.fly.pitch}:flightAttitude(s,r.steer);
   plane.rotation.z=bank;plane.rotation.x=pitch;
   sit(pilot,seat(plane));
  }else if(mode==='apron'){
   if(pAir&&stillAir!==pAir){
    const p=seat(plane),e=standFromAircraft(p);stillAir=pAir;
    liveApron={p,path:boardingPath(plane,e,boot),quad:atvStart?boardingPath(plane,e,quadBoot):null,clip:clipBoot?boardingPath(plane,e,clipBoot):null};
   }
   const enterSeat=pAir?liveApron.p:planeSeat;
   const walkPath=pAir?(atv?(showClimb?liveApron.clip:liveApron.quad):liveApron.path):(atv?(showClimb?clipWalk:quadApron):apron);
   if(k<2){
    canopy.rotation.x=canopyAngle(k*.5);sit(actor,enterSeat,'ExitAircraft',k*.5)
   }else if(k<(atv?mountStart:4.59)){
    canopy.rotation.x=1.05*(1-ease((k-2.28)/1.14));
    actorWalk(actor,walkPath,(k-2)/(atv?mountStart-2:2.59),enterSeat,atv?atvStart:carStart,()=>V)
   }else if(showClimb){
    quad.place(quadStart);
    climbTime=clamp((k-mountStart)/mountLength);
    sit(actor,atvStart,atvClip.name,climbTime);
    actor.position.y+=atvApronLift(climbTime);
   }else if(atv)quad.place(quadStart,null,true);
   else{const u=clamp((k-4.59)/1.66);door.rotation.y=doorAngle(u);sit(actor,carStart,'PickupMount',u)}
   // Interpolate the camera-only subject so its move doesn't jump from standing root to saddle root.
   if(climbTime!==null)player.copy(clipBoot).lerp(atvStart.p,ease(climbTime));
   else player.copy(atv&&quad.rider.visible?quad.rider.position:actor.position)
  }else if(mode==='land'){
   if(atv){
    const a=r.atv;
    quad.place(loc,a,true)
   }else{
    place(truck,loc.x,loc.y,s,loc.yaw);
    if(r.pickupPose)applyLiveWheelPose(r.pickupPose);
    else for(let i=0;i<wheels.length;i++){
     const w=wheels[i];w.rotation.set(r.truck?r.truck.spin:-s/.211,r.truck&&i<2?r.truck.steer:0,0,'YXZ');
    }
    sit(motorist,seat(truck))
   }
  }else if(mode==='dock'&&atv){
   const park=r.dockATV??{x:0,y:V,z:-239,yaw:0},path=dockAtvPath(park);
   if(k<.65){quad.place(park,park.view,true);player.copy(quad.rider.position)}
   else if(k<3.23){actorWalk(actor,path,(k-.65)/2.58,quad.seat(),waterSeat,(_,z)=>rampY(-z));player.copy(actor.position)}
   else {sit(actor,waterSeat,'SkiDockMount',(k-3.23)/1.12);player.copy(actor.position)}
  }else if(mode==='dock'){
   const choice=r.dockTruck;
   if(choice){place(truck,choice.x,choice.y,-choice.z,choice.yaw);applyParkedWheelPose(choice);}
   else place(truck,0,V+.006,239);
   const seatPark=choice?seat(truck):parked;
   const pts=choice?[standBefore(seatPark),...dockWalk.pts.slice(1)]:dockWalk.pts;
   const lens=choice?pts.slice(1).map((p,i)=>p.distanceTo(pts[i])):dockWalk.lens;
   const path=choice?{pts,lens,length:lens.reduce((a,b)=>a+b,0)}:dockWalk;
   if(k<1.01){
    const u=1-k/1.01;door.rotation.y=doorAngle(u);sit(actor,seatPark,'PickupMount',u)
   }else dockStep(path,k,seatPark,waterSeat);
   player.copy(actor.position);
   // The pose's parent changes coordinate convention when it enters the
   // saddle clip. Follow anatomical hips, not the animation parent pivot.
   if(k>3.095&&k<3.60){
    const hip=actor.getObjectByName('Hips').getWorldPosition(vec());
    const blend=ease((k-3.095)/.16)*(1-ease((k-3.46)/.14));
    player.lerp(hip.add(vec(0,-.58,0)),blend);
   }
  }else{
   if(r.dockTruck){place(truck,r.dockTruck.x,r.dockTruck.y,-r.dockTruck.z,r.dockTruck.yaw);applyParkedWheelPose(r.dockTruck);}
   else place(truck,0,V+.006,239);
   if(r.skiPose){
    const p=r.skiPose;place(jet,p.pos.x,p.pos.y,-p.pos.z,p.yaw);
    jet.quaternion.set(p.rot.x,p.rot.y,p.rot.z,p.rot.w);
   }else{
    place(jet,loc.x,loc.y+.015*Math.sin(clock*9),s,loc.yaw);
    jet.rotation.z=r.boat?r.boat.bank*(reduce?.47:1):-r.steer*.026;
    if(r.boat)jet.rotation.x=reduce?0:r.boat.pitch;
   }
   sit(mariner,seat(jet))
  }
  let rivalTurn=0,rivalAct=null,counterMotion=null,physicalRivalDraw=null,retainedLegacyCargo=false;
  const realContact=r.collisionRecoveryRead?.();
  if(realContact?.contact&&!rivalWreckVisual)rivalWreckVisual=createRivalWreckVisual(scene,foe);
  const wreck=mode==='sea'?rivalWreckVisual?.(realContact,reduce):rivalWreckVisual?.(null,reduce);
  if(mode==='sea'&&!unscoredSki){
   const f=r.rival(),k=interceptRead(r,reduce);
   const draw=realContact?{x:realContact.x,y:realContact.y,s:realContact.s,yaw:realContact.yaw,lean:0}:k?.pose||{x:f.x,y:.04,s:f.s,yaw:0,lean:0};
   foe.visible=guard.visible=true;
   rivalTurn=draw.yaw;
   place(foe,draw.x,draw.y,draw.s,draw.yaw);foe.rotation.z=draw.lean;foe.updateMatrixWorld(true);
   const fit=seat(foe);sit(guard,fit);
   if(realContact)physicalRivalDraw={x:foe.position.x,y:foe.position.y,z:foe.position.z,yaw:foe.rotation.y};
   if(k?.warning&&!reduce){
    sit(rivalGesture,fit);guard.visible=false;
    const side=k.h.side,g=prepareRival(side,k.u);
    const hand=g.hand.localToWorld(vec(...g.fit.propLocalToHand_m));
    const launch=seatPoint(vec(),k.handoff,g.fit.propAtReleaseInSeat_m);
    counterMotion={kind:k.h.kind,side,hand,launch,serial:k.h.serial,showHeld:k.u>=g.fit.propVisibleFromFocus,
     previewScale:g.fit.propPreviewMaxScale[k.h.kind]};
    const handA=rivalGesture.getObjectByName('Head')?.getWorldPosition(vec());
    rivalAct={side,kind:k.h.kind,end:k.u>MOTION.finish,phase:k.phase,progress:k.u,hand:hand.toArray(),head:handA?.toArray()??null,
     launch:launch.toArray(),boat:foe.position.toArray(),clip:g.clip.name};
   }
   treasure.visible=true;treasure.scale.setScalar(.72);
   // Standard free-steering automatic capture is only an award rule, not
   // an animation of a person transferring cargo. The same measured stock
   // stern fits the original six loads throughout the whole water segment.
   // Leave the independent counter-event mode and unknown geometry alone.
   const standardLegacy=!r.physicalFinish&&!r.intercept?.enabled&&!!r.boat;
   const placed=(r.physicalFinish||standardLegacy)&&cargoCarrier?.place(treasure,selected);
   retainedLegacyCargo=!!(standardLegacy&&placed);
   if(!placed){
    if(r.physicalFinish){
     const owner=foe,anchor=owner.getObjectByName('cargo_anchor'),q=anchor.getWorldPosition(vec());
     treasure.scale.setScalar(.46);treasure.position.copy(q);treasure.quaternion.copy(owner.quaternion);treasure.updateMatrixWorld(true);
    }else place(treasure,draw.x,1.95+.1*Math.sin(clock*3),draw.s,clock*.95);
   }
  }
  const driverViewOn=mode==='land'&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused');
  const riderEye=!!(atv&&driverViewOn);
  quad?.instrument?.update(!!(atv&&r.atv&&mode==='land'&&!r.done),r.atv,r.v);
  const rearPickup=!!(rear&&view==='run'&&mode==='land'&&!r.done&&!atv&&r.truck);
  const pickupEye=!!(pickupCab&&!rearPickup&&!atv&&r.truck&&driverViewOn);
  const skiEye=!!(mode==='sea'&&r.boat&&!r.done&&driverEye==='rider'&&
    (view==='run'||view==='paused'));
  // Physical pickup: speedometer reads the real horizontal travel, not
  // the signed traction/forward component used by the drive model.
  // The live signed motion is distinct from the displayed ground magnitude.
  // Only the measured Tide Port cab opts into its real backward indicator.
  pickupCab?.update(pickupEye,r.pickupPose?.planar??r.truck?.v,r.truck?.steer,r.v);
  const airEye=Boolean(mode==='air'&&r.fly&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused'));
  canopyInView.set(airEye);camera.up.set(0,1,0);
  const actualPickupChase=measuredPickupChaseOwner(r,mode,view,rearPickup,pickupEye);
  if(!actualPickupChase)pickupPracticeChase.reset();
  let eye=vec(),aim=vec(),airBank=0,rearSkiView=false,rearATVView=false;
  const follow=(dist,high,look,lift)=>{
   const ahead=point(r.branch,Math.min(520,s+look));
   const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
   eye.copy(player).addScaledVector(fwd,-dist);eye.y+=high;
   aim.set(ahead.x+r.offset*.73,ahead.y+lift,ahead.z)
  };
  camera.fov=55;
  if(view==='ready'){
   plane.visible=true;truck.visible=false;gear.visible=false;
   place(plane, -19, 41, 35,-.32);plane.rotation.z=-.083; sit(pilot,seat(plane));pilot.visible=true;
   player.copy(plane.position);
   eye.set(-28,47,-25);aim.set(-15,35,-48);camera.fov=44;
  }else if(airEye){
   // Same air-A GLB and scale as the original playable cockpit. Use the
   // plane's live transform; neither the view nor observation writes to Race.
   plane.localToWorld(eye.fromArray(AIR_EYE));
   airBank=airViewAim(aim,camera.up,eye,{heading:loc.yaw+Math.PI,pitch:r.fly.pitch,roll:r.fly.bank},
    reduce,flightObservation??{yaw:0,pitch:0});
   camera.fov=driverLensFov('air',AIR_LENS.fov,driverLensChoice);camera.near=AIR_LENS.near;
  }else if(mode==='air'){
   const easeIn=ease((-s-24)/111);
   if(r.fly){const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-13.4);eye.y+=5.02+easeIn*2;aim.copy(player).addScaledVector(f,23);}
   else follow(13.4,5.02+easeIn*2,23,1.18);
   aim.y=player.y+1.46-easeIn*6.1;camera.fov=56
   if(r.fly&&!r.fly.ground&&flightObservation?.noseFollow)alignFlightChase(eye,aim,player,loc.yaw+Math.PI,r.fly.pitch,{distance:13.4,height:5.02+easeIn*2,lead:23,aimHeight:1.46-easeIn*6.1},flightObservation,()=>V);
   else if(r.fly&&!r.fly.ground&&flightObservation)observeFlightChase(eye,aim,player,loc.yaw+Math.PI,flightObservation,()=>V);
  }else if(mode==='apron'){
   const h=k<2?1.1:1.02;
   aim.copy(player).add(vec(0,.41,0));
   eye.copy(player).add(vec(-3.11,h+.32,-1.55));
   const close=ease((k-3.9)/1.21);eye.lerp(vec(-2.49,V+1.61,-1.52),close);
   const blend=ease((k-5.74)/.51);eye.lerp(vec(0,V+2.16,4.03),blend);
   aim.lerp(vec(0,V+.61,-6),blend);camera.fov=51;
  }else if(mode==='dock'){
   const u=ease((k-2.23)/1.7);
   aim.copy(player).add(vec(0,.51,0));
   eye.copy(player).add(vec(-3.27,1.33,-2.01)).lerp(vec(-2.73,1.87,-247.66),u);
   const b=ease((k-3.94)/.41);eye.lerp(vec(0,2.12,-245.2),b);aim.lerp(vec(0,.44,-256),b)
  }else if(mode==='land'){
   if(rearPickup){
    // Stay inside the stock rear-body outline and above its bed. Attach
    // the eye to the live (including Rapier) truck; no yaw/pose writes and
    // no external orbit that could place the eye inside the parked plane.
    truck.localToWorld(eye.set(0,2.73,2.09));
    const back=vec(0,0,1).applyQuaternion(truck.quaternion).setY(0).normalize();
    aim.copy(eye).addScaledVector(back,5.4);aim.y-=1.02;
    camera.fov=64;camera.near=.035;
   }else if(pickupEye){
    pickupCab.pose(eye,aim,camera,driverLensChoice);
   }else if(rear&&atv&&view==='run'&&(rearATVView=atvRearObservation.place(r,quad,eye,aim,camera))){
    // Bounded external observation above the original rear rack; not a mirror.
   }else if(riderEye){
    atvEyes(eye,aim,quad.machine,atvInspect&&view==='run');
    camera.fov=driverLensFov('atv',ATV_LENS.fov,driverLensChoice);camera.near=ATV_LENS.near;
   }else if(atv){
    const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw)),base=player.clone().add(vec(0,.75,0));
    eye.copy(player).addScaledVector(fwd,-3.31);eye.y+=1.76;
    if(!r.atv||!atvOverheadChase.adjust(r,base,eye))eye.lerp(base,1-freeATVCameraDistance(r,base,eye));
    aim.copy(player).addScaledVector(fwd,6);aim.y+=.44;
   }else if(actualPickupChase){
    pickupPracticeChase.draw(r,player,camera,eye,aim,reduce,actualPickupChase);
   }else if(r.truck){
    const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw)),base=player.clone().add(vec(0,.73,0));
    eye.copy(player).addScaledVector(fwd,-4.16);eye.y+=2.01;
    eye.lerp(base,1-freeATVCameraDistance(r,base,eye));
    aim.copy(player).addScaledVector(fwd,6);aim.y+=.44;
   }else follow(4.16,2.01,6,.44)
  }else if(rear&&view==='run'&&mode==='sea'&&r.skiPose&&(rearSkiView=trueSkiRearView.place(r,jet,mariner,eye,aim,camera))){
   // Explicit observation only; no model/vehicle input writes.
  }else if(skiEye){
   tidalSkiEyes(eye,aim,camera,mariner,r.boat,reduce,driverLensChoice,TIDAL_SEATED_SKI_PROFILE);
  }else {
   if(r.boat){
    const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw)),base=player.clone().add(vec(0,.65,0));
    eye.copy(player).addScaledVector(fwd,-4.62);eye.y+=2.09;
    eye.lerp(base,1-freeATVCameraDistance(r,base,eye));
    aim.copy(player).addScaledVector(fwd,6);aim.y+=.48;
   }else follow(4.62,2.09,6,.48);
   camera.fov=59
  }
  if(realContact?.contact&&!skiEye&&(view==='run'||view==='paused'||view==='won')&&!reduce){
   // Camera only: hold both real bodies in view without a shake, cut, or
   // camera-authored motion. Ramp from the live chase camera after impact.
   frameWaterRecovery(eye,aim,player,foe.position,loc.yaw,realContact.ticks);
  }
  if(view==='won'&&!realContact?.contact&&!retainedLegacyCargo){
   const a=.55+.14*Math.sin(clock*.6);
   eye.copy(player).add(vec(-3.6*Math.cos(a),1.53,-3.3*Math.sin(a)));
   aim.copy(player).add(vec(0,.82,0));camera.fov=47;
   foe.visible=guard.visible=rivalGesture.visible=false;
   treasure.scale.setScalar(.92);treasure.position.copy(player).add(vec(-.19,1.32,-.62));treasure.lookAt(eye);treasure.rotateY(.3*Math.sin(clock*1.5))
  }
  if(camera.aspect<1.22)camera.fov+=Math.min(airEye||riderEye||pickupEye||rearPickup||skiEye||rearSkiView||rearATVView?13:23,(1.22-camera.aspect)*35);
  camera.position.copy(eye);camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  return {player,rivalTurn,rivalAct,counterMotion,physicalRivalDraw,wreck,driverShot:r.fly&&mode==='air'?{view:airEye?'cockpit':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,bank:airBank,glass:canopyInView.count,body:plane.visible,pilot:pilot.visible,model:plane.position.toArray(),pitch:r.fly.pitch,heading:r.fly.yaw}:atv&&mode==='land'?{view:rearATVView?'rear':riderEye?'rider':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,roll:0,steer:r.atv?.turn??0,instrument:quad.instrument?.read(),inspecting:!!(riderEye&&atvInspect&&view==='run')}:r.truck&&mode==='land'?{view:rearPickup?'rear':pickupEye?'cab':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,frontSteer:r.truck.steer,cab:pickupCab?.read()}:r.boat&&mode==='sea'?{view:rearSkiView?'rear':skiEye?'bow':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,yaw:r.boat.yaw,rudder:r.boat.rudder,speedKmH:(tidalRecoveryGroundSpeed(r)??tidalOrdinaryBoatGroundSpeed(r)??Math.hypot(r.boat.vx,r.boat.vz))*3.6,...(r.skiPose?{model:jet.position.toArray(),quaternion:jet.quaternion.toArray()}:null)}:null,motion:actor.visible?actor.motion:quad?.rider.visible?'ATVSeat':mode,clear:atv?(showClimb?clipWalk:quadApron).clearance:apron.clearance,atvMount:climbTime,quad:!!quad?.machine.visible,seat:!!quad?.rider.visible,cargo:unscoredLand||unscoredSki?null:{id:selected,sha256:fingerprints[selected],visible:treasure.visible,...(retainedLegacyCargo?{visualCustody:'target-stern'}:{}),where:view==='won'?'recovered':mode==='sea'?'enemy-boat':'in-transit'}}
 }
 update.practiceSkiHull=()=>originalSkiHull(embeddedBytes(jetSrc));
 return bindPaint(update,{'air-A':plane,'pickup-v04':truck,'water-ski':jet})
}
