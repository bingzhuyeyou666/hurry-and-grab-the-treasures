import {createRivalWreckVisual,frameWaterRecovery} from '../maps/rival-wreck-visual.mjs'
import {AIR_EYE,AIR_LENS,airViewAim} from '../air-view.mjs'
import {cabGlassOnly,stockPickupRearPose} from '../truck-view.mjs'
import {driverLensFov} from '../driver-lens.mjs'
import {observeFlightChase,alignFlightChase} from '../game-flight-pointer.mjs'
import {bindTidalPickupCab as bindVerifiedStockPickupCab} from '../tidal/tidal-pickup-cab.mjs'
import {tidalSkiEyes as stockSkiEyes} from '../tidal/tidal-ski-eyes.mjs'
import cabCluster from '../fleet/pickup-cab-cluster.glb'
import * as T from 'three'
import {bindPaint} from '../maps/paint.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import planeSrc from '../fleet/air-A.glb'
import truckSrc from '../fleet/pickup-v04.glb'
import jetSrc from '../fleet/water-ski.glb'
import {originalSkiHull} from '../tidal/physical-ski-body.mjs'
import {bindMeasuredStockSternCarrier} from '../tidal/stock-stern-cargo-carrier.mjs'
import flyer from '../fleet/hero-fly.glb'
import driver from '../fleet/hero-car.glb'
import rider from '../fleet/hero-ski.glb'
import transferSrc from '../fleet/hero-transitions.glb'
import {embeddedBytes} from '../../embedded-assets.mjs'
import assets,{fingerprints} from '../treasure-assets/catalog.generated.js'
const entries=Object.entries(assets),ids=entries.map(([id])=>id);
// Use the actual seated stock rider's eye, not the old standing-height anchor.
// The two fixed reservoir route boards remain completely legible at this
// locally measured slope, while both grips enter the normal frame.
const ridgeSkiLens=Object.freeze({eye:Object.freeze([0,.7641,-.302]),slope:-.50,fov:80,pitchCarry:.42});
import {meshHeight as ground} from './terrain-data.mjs'
import {ridgeDeckMayContact} from './ridge-world-flight.mjs'
import {ridgeForeshoreHeight62} from './foreshore-r62.mjs'
import {boardingPath,standFromAircraft,standBefore,actorWalk,atSeat} from './apron.mjs'
import {bindRidgeDockStep} from './dock-step.mjs'
import {buildRidgeFootwellSeat} from './seat-feet.mjs'
import {canopyAngle,doorAngle,startFor} from './transfer.mjs'
import {V,SWITCH_A,SWITCH_B,clamp,ease,rampY,target,point,flightAttitude,firstRun,firstLand,lastLand,firstWater,course} from './routes.mjs'
// Existing air-A seat/head geometry. A slightly lower neutral view and wider
// aperture keep the valley floor and beacon rings visible, never auto-aiming.
const ridgeAirLens=Object.freeze({neutralPitch:-.040,fov:69});
const vec=(...a)=>new T.Vector3(...a)
export function ridgeDisplayedGroundSpeed(r){
 // Before contact use measured motion with reservoir current. At the
 // first contact step the physical hull can disagree with that sample.
 const v=r.physicalRecovery?.contact&&r.body?.linvel();
 return v?Math.hypot(v.x,v.z):r.ridgeSki?.groundSpeed;
}
export async function assemble(scene,options={}){
 const loader=new GLTFLoader;
 const parsed=await Promise.all([planeSrc,truckSrc,jetSrc,flyer,driver,rider,transferSrc,...entries.map(i=>i[1])].map(bytes=>loader.parseAsync(embeddedBytes(bytes),'')));
 const [plane,truck,jet,pilot,motorist,mariner,actor,...allPrizes]=parsed.map(g=>g.scene);
 const foe=jet.clone(true),guard=clone(mariner);let rivalWreckVisual=null;
 const objects=[plane,truck,jet,pilot,motorist,mariner,actor,foe,guard,...allPrizes];
 for(const group of objects){
  scene.add(group);
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 }
 for(const group of [foe,guard]){
  group.traverse(o=>{if(!o.isMesh)return;
   o.material=o.material.clone();
   const c=o.material.color;if(c&&c.r>.2)c.lerp(new T.Color(0xc45143),.78)
  })
 }
 plane.scale.setScalar(.78);truck.scale.setScalar(.394);jet.scale.setScalar(.64);foe.scale.setScalar(.64);
 const cargoCarrier=bindMeasuredStockSternCarrier(foe);
 const flightGlass=cabGlassOnly(plane);
 const canopy=plane.getObjectByName('canopy_hinge'),door=truck.getObjectByName('door_driver_hinge');
 const wheels=['frontL','frontR','rearL','rearR'].map(s=>truck.getObjectByName(s));
 const gear=plane.getObjectByName('LandingGear');
 const mix=new T.AnimationMixer(actor);
 const actions=parsed[6].animations.map(c=>{const a=mix.clipAction(c);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();a.paused=true;return {a,name:c.name,t:c.duration}});
 actor.clip=(clip,u,w=1)=>{
  actor.motion=clip;actor.visible=true;
  for(const {a,name,t} of actions){
   const weight=name===clip?w:name==='Idle'?1-w:0;
   a.enabled=weight>0;a.time=Math.min(t-.000001,clamp(u)*t);a.setEffectiveWeight(weight);a.paused=true
  }
  mix.update(0)
 };
 const place=(o,x,y,s,yaw=0)=>{o.position.set(x,y,-s);o.rotation.set(0,yaw,0,'YXZ');o.updateMatrixWorld(true)};
 const seat=o=>{
  const a=o.getObjectByName('seat_driver'),q=a.getWorldQuaternion(new T.Quaternion);
  return {q,p:a.getWorldPosition(vec()).add(vec(0,.013,0).applyQuaternion(q)),scale:o.scale.x}
 };
 function sit(o,s,clip,time){
  o.visible=true;o.position.copy(s.p);o.quaternion.copy(s.q);o.scale.setScalar(s.scale);
  if(clip)o.clip(clip,time)
 }
 const cab=options.freeTruck?bindVerifiedStockPickupCab(truck,(await loader.parseAsync(embeddedBytes(cabCluster),'')).scene):null;
 place(plane,...firstRun);place(truck,...firstLand);place(jet,...firstWater);
 const planeSeat=seat(plane),carStart=seat(truck),exit=standFromAircraft(planeSeat),boot=standBefore(carStart),apron=boardingPath(plane,exit,boot);
 place(truck,...lastLand);
 let savedApron=null,savedLandingPose=null,seenDock=null,realDock=null;
 const parked=seat(truck),carExit=standBefore(parked),waterSeat=seat(jet),jetStep=atSeat(waterSeat,startFor.SkiDockMount);
 const dockWalk={pts:[carExit,vec(-1.02,V,-139.81),vec(-.82,V,-140.11),vec(0,rampY(140.65),-140.65),jetStep]};
 dockWalk.lens=dockWalk.pts.slice(1).map((p,i)=>p.distanceTo(dockWalk.pts[i]));dockWalk.length=dockWalk.lens.reduce((a,b)=>a+b,0);
 const player=vec(),fitDockStep=bindRidgeDockStep(actor,jet);
 // Only the player's already-existing baked rider receives these leg vertices.
 // The rival was cloned before this operation and has the original geometry.
 const seatFeet=buildRidgeFootwellSeat(actor,mariner);
 function update(camera,r,view,clock,selected,reduce=false,driverEye='chase',driverLensChoice='normal',lookRear=false,flightObservation=null){
  fitDockStep.restore();seatFeet?.restore();
  const index=ids.indexOf(selected),treasure=allPrizes[index];
  if(!treasure)throw Error("水库实物不在共享目录");
  const terminal=view==='lost'?r.terminalView:null;
  const mode=terminal?.stage??(r.done?(r.ridgeSki||r.sea||r.branch==='lock'||r.branch==='ocean'?'sea':r.land||r.branch==='yard'||r.branch==='bank'?'land':'air'):r.stage);
  const k=terminal?.timeInStage??r.timeInStage,loc=r.location,s=r.s,d=r.d;
  player.set(loc.x,loc.y,loc.z);
  objects.forEach(o=>o.visible=false);cargoCarrier?.hide();
  canopy.rotation.x=door.rotation.y=0;
  if(r.actualPark)place(plane,r.actualPark.x,r.actualPark.y,-r.actualPark.z,r.actualPark.yaw);else place(plane,...firstRun);
  place(truck,...firstLand);place(jet,...firstWater);
  // The original fixed-step wheel state at the legal stop belongs to the
  // parked pickup, even if no land frame was drawn on the last step.
  const wheelPose=mode==='land'?(r.ridgeTruck??{spin:-d/.211,steer:0}):mode==='dock'||mode==='sea'?r.parkedTruckView:null;
  for(let i=0;i<wheels.length;i++)wheels[i].rotation.set(wheelPose?.spin??0,i<2?(wheelPose?.steer??0):0,0,'YXZ');
  plane.visible=mode==='air'||mode==='apron'||(mode==='land'&&r.d<35);
  truck.visible=mode==='land'||mode==='dock'||mode==='apron'||mode==='air'&&s>-80||mode==='sea'&&s<195;
  jet.visible=mode==='sea'||mode==='dock'||mode==='land'&&s>110;
  // The original fictional aircraft is free to cross the old route at
  // altitude. Keep its existing gear assembly tied to this map's own
  // real runway-contact envelope and actual supported state. No physics
  // or new mechanical animation is created; legacy route-only fallback.
  gear.visible=mode!=='air'||(r.ridgePlane?r.ridgePlane.ground||ridgeDeckMayContact(r.ridgePlane):s>-76);
  if(mode==='air'){
   place(plane,loc.x,loc.y,s,loc.yaw);
   // Allow reduced camera motion without drawing the physical wing away from its contact surface.
   const attenuate=reduce&&r.ridgePlane&&!ridgeDeckMayContact(r.ridgePlane)&&!r.ridgeTerrainShell?.near(r.ridgePlane,.12);
   const {bank,pitch}=r.ridgePlane?{bank:r.ridgePlane.bank*(attenuate?.50:1),pitch:r.ridgePlane.pitch}:flightAttitude(d,r.steer,loc.pitch,r.vertical);
   plane.rotation.z=bank;plane.rotation.x=pitch;
   sit(pilot,seat(plane));
  }else if(mode==='apron'){
   if(r.actualPark&&r.actualPark!==savedApron){
    savedApron=r.actualPark;const actual=seat(plane);savedLandingPose={s:actual,walk:boardingPath(plane,standFromAircraft(actual),boot)};
   }
   const origin=r.actualPark?savedLandingPose.s:planeSeat,walk=r.actualPark?savedLandingPose.walk:apron;
   if(k<2){
    canopy.rotation.x=canopyAngle(k*.5);sit(actor,origin,'ExitAircraft',k*.5)
   }else if(k<4.59){
    canopy.rotation.x=1.05*(1-ease((k-2.28)/1.14));actorWalk(actor,walk,(k-2)/2.59,origin,carStart,()=>26.6)
   }else{
    const u=clamp((k-4.59)/1.66);door.rotation.y=doorAngle(u);sit(actor,carStart,'PickupMount',u)
   }
   player.copy(actor.position)
  }else if(mode==='land'){
   place(truck,loc.x,loc.y,s,loc.yaw);
   truck.rotation.x=loc.pitch;
   truck.updateMatrixWorld(true);
   sit(motorist,seat(truck))
  }else if(mode==='dock'){
   if(r.actualDock){
    const p=r.actualDock;place(truck,p.x,p.y,-p.z,p.yaw);truck.rotation.x=p.pitch;truck.updateMatrixWorld(true);
    if(seenDock!==r.actualDock){
     seenDock=r.actualDock;const spot=seat(truck),stand=standBefore(spot),steps=[stand,vec(-1.02,V,-139.81),vec(-.82,V,-140.11),vec(0,rampY(140.65),-140.65),jetStep];
     const lens=steps.slice(1).map((p,i)=>p.distanceTo(steps[i]));
     realDock={spot,path:{pts:steps,lens,length:lens.reduce((a,b)=>a+b,0)}};
    }
   }else place(truck,...lastLand);
   const parkSeat=r.actualDock?realDock.spot:parked,path=r.actualDock?realDock.path:dockWalk;
   if(k<1.01){
    const u=1-k/1.01;door.rotation.y=doorAngle(u);sit(actor,parkSeat,'PickupMount',u)
   }else if(k<3.23){
    actorWalk(actor,path,(k-1.01)/2.22,parkSeat,waterSeat,(_,z)=>rampY(-z))
   }else sit(actor,waterSeat,'SkiDockMount',(k-3.23)/1.12);
   fitDockStep(k,reduce);
   if(k>3.788)seatFeet?.((k-3.23)/1.12);
   player.copy(actor.position)
  }else{
   // The physical pickup was parked at the witnessed B2 position. The
   // boat transition must not move that visible parked body to a nominal curb.
   if(r.actualDock){const park=r.actualDock;place(truck,park.x,park.y,-park.z,park.yaw);truck.rotation.x=park.pitch;truck.updateMatrixWorld(true);}
   else place(truck,...lastLand);
   place(jet,loc.x,loc.y+.015*Math.sin(clock*9),s,loc.yaw);
   jet.rotation.z=r.ridgeSki?r.ridgeSki.lean*(reduce?.42:1):-r.steer*.026;
   if(r.ridgeSki)jet.rotation.x=r.ridgeSki.pitch*(reduce?.4:1);
   sit(mariner,seat(jet))
  }
  let physicalRivalDraw=null,retainedLegacyCargo=false;
  const realContact=r.collisionRecoveryRead?.();
  if(realContact?.contact&&!rivalWreckVisual)rivalWreckVisual=createRivalWreckVisual(scene,foe);
  const wreck=rivalWreckVisual?.(mode==='sea'?realContact:null,reduce);
  if(mode==='sea'){
   const f=r.rival(),g=realContact??{x:f.x,y:.04,s:f.s,yaw:0};
   foe.visible=guard.visible=true;
   place(foe,g.x,g.y,g.s,g.yaw);sit(guard,seat(foe));
   if(realContact)physicalRivalDraw={x:foe.position.x,y:foe.position.y,z:foe.position.z,yaw:foe.rotation.y};
   treasure.visible=true;treasure.scale.setScalar(.72);
   if(r.physicalFinish){
    // A verified stop awards the collectible, not a jump across seawater.
    // This map uses the measured stock hull. Keep the load on its actual
    // stern support, or retain the original anchor for other hull geometry.
    if(!cargoCarrier?.place(treasure,selected)){
     const owner=foe,a=owner.getObjectByName('cargo_anchor');treasure.scale.setScalar(.46);treasure.position.copy(a.getWorldPosition(vec()));treasure.quaternion.copy(owner.quaternion);treasure.updateMatrixWorld(true)
    }
   }else if(cargoCarrier?.place(treasure,selected)){
    // In the default automatic game result ownership is registered, not
    // an actual on-water transfer. Keep the original supported cargo with
    // the same visible hull and seated actor, before and after the result.
    retainedLegacyCargo=true;
   }else place(treasure,f.x,1.95+.1*Math.sin(clock*3),f.s,clock*.95)
  }
  const inFlightSeat=Boolean(mode==='air'&&r.ridgePlane&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused'));
  flightGlass.set(inFlightSeat);camera.up.set(0,1,0);
  let eye=vec(),aim=vec(),seatBank=0;
  const follow=(dist,high,look,lift)=>{
   const ahead=point(r.branch,Math.min(course[r.branch][1],d+look));
   const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
   eye.copy(player).addScaledVector(fwd,-dist);eye.y+=high;
   aim.set(ahead.x+r.offset*.73,ahead.y+lift,ahead.z)
  };
  const rearActive=!!(lookRear&&r.ridgeTruck&&mode==='land'&&!r.done&&view==='run');
  const cabActive=!!(cab&&r.ridgeTruck&&mode==='land'&&!r.done&&!rearActive&&driverEye==='rider'&&(view==='run'||view==='paused'));
  const bowActive=!!(r.ridgeSki&&mode==='sea'&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused'));
  cab?.update(cabActive,r.ridgeTruck?.v,r.ridgeTruck?.steer);
  camera.fov=55;
  if(view==='ready'){
   plane.visible=true;truck.visible=false;gear.visible=false;
   place(plane,-19,65,50,-.34);plane.rotation.z=-.086; sit(pilot,seat(plane));pilot.visible=true;
   player.copy(plane.position);
   eye.set(-27,69,-39);aim.set(-13,58,-63);camera.fov=48;
  }else if(inFlightSeat){
   plane.localToWorld(eye.fromArray(AIR_EYE));
   seatBank=airViewAim(aim,camera.up,eye,{heading:loc.yaw+Math.PI,pitch:r.ridgePlane.pitch+ridgeAirLens.neutralPitch,roll:r.ridgePlane.bank},
    reduce,flightObservation??{yaw:0,pitch:0});
   camera.fov=driverLensFov('air',ridgeAirLens.fov,driverLensChoice);camera.near=AIR_LENS.near;
  }else if(mode==='air'){
   const easeIn=1-ease((d-course.air[1]+115)/66);
   if(r.ridgePlane){const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-13.4);eye.y+=5.02+easeIn*2;aim.copy(player).addScaledVector(f,23);}
   else follow(13.4,5.02+easeIn*2,23,1.18);
   aim.y=player.y+1.27-easeIn*4.5+loc.pitch*12.7;camera.fov=56
   if(r.ridgePlane&&!r.ridgePlane.ground&&flightObservation?.noseFollow)alignFlightChase(eye,aim,player,loc.yaw+Math.PI,r.ridgePlane.pitch,{distance:13.4,height:5.02+easeIn*2,lead:23,aimHeight:1.27-easeIn*4.5,keepHullFramed:true},flightObservation,(x,z)=>ground(x,-z));
   else if(r.ridgePlane&&!r.ridgePlane.ground&&flightObservation)observeFlightChase(eye,aim,player,loc.yaw+Math.PI,flightObservation,(x,z)=>ground(x,-z));
  }else if(mode==='apron'){
   const h=k<2?1.1:1.02;
   aim.copy(player).add(vec(0,.41,0));
   eye.copy(player).add(vec(-3.11,h+.32,-1.55));
   const close=ease((k-3.9)/1.21);eye.lerp(vec(-2.49,26.6+1.61,-1.52),close);
   const blend=ease((k-5.74)/.51);eye.lerp(vec(0,26.6+2.16,4.03),blend);
   aim.lerp(vec(0,26.6+.61,-6),blend);camera.fov=51;
  }else if(mode==='dock'){
   const u=ease((k-2.23)/1.7);
   aim.copy(player).add(vec(0,.51,0));
   eye.copy(player).add(vec(-3.27,1.33,-2.01)).lerp(vec(-2.74,2.04,-147.9),u);
   const b=ease((k-3.94)/.41);eye.lerp(vec(0,2.14,-146.3),b);aim.lerp(vec(0,.44,-157),b)
  }else if(rearActive){
   stockPickupRearPose(truck,eye,aim,camera,(x,z)=>ground(x,-z));
  }else if(mode==='land'&&cabActive){
   cab.pose(eye,aim,camera,driverLensChoice);
   // Keep the actual eye bolted to the stock vehicle. Modestly offset the
   // look angle as the real mountain grade changes, so the next bend,
   // rather than just the near hood or the sky, stays in the windscreen.
   aim.y-=Math.max(-.15,Math.min(.15,loc.pitch??0))*.55*eye.distanceTo(aim);
  }else if(mode==='land'){
   if(r.ridgeTruck){
    const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
    eye.copy(player).addScaledVector(f,-4.31);eye.y+=2.34;
    aim.copy(player).addScaledVector(f,6.2);aim.y+=.52+loc.pitch*1.1;
   }else follow(4.31,2.34,6.2,.5);eye.y=Math.max(eye.y,ground(eye.x,-eye.z)+.42)
  }else if(bowActive){
   stockSkiEyes(eye,aim,camera,mariner,r.ridgeSki,reduce,driverLensChoice,ridgeSkiLens);
  }else {
   if(r.ridgeSki){
    const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-4.62);eye.y+=2.09;
    eye.y=Math.max(eye.y,ridgeForeshoreHeight62(eye.x,-eye.z)+.35);
    aim.copy(player).addScaledVector(f,6);aim.y+=.48;
   }else follow(4.62,2.09,6,.48);
   camera.fov=59
  }
  // Preserve the reservoir's existing external two-hull composition,
  // never apply it to the original steering-seat eye.
  if(realContact?.contact&&!bowActive&&(view==='run'||view==='paused'||view==='won')&&!reduce)frameWaterRecovery(eye,aim,player,foe.position,loc.yaw,realContact.ticks);
  if(view==='won'&&retainedLegacyCargo){
   // Frame the two actual boats. A static result camera never moves
   // either object or claims an on-water handover.
   frameWaterRecovery(eye,aim,player,foe.position,loc.yaw,45);camera.fov=59;
  }
  if(view==='won'&&!realContact?.contact&&!retainedLegacyCargo){
   const a=.55+.14*Math.sin(clock*.6);
   eye.copy(player).add(vec(-3.6*Math.cos(a),1.53,-3.3*Math.sin(a)));
   aim.copy(player).add(vec(0,.82,0));camera.fov=47;
   foe.visible=guard.visible=false;
   treasure.scale.setScalar(.92);treasure.position.copy(player).add(vec(-.19,1.32,-.62));treasure.lookAt(eye);treasure.rotateY(.3*Math.sin(clock*1.5))
  }
  if(camera.aspect<1.22)camera.fov+=Math.min(inFlightSeat||cabActive||rearActive||bowActive?13:23,(1.22-camera.aspect)*35);
  camera.position.copy(eye);camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  return {player,physicalRivalDraw,wreck,driverShot:r.ridgePlane&&mode==='air'?{view:inFlightSeat?'cockpit':'chase',eye:eye.toArray(),aim:aim.toArray(),
   near:camera.near,fov:camera.fov,visualBank:seatBank,glass:flightGlass.count,body:plane.visible,pilot:pilot.visible,model:plane.position.toArray()
  }:r.ridgeTruck&&mode==='land'?{
   view:rearActive?'rear':cabActive?'cab':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,
   frontSteer:r.ridgeTruck.steer,grade:loc.pitch,cab:cab?.read()
  }:r.ridgeSki&&mode==='sea'?{view:bowActive?'bow':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,
   yaw:r.ridgeSki.yaw,rudder:r.ridgeSki.rudder,groundKmH:ridgeDisplayedGroundSpeed(r)*3.6
  }:null,motion:actor.visible?actor.motion:mode,clear:apron.clearance,cargo:{id:selected,sha256:fingerprints[selected],visible:treasure.visible,where:view==='won'?'recovered':mode==='sea'?'enemy-boat':'in-transit',...(retainedLegacyCargo?{visualCustody:'target-stern'}:{})}}
 }
 // Ridge renders this exact lower shell at .64, not the route
 // clearance box used for banks, bridge bases and marker buoys.
 update.ridgeContactHull=()=>originalSkiHull(embeddedBytes(jetSrc))
 update.ridgeAirTerrainModel=plane;
 return bindPaint(update,{'air-A':plane,'pickup-v04':truck,'water-ski':jet})
}

