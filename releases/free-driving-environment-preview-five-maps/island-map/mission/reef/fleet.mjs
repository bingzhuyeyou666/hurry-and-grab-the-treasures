import {reefWingMayContact} from './reef-world-flight.mjs'
import {reefAirGearVisible,reefAirWaterNear} from './air-water-shell.mjs';
import {tidalSkiEyes as stockSkiEyes} from '../tidal/tidal-ski-eyes.mjs'
import {bindStockPickupCab} from '../tidal/tidal-pickup-cab.mjs'
import cabCluster from '../fleet/pickup-cab-cluster.glb'
import {AIR_EYE,AIR_LENS,airViewAim} from '../air-view.mjs'
import {cabGlassOnly,stockPickupRearPose} from '../truck-view.mjs'
import {driverLensFov} from '../driver-lens.mjs'
import {observeFlightChase,alignFlightChase} from '../game-flight-pointer.mjs'
import {createRivalWreckVisual,frameWaterRecovery} from '../maps/rival-wreck-visual.mjs'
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
// The camera sits on the actual stock seated facial eye line. The reef's
// two widely separated fixed channel boards need the tested slightly wider
// lens so both remain readable before the player's real turn.
const reefSkiLens=Object.freeze({eye:Object.freeze([0,.7641,-.302]),slope:-.53,fov:85,pitchCarry:.39});
import {boardingPath,standFromAircraft,standBefore,actorWalk,atSeat} from './apron.mjs'
import {canopyAngle,doorAngle,startFor} from './transfer.mjs'
import {V,SWITCH_A,SWITCH_B,clamp,ease,rampY,target,point,flightAttitude,firstRun,firstLand,lastLand,firstWater,course,bedAt as ground} from './routes.mjs'
// The same stock air-A seating anchor, with room to see both physical reef gates.
const reefAirLens=Object.freeze({neutralPitch:-.022,fov:70});
const vec=(...a)=>new T.Vector3(...a)
export function reefDisplayedGroundSpeed(r){
 // After actual contact the normal hull updater is bypassed in White
 // Reef; the old groundSpeed sample freezes. The player now coasts in
 // the same Rapier world, so read that velocity, never the enemy's.
 const v=r.physicalRecovery?.contact&&r.body?.linvel();
 return v?Math.hypot(v.x,v.z):r.reefSki?.groundSpeed;
}
export async function assemble(scene){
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
 const pickupCab=bindStockPickupCab(truck,(await loader.parseAsync(embeddedBytes(cabCluster),'')).scene,
  {slope:-.165,stabilize:.23,fov:67,maxSteer:.58});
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
 place(plane,...firstRun);place(truck,...firstLand);place(jet,...firstWater);
 const planeSeat=seat(plane),carStart=seat(truck),exit=standFromAircraft(planeSeat),boot=standBefore(carStart),apron=boardingPath(plane,exit,boot);
 place(truck,...lastLand);
 const parked=seat(truck),carExit=standBefore(parked),waterSeat=seat(jet),jetStep=atSeat(waterSeat,startFor.SkiDockMount);
 const dockWalk={pts:[carExit,vec(-1.00,V,-215.75),vec(-.8,V,-216.2),vec(0,rampY(216.88),-216.88),jetStep]};
 dockWalk.lens=dockWalk.pts.slice(1).map((p,i)=>p.distanceTo(dockWalk.pts[i]));dockWalk.length=dockWalk.lens.reduce((a,b)=>a+b,0);
 const player=vec();let lastPark=null,arrived=null,seenDock=null,realDock=null;
 function update(camera,r,view,clock,selected,reduce=false,driverEye='chase',driverLensChoice='normal',lookRear=false,flightObservation=null){
  const index=ids.indexOf(selected),treasure=allPrizes[index];
  if(!treasure)throw Error("实物不在联航共享目录");
  const terminal=view==='lost'?r.terminalView:null;
  // A route is a navigation choice rather than a mounted vehicle. Preserve
  // the exact final scene during a failure, including an interrupted transfer.
  const mode=terminal?.stage??(r.done?(r.sea||r.branch==='lock'||r.branch==='ocean'||r.freeWater&&(r.branch==='reef'||r.branch==='outer')?'sea':r.land||r.branch==='yard'||r.branch==='bank'?'land':'air'):r.stage);
  const {timeInStage:k,location:loc,s,d}=terminal??r;
  const truckPose=terminal?.truck??r.reefTruck,skiPose=terminal?.ski??r.reefSki;
  player.set(loc.x,loc.y,loc.z);
  objects.forEach(o=>o.visible=false);cargoCarrier?.hide();
  canopy.rotation.x=door.rotation.y=0;
  if(r.actualPark){const z=r.actualPark;place(plane,z.x,z.y,-z.z,z.yaw);}else place(plane,...firstRun);
  place(truck,...firstLand);place(jet,...firstWater);
  const wheelPose=mode==='land'?(truckPose??{spin:-d/.211,steer:0}):mode==='dock'||mode==='sea'?r.parkedTruckView:null;
  for(let i=0;i<wheels.length;i++)wheels[i].rotation.set(wheelPose?.spin??0,i<2?(wheelPose?.steer??0):0,0,'YXZ');
  plane.visible=mode==='air'||mode==='apron'||(mode==='land'&&s<30);
  truck.visible=mode==='land'||mode==='dock'||mode==='apron'||mode==='air'&&s>-80||mode==='sea'&&s<248;
  jet.visible=mode==='sea'||mode==='dock'||mode==='land'&&s>166;
  gear.visible=mode!=='air'||reefAirGearVisible(s);
  if(mode==='air'){
   place(plane,loc.x,loc.y,s,loc.yaw);
   const {bank,pitch}=r.reefPlane?{bank:r.reefPlane.bank*((reduce&&!reefWingMayContact(r.reefPlane)&&!reefAirWaterNear(r.reefPlane))?.48:1),pitch:r.reefPlane.pitch}:flightAttitude(s,r.steer,loc.pitch);
   plane.rotation.z=bank;plane.rotation.x=pitch;
   sit(pilot,seat(plane));
  }else if(mode==='apron'){
   if(r.actualPark&&r.actualPark!==lastPark){
    lastPark=r.actualPark;const s0=seat(plane);arrived={s:s0,path:boardingPath(plane,standFromAircraft(s0),boot)};
   }
   const seat0=r.actualPark?arrived.s:planeSeat,path=r.actualPark?arrived.path:apron;
   if(k<2){
    canopy.rotation.x=canopyAngle(k*.5);sit(actor,seat0,'ExitAircraft',k*.5)
   }else if(k<4.59){
    canopy.rotation.x=1.05*(1-ease((k-2.28)/1.14));actorWalk(actor,path,(k-2)/2.59,seat0,carStart,()=>V)
   }else{
    const u=clamp((k-4.59)/1.66);door.rotation.y=doorAngle(u);sit(actor,carStart,'PickupMount',u)
   }
   player.copy(actor.position)
  }else if(mode==='land'){
   place(truck,loc.x,loc.y,s,loc.yaw);
   truck.rotation.x=loc.pitch;
   sit(motorist,seat(truck))
  }else if(mode==='dock'){
   if(r.actualDock){
    const p=r.actualDock;place(truck,p.x,p.y,-p.z,p.yaw);truck.rotation.x=p.pitch;truck.updateMatrixWorld(true);
    if(seenDock!==p){
     seenDock=p;const spot=seat(truck),path={pts:[standBefore(spot),vec(-1.00,V,-215.75),vec(-.8,V,-216.2),vec(0,rampY(216.88),-216.88),jetStep]};
     path.lens=path.pts.slice(1).map((m,i)=>m.distanceTo(path.pts[i]));path.length=path.lens.reduce((a,b)=>a+b,0);
     realDock={spot,path};
    }
   }else place(truck,...lastLand);
   const dockSeat=r.actualDock?realDock.spot:parked,walk=r.actualDock?realDock.path:dockWalk;
   if(k<1.01){
    const u=1-k/1.01;door.rotation.y=doorAngle(u);sit(actor,dockSeat,'PickupMount',u)
   }else if(k<3.23){
    actorWalk(actor,walk,(k-1.01)/2.22,dockSeat,waterSeat,(_,z)=>rampY(-z))
   }else sit(actor,waterSeat,'SkiDockMount',(k-3.23)/1.12);
   player.copy(actor.position)
  }else{
   if(r.actualDock){const p=r.actualDock;place(truck,p.x,p.y,-p.z,p.yaw);}else place(truck,...lastLand);
   place(jet,loc.x,loc.y+.015*Math.sin(clock*9),s,loc.yaw);
   jet.rotation.z=skiPose?skiPose.roll*(reduce?.43:1):-r.steer*.026;
   if(skiPose)jet.rotation.x=skiPose.pitch*(reduce?.55:1);
   sit(mariner,seat(jet))
  }
  const rearActive=!!(lookRear&&r.reefTruck&&mode==='land'&&!r.done&&view==='run');
  const cabActive=!rearActive&&view!=='ready'&&view!=='won'&&view!=='lost'&&mode==='land'&&!!r.reefTruck&&driverEye==='rider';
  pickupCab.update(cabActive,r.reefTruck?.v,r.reefTruck?.steer);
  let physicalRivalDraw=null,retainedLegacyCargo=false;
  const realContact=r.collisionRecoveryRead?.();
  const bowActive=!!(r.reefSki&&mode==='sea'&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused'));
  if(realContact?.contact&&!rivalWreckVisual)rivalWreckVisual=createRivalWreckVisual(scene,foe);
  const wreck=rivalWreckVisual?.(mode==='sea'?realContact:null,reduce);
  if(mode==='sea'){
   const f=r.rival(),g=realContact??{x:f.x,y:.04,s:f.s,yaw:0};
   foe.visible=guard.visible=true;
   place(foe,g.x,g.y,g.s,g.yaw);sit(guard,seat(foe));
   if(realContact)physicalRivalDraw={x:foe.position.x,y:foe.position.y,z:foe.position.z,yaw:foe.rotation.y};
   treasure.visible=true;treasure.scale.setScalar(.72);
   const legacySea=!r.physicalFinish;
   if(r.physicalFinish){
    // A verified stop awards the collectible, not a jump across seawater.
    // This map uses the measured stock hull. Keep the load on its actual
    // stern support, or retain the original anchor for other hull geometry.
    if(!cargoCarrier?.place(treasure,selected)){
     const owner=foe,a=owner.getObjectByName('cargo_anchor');treasure.scale.setScalar(.46);treasure.position.copy(a.getWorldPosition(vec()));treasure.quaternion.copy(owner.quaternion);treasure.updateMatrixWorld(true)
    }
   }else if(legacySea&&cargoCarrier?.place(treasure,selected)){
    // The original automatic result registers ownership only. Keep the
    // same visible load supported by the same target hull during pursuit
    // and after that result: no staged transfer or change of size.
    retainedLegacyCargo=true;
   }else place(treasure,f.x,1.95+.1*Math.sin(clock*3),f.s,clock*.95)
  }
  const inFlightSeat=Boolean(mode==='air'&&r.reefPlane&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused'));
  flightGlass.set(inFlightSeat);camera.up.set(0,1,0);
  let eye=vec(),aim=vec(),seatBank=0;
  const follow=(dist,high,look,lift)=>{
   const ahead=point(r.branch,Math.min(course[r.branch][1],s+look));
   const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
   eye.copy(player).addScaledVector(fwd,-dist);eye.y+=high;
   aim.set(ahead.x+r.offset*.73,ahead.y+lift,ahead.z)
  };
  camera.fov=55;
  if(view==='ready'){
   plane.visible=true;truck.visible=false;gear.visible=false;
   place(plane,-16,46,163,-.37);plane.rotation.z=-.086; sit(pilot,seat(plane));pilot.visible=true;
   player.copy(plane.position);
   eye.set(-25,53,-154);aim.set(-10,37,-181);camera.fov=49;
  }else if(inFlightSeat){
   plane.localToWorld(eye.fromArray(AIR_EYE));
   seatBank=airViewAim(aim,camera.up,eye,{heading:loc.yaw+Math.PI,pitch:r.reefPlane.pitch+reefAirLens.neutralPitch,roll:r.reefPlane.bank},
    reduce,flightObservation??{yaw:0,pitch:0});
   camera.fov=driverLensFov('air',reefAirLens.fov,driverLensChoice);camera.near=AIR_LENS.near;
  }else if(mode==='air'){
   const easeIn=1-ease((s+116)/75);
   if(r.reefPlane){
    const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-13.4);eye.y+=5.02+easeIn*2;aim.copy(player).addScaledVector(f,23);
   }else follow(13.4,5.02+easeIn*2,23,1.18);
   aim.y=player.y+1.45-easeIn*5.0+loc.pitch*10.4;camera.fov=56
   if(r.reefPlane&&!r.reefPlane.onDeck&&flightObservation?.noseFollow)alignFlightChase(eye,aim,player,loc.yaw+Math.PI,r.reefPlane.pitch,{distance:13.4,height:5.02+easeIn*2,lead:23,aimHeight:1.45-easeIn*5.0},flightObservation,(x,z)=>ground(x,-z));
   else if(r.reefPlane&&!r.reefPlane.onDeck&&flightObservation)observeFlightChase(eye,aim,player,loc.yaw+Math.PI,flightObservation,(x,z)=>ground(x,-z));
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
   eye.copy(player).add(vec(-3.27,1.33,-2.01)).lerp(vec(-2.74,2.32,-222.8),u);
   const b=ease((k-3.94)/.41);eye.lerp(vec(0,2.38,-221.5),b);aim.lerp(vec(0,.44,-233),b)
  }else if(mode==='land'){
   if(rearActive)stockPickupRearPose(truck,eye,aim,camera,(x,z)=>ground(x,-z));
   else if(cabActive)pickupCab.pose(eye,aim,camera,driverLensChoice);
   else{
    if(truckPose){const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
     eye.copy(player).addScaledVector(f,-4.31);eye.y+=2.34;aim.copy(player).addScaledVector(f,6.2);aim.y+=.5+loc.pitch*1.4;
    }else follow(4.31,2.34,6.2,.5);
    eye.y=Math.max(eye.y,ground(eye.x,-eye.z)+.42);
   }
  }else if(bowActive){
   stockSkiEyes(eye,aim,camera,mariner,r.reefSki,reduce,driverLensChoice,reefSkiLens);
  }else {
   if(skiPose){const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-4.62);eye.y+=2.09;aim.copy(player).addScaledVector(f,6);aim.y+=.48;}
   else follow(4.62,2.09,6,.48);camera.fov=59
  }
  // The established two-boat frame stays on chase and results. Do
  // not apply that external framing to the actual player's eye.
  if(realContact?.contact&&!bowActive&&(view==='run'||view==='paused'||view==='won')&&!reduce)frameWaterRecovery(eye,aim,player,foe.position,loc.yaw,realContact.ticks);
  if(view==='won'&&retainedLegacyCargo){
   // A result camera can frame both existing boats without suggesting a
   // physical transfer or moving either actor.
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
  return {player,physicalRivalDraw,wreck,driverShot:r.reefPlane&&mode==='air'?{view:inFlightSeat?'cockpit':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,
   visualBank:seatBank,glass:flightGlass.count,body:plane.visible,pilot:pilot.visible,model:plane.position.toArray()}
   :r.reefTruck&&mode==='land'?{view:rearActive?'rear':cabActive?'cab':'chase',eye:eye.toArray(),aim:aim.toArray(),
   near:camera.near,fov:camera.fov,frontSteer:r.reefTruck.steer,bodyPitch:loc.pitch,cab:pickupCab.read()}:r.reefSki&&mode==='sea'?{view:bowActive?'bow':'chase',eye:eye.toArray(),aim:aim.toArray(),
   near:camera.near,fov:camera.fov,yaw:r.reefSki.yaw,rudder:r.reefSki.steer,groundKmH:reefDisplayedGroundSpeed(r)*3.6}:null,motion:actor.visible?actor.motion:mode,clear:apron.clearance,cargo:{id:selected,sha256:fingerprints[selected],visible:treasure.visible,where:view==='won'?'recovered':mode==='sea'?'enemy-boat':'in-transit',...(retainedLegacyCargo?{visualCustody:'target-stern'}:{})}}
 }
 // Use this map's actual rendered jet source. It is the same asset whose
 // lower-hull convex fit is already derived in the Tide Port build.
 update.reefContactHull=()=>originalSkiHull(embeddedBytes(jetSrc))
 return bindPaint(update,{'air-A':plane,'pickup-v04':truck,'water-ski':jet})
}

