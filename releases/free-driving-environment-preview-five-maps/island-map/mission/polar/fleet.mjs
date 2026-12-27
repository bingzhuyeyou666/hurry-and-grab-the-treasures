import {polarDisplayedGroundSpeed} from './actual-water-readout.mjs';
import {bindMeasuredStockSternCarrier} from '../tidal/stock-stern-cargo-carrier.mjs'
import {polarShowsKnownDecoyLoss} from './visual-water-glyphs.mjs'
import {polarWingMayContact} from './polar-world-flight.mjs'
import {polarTruckServiceBraking} from './polar-free-pickup.mjs'
import {createRivalWreckVisual,frameWaterRecovery} from '../maps/rival-wreck-visual.mjs'
import {AIR_EYE,AIR_LENS,airViewAim} from '../air-view.mjs'
import {cabGlassOnly} from '../truck-view.mjs'
import {driverLensFov} from '../driver-lens.mjs'
import {observeFlightChase,alignFlightChase} from '../game-flight-pointer.mjs'
import {tidalSkiEyes as stockSkiEyes,TIDAL_SEATED_SKI_PROFILE} from '../tidal/tidal-ski-eyes.mjs'
import {bindTidalPickupCab as bindVerifiedStockPickupCab} from '../tidal/tidal-pickup-cab.mjs'
import cabCluster from '../fleet/pickup-cab-cluster.glb'
import {makePickupFrame58,posePickupLamps58} from './pickup-light-r58.mjs'
import * as T from 'three'
import {bindPaint,isolateVehicleMaterials} from '../maps/paint.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import planeSrc from '../fleet/air-A.glb'
import truckSrc from '../fleet/pickup-v04.glb'
import jetSrc from '../fleet/water-ski.glb'
import {originalSkiHull} from '../tidal/physical-ski-body.mjs'
import flyer from '../fleet/hero-fly.glb'
import driver from '../fleet/hero-car.glb'
import rider from '../fleet/hero-ski.glb'
import transferSrc from '../fleet/hero-transitions.glb'
import {embeddedBytes} from '../../embedded-assets.mjs'
import assets,{fingerprints} from '../treasure-assets/catalog.generated.js'
const entries=Object.entries(assets),ids=entries.map(([id])=>id);
import {meshHeight as ground} from './terrain-data.mjs'
import {boardingPath,standFromAircraft,standBefore,actorWalk,atSeat} from './apron.mjs'
import {canopyAngle,doorAngle,startFor} from './transfer.mjs'
import {V,SWITCH_A,SWITCH_B,clamp,ease,rampY,target,decoy,point,flightAttitude,firstRun,firstLand,lastLand,firstWater,course} from './routes.mjs'
import {polarLookback,POLAR_LOOKBACK} from './lookback.mjs'
// Actual air-A seat. The neutral eye framing leaves room for the stock
// illuminated snow horizon and high approach gates, not brighter scene lights.
const polarAirLens=Object.freeze({neutralPitch:.022,fov:68});
const vec=(...a)=>new T.Vector3(...a)
// The shipped hull and baked rider are exactly the verified Tide Port assets.
// Use their actual seated face correspondence, but Polar's own fixed pitch
// leaves the real symbol above the pursuit boat readable at close approach.
const polarSkiLens=Object.freeze({eye:TIDAL_SEATED_SKI_PROFILE.eye,slope:-.48,fov:81,pitchCarry:.43});
export async function assemble(scene,options={}){
 const loader=new GLTFLoader;
 const parsed=await Promise.all([planeSrc,truckSrc,jetSrc,flyer,driver,rider,transferSrc,...entries.map(i=>i[1])].map(bytes=>loader.parseAsync(embeddedBytes(bytes),'')));
 const [plane,truck,jet,pilot,motorist,mariner,actor,...allPrizes]=parsed.map(g=>g.scene);
 const foe=jet.clone(true),falseBoat=jet.clone(true),guard=clone(mariner);let rivalWreckVisual=null;
 const glance=clone(actor),glanceHead=glance.getObjectByName('Head');
 const skiClip=parsed[6].animations.find(c=>c.name==='RideSki');
 const gazeMixer=glanceHead&&skiClip?new T.AnimationMixer(glance):null;
 if(gazeMixer){const hold=gazeMixer.clipAction(skiClip);hold.play();hold.paused=true;hold.time=0;gazeMixer.update(0);}
 const neutralHead=glanceHead?.quaternion.clone(),axis=new T.Vector3(),basis=new T.Quaternion(),yawArt=new T.Quaternion();
 glance.name='Polar confirmed rival / existing RideSki rig';
 const objects=[plane,truck,jet,pilot,motorist,mariner,actor,foe,falseBoat,guard,glance,...allPrizes];
 for(const group of objects){
  scene.add(group);
  group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 }
 for(const group of [foe,guard,glance]){
  group.traverse(o=>{if(!o.isMesh)return;
   o.material=o.material.clone();
   const c=o.material.color;if(c&&c.r>.2)c.lerp(new T.Color(0xc45143),.78)
  })
 }
 // The alternate lantern craft uses the stock model and its original lamp
 // palette: a player's bought skin must never recolor this separate vessel.
 isolateVehicleMaterials(falseBoat);
 plane.scale.setScalar(.78);truck.scale.setScalar(.394);jet.scale.setScalar(.64);foe.scale.setScalar(.64);falseBoat.scale.setScalar(.64);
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
 const cab=options.freeLand?bindVerifiedStockPickupCab(truck,(await loader.parseAsync(embeddedBytes(cabCluster),'')).scene):null;
 place(plane,...firstRun);place(truck,...firstLand);place(jet,...firstWater);
 const planeSeat=seat(plane),carStart=seat(truck),exit=standFromAircraft(planeSeat),boot=standBefore(carStart),apron=boardingPath(plane,exit,boot);
 place(truck,...lastLand);
 const parked=seat(truck),carExit=standBefore(parked),waterSeat=seat(jet),jetStep=atSeat(waterSeat,startFor.SkiDockMount);
 const dockWalk={pts:[carExit,vec(-1.02,V,-139.81),vec(-.82,V,-140.11),vec(0,rampY(140.65),-140.65),jetStep]};
 dockWalk.lens=dockWalk.pts.slice(1).map((p,i)=>p.distanceTo(dockWalk.pts[i]));dockWalk.length=dockWalk.lens.reduce((a,b)=>a+b,0);
 let realApron=null,parkToken=null,realDock=null,dockToken=null;
 const player=vec(),pickupLamps=makePickupFrame58();
 // The two existing rear lens meshes use one stock red-emitting material.
 // Reuse its authored emission at full service brake; the same lens is
 // visibly less emissive while driving/coasting or applying reverse thrust.
 // No geometry, point lights, extra draw pass, or forward lamps are added.
 const rearLens=new Map();
 truck.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])
  if(m?.name==='vermillion tail'&&m.emissive&&!rearLens.has(m))rearLens.set(m,m.emissiveIntensity);});

 function update(camera,r,view,clock,selected,reduce=false,driverEye='chase',driverLensChoice='normal',lookRear=false,flightObservation=null){
  const rivalTurn=gazeMixer?polarLookback(r,reduce):0;
  ;
  const index=ids.indexOf(selected),treasure=allPrizes[index];
  if(!treasure)throw Error("实物不在联航共享目录");
  const phase=r.done?r.events.filter(e=>['air','apron','land','dock','sea'].includes(e.id)).at(-2)?.id||'air':r.stage;
  const mode=r.done?(r.sea||r.branch==='lock'||r.branch==='ocean'||r.freeWater&&(r.branch==='quiet'||r.branch==='rapid')?'sea':r.land||r.branch==='yard'||r.branch==='bank'?'land':'air'):phase;
  const k=r.timeInStage,loc=r.location,s=r.s,d=r.d;
  player.set(loc.x,loc.y,loc.z);
  objects.forEach(o=>o.visible=false);cargoCarrier?.hide();
  canopy.rotation.x=door.rotation.y=0;
  if(r.actualPark){const p=r.actualPark;place(plane,p.x,p.y,-p.z,p.yaw);}else place(plane,...firstRun);
  place(truck,...firstLand);place(jet,...firstWater);
  // Every presentation starts from the actual phase and its own wheels.
  // A later attempt may reuse the same GLB but must not inherit old steering.
  const wheelPose=mode==='land'?(r.polarTruck??{spin:-d/.211,steer:0}):mode==='dock'||mode==='sea'?r.parkedTruckView:null;
  for(let i=0;i<wheels.length;i++)wheels[i].rotation.set(wheelPose?.spin??0,i<2?(wheelPose?.steer??0):0,0,'YXZ');
  plane.visible=mode==='air'||mode==='apron'||(mode==='land'&&r.d<35);
  truck.visible=mode==='land'||mode==='dock'||mode==='apron'||mode==='air'&&s>-80||mode==='sea'&&s<195;
  jet.visible=mode==='sea'||mode==='dock'||mode==='land'&&s>110;
  gear.visible=mode!=='air'||s>-76;
  if(mode==='air'){
   place(plane,loc.x,loc.y,s,loc.yaw);
   const {bank,pitch}=r.polarPlane?{bank:r.polarPlane.bank*(reduce&&!polarWingMayContact(r.polarPlane)&&!r.polarTerrainShell?.near(r.polarPlane,.12) ? .46 : 1),pitch:r.polarPlane.pitch}:flightAttitude(d,r.steer,loc.pitch,r.vertical);
   plane.rotation.z=bank;plane.rotation.x=pitch;
   sit(pilot,seat(plane));
  }else if(mode==='apron'){
   if(r.actualPark&&parkToken!==r.actualPark){
    parkToken=r.actualPark;const at=seat(plane);
    realApron={at,path:boardingPath(plane,standFromAircraft(at),boot)};
   }
   const start=r.actualPark?realApron.at:planeSeat,path=r.actualPark?realApron.path:apron;
   if(k<2){
    canopy.rotation.x=canopyAngle(k*.5);sit(actor,start,'ExitAircraft',k*.5)
   }else if(k<4.59){
    canopy.rotation.x=1.05*(1-ease((k-2.28)/1.14));actorWalk(actor,path,(k-2)/2.59,start,carStart,()=>26.6)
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
    if(dockToken!==p){
     const seat0=seat(truck),path={pts:[standBefore(seat0),vec(-1.03,V,-139.81),vec(-.81,V,-140.11),vec(0,rampY(140.65),-140.65),jetStep]};
     path.lens=path.pts.slice(1).map((m,i)=>m.distanceTo(path.pts[i]));path.length=path.lens.reduce((a,b)=>a+b,0);
     realDock={seat0,path};dockToken=p;
    }
   }else place(truck,...lastLand);
   const dockSeat=r.actualDock?realDock.seat0:parked,walk=r.actualDock?realDock.path:dockWalk;
   if(k<1.01){
    const u=1-k/1.01;door.rotation.y=doorAngle(u);sit(actor,dockSeat,'PickupMount',u)
   }else if(k<3.23){
    actorWalk(actor,walk,(k-1.01)/2.22,dockSeat,waterSeat,(_,z)=>rampY(-z))
   }else sit(actor,waterSeat,'SkiDockMount',(k-3.23)/1.12);
   player.copy(actor.position)
  }else{
   if(r.actualDock){const p=r.actualDock;place(truck,p.x,p.y,-p.z,p.yaw);truck.rotation.x=p.pitch;}else place(truck,...lastLand);
   place(jet,loc.x,loc.y+.015*Math.sin(clock*9),s,loc.yaw);
   jet.rotation.z=r.polarSki?r.polarSki.lean*(reduce?.44:1):-r.steer*.026;
   if(r.polarSki)jet.rotation.x=r.polarSki.pitch*(reduce?.56:1);
   sit(mariner,seat(jet))
  }
  let physicalRivalDraw=null,retainedLegacyCargo=false;
  const realContact=r.collisionRecoveryRead?.();
  if(realContact?.contact&&!rivalWreckVisual)rivalWreckVisual=createRivalWreckVisual(scene,foe);
  const wreck=rivalWreckVisual?.(mode==='sea'?realContact:null,reduce);
  if(mode==='sea'){
   const f=r.rival(),illusion=r.illusion(),g=realContact??{x:f.x,y:.04,s:f.s,yaw:0};
   falseBoat.visible=!r.done||(view==='lost'&&polarShowsKnownDecoyLoss(r));place(falseBoat,illusion.x,.04,illusion.s);
   foe.visible=true;
   place(foe,g.x,g.y,g.s,g.yaw);
   if(realContact)physicalRivalDraw={x:foe.position.x,y:foe.position.y,z:foe.position.z,yaw:foe.rotation.y};
   // Genuine seat and grip anchors move together with the short visual hull
   // lean. Boat heading, position, rules and fake boat stay on old tracks.
   if(!realContact&&Math.abs(rivalTurn)>.0001){
    foe.rotation.z=-POLAR_LOOKBACK.bank*rivalTurn;
    sit(glance,seat(foe));
    glance.updateMatrixWorld(true);
    glanceHead.parent.getWorldQuaternion(basis).invert();
    axis.set(0,1,0).applyQuaternion(basis);
    yawArt.setFromAxisAngle(axis,-POLAR_LOOKBACK.head*rivalTurn);
    glanceHead.quaternion.copy(yawArt).multiply(neutralHead);
   }else sit(guard,seat(foe));
   treasure.visible=r.confirmed;treasure.scale.setScalar(.72);
   if(r.physicalFinish&&r.confirmed){
    // A verified stop awards the collectible, not a jump across seawater.
    // Keep the load at this map's actual opponent cargo anchor through the result.
    if(!cargoCarrier?.place(treasure,selected)){
     const owner=foe,a=owner.getObjectByName('cargo_anchor');treasure.scale.setScalar(.46);treasure.position.copy(a.getWorldPosition(vec()));treasure.quaternion.copy(owner.quaternion);treasure.updateMatrixWorld(true);
    }
   }else if(!r.physicalFinish&&r.confirmed&&cargoCarrier?.place(treasure,selected)){
    // Only an already-identified genuine Polar carrier has this cargo.
    // The ordinary automatic result registers collection, not a physical
    // handover. Keep the same measured stock tray, boat and seated actor
    // before and after settlement. Never expose a load on the decoy.
    retainedLegacyCargo=true;
   }else place(treasure,f.x,1.95+.1*Math.sin(clock*3),f.s,clock*.95)
  }
  const inFlightSeat=Boolean(mode==='air'&&r.polarPlane&&!r.done&&driverEye==='rider'&&(view==='run'||view==='paused'));
  flightGlass.set(inFlightSeat);camera.up.set(0,1,0);
  let eye=vec(),aim=vec(),seatBank=0;
  const follow=(dist,high,look,lift)=>{
   const ahead=point(r.branch,Math.min(course[r.branch][1],d+look));
   const fwd=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
   eye.copy(player).addScaledVector(fwd,-dist);eye.y+=high;
   aim.set(ahead.x+r.offset*.73,ahead.y+lift,ahead.z)
  };
  const cabActive=!!(cab&&r.polarTruck&&mode==='land'&&!r.done&&!lookRear&&driverEye==='rider'&&
    (view==='run'||view==='paused'));
  const skiEye=!!(mode==='sea'&&r.polarSki&&!r.done&&driverEye==='rider'&&
    (view==='run'||view==='paused'));
  cab?.update(cabActive,r.polarTruck?.v,r.polarTruck?.steer);
  camera.fov=55;
  if(view==='ready'){
   plane.visible=true;truck.visible=false;gear.visible=false;
   place(plane,-16,74,-111,-.24);plane.rotation.z=-.086; sit(pilot,seat(plane));pilot.visible=true;
   player.copy(plane.position);
   eye.set(-31,78,126);aim.set(-8,69,93);camera.fov=48;
  }else if(inFlightSeat){
   plane.localToWorld(eye.fromArray(AIR_EYE));
   seatBank=airViewAim(aim,camera.up,eye,{heading:loc.yaw+Math.PI,pitch:r.polarPlane.pitch+polarAirLens.neutralPitch,roll:r.polarPlane.bank},
    reduce,flightObservation??{yaw:0,pitch:0});
   camera.fov=driverLensFov('air',polarAirLens.fov,driverLensChoice);camera.near=AIR_LENS.near;
  }else if(mode==='air'){
   const easeIn=1-ease((d-course.air[1]+115)/66);
   if(r.polarPlane){
    const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-13.4);eye.y+=5.02+easeIn*2;aim.copy(player).addScaledVector(f,23);
   }else follow(13.4,5.02+easeIn*2,23,1.18);
   aim.y=player.y+1.27-easeIn*4.5+loc.pitch*12.7;camera.fov=56
   if(r.polarPlane&&!r.polarPlane.onDeck&&flightObservation?.noseFollow)alignFlightChase(eye,aim,player,loc.yaw+Math.PI,r.polarPlane.pitch,{distance:13.4,height:5.02+easeIn*2,lead:23,aimHeight:1.27-easeIn*4.5},flightObservation,(x,z)=>ground(x,-z));
   else if(r.polarPlane&&!r.polarPlane.onDeck&&flightObservation)observeFlightChase(eye,aim,player,loc.yaw+Math.PI,flightObservation,(x,z)=>ground(x,-z));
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
  }else if(mode==='land'&&cabActive){
   cab.pose(eye,aim,camera,driverLensChoice);
   // Keep the stock headlamp footprint and the snowbank/road boundary in
   // view on a grade. This adjusts the look angle, not the seated eye,
   // world lighting, headlamps, or anything the player drives.
   aim.y-=Math.max(-.14,Math.min(.14,loc.pitch??0))*.42*eye.distanceTo(aim);
  }else if(mode==='land'){
   if(r.polarTruck){
    const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));
    if(lookRear){
     // Deliberate single-camera rear close view, not a mirror. Stay above
     // the actual occupied pickup and keep its body/grade as the anchor.
     // A downward wide framing shows low guardrails before reversing
     // contact; real sideward blind spots and occlusion remain.
     truck.localToWorld(eye.set(0,4.15,.30));
     eye.y=Math.max(eye.y,ground(eye.x,-eye.z)+.34);
     const back=vec(0,0,1).applyQuaternion(truck.quaternion).setY(0).normalize();
     aim.copy(eye).addScaledVector(back,2.4);aim.y-=2.0;
     camera.fov=82;camera.near=.035;
    }else{
     eye.copy(player).addScaledVector(f,-4.31);eye.y+=2.34;aim.copy(player).addScaledVector(f,6.2);aim.y+=.5+loc.pitch*1.3;
    }
   }
   else follow(4.31,2.34,6.2,.5);eye.y=Math.max(eye.y,ground(eye.x,-eye.z)+.42)
  }else if(skiEye){
   stockSkiEyes(eye,aim,camera,mariner,r.polarSki,reduce,driverLensChoice,polarSkiLens);
  }else {
   if(r.polarSki){
    const f=vec(-Math.sin(loc.yaw),0,-Math.cos(loc.yaw));eye.copy(player).addScaledVector(f,-4.62);eye.y+=2.09;
    aim.copy(player).addScaledVector(f,6.0);aim.y+=.48;
   }else follow(4.62,2.09,6,.48);camera.fov=59
  }
  // A live contact does not change the selected seat. Frame both hulls
  // only from chase or the existing results view, never from the bow eye.
  if(!skiEye&&realContact?.contact&&(view==='run'||view==='paused'||view==='won')&&!reduce)frameWaterRecovery(eye,aim,player,foe.position,loc.yaw,realContact.ticks);
  if(view==='won'&&retainedLegacyCargo){
   // The original automatic qualification uses a standoff envelope:
   // compose the actual two boats without making either jump or docking.
   frameWaterRecovery(eye,aim,player,foe.position,loc.yaw,45);camera.fov=59;
  }
  if(view==='won'&&!realContact?.contact&&!retainedLegacyCargo){
   const a=.55+.14*Math.sin(clock*.6);
   eye.copy(player).add(vec(-3.6*Math.cos(a),1.53,-3.3*Math.sin(a)));
   aim.copy(player).add(vec(0,.82,0));camera.fov=47;
   foe.visible=guard.visible=glance.visible=false;
   treasure.scale.setScalar(.92);treasure.position.copy(player).add(vec(-.19,1.32,-.62));treasure.lookAt(eye);treasure.rotateY(.3*Math.sin(clock*1.5))
  }
  if(camera.aspect<1.22)camera.fov+=Math.min(inFlightSeat||cabActive||skiEye||lookRear?13:23,(1.22-camera.aspect)*35);
  camera.position.copy(eye);camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // An occupied pickup in paused/neutral/ordinary drive shows the running
  // lens, never a stale brake from the previous seat. Non-driving scenes
  // retain their authored material. Directional R58 headlights are unchanged.
  const roadTail=r.stage==='land'&&r.polarTruck&&(view==='run'||view==='paused');
  const tailLevel=roadTail&&!(view==='run'&&polarTruckServiceBraking(r))?.35:1;
  for(const [m,authored] of rearLens)m.emissiveIntensity=authored*tailLevel;
  posePickupLamps58(pickupLamps,truck,r.stage,view);
  return {player,pickupLamps,rivalTurn,physicalRivalDraw,wreck,driverShot:r.polarPlane&&mode==='air'?{view:inFlightSeat?'cockpit':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,
   visualBank:seatBank,glass:flightGlass.count,body:plane.visible,pilot:pilot.visible,model:plane.position.toArray()}
   :r.polarTruck&&mode==='land'?{
   view:lookRear?'rear':cabActive?'cab':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,
   frontSteer:r.polarTruck.steer,grade:loc.pitch,cab:cab?.read()
  }:r.polarSki&&mode==='sea'?{view:skiEye?'bow':'chase',eye:eye.toArray(),aim:aim.toArray(),near:camera.near,fov:camera.fov,
   yaw:r.polarSki.yaw,rudder:r.polarSki.rud,groundKmH:polarDisplayedGroundSpeed(r)*3.6
  }:null,opticalExclusions:[foe,falseBoat,guard,glance,treasure],motion:actor.visible?actor.motion:mode,clear:apron.clearance,cargo:{id:selected,sha256:fingerprints[selected],visible:treasure.visible,where:view==='won'?'recovered':mode==='sea'?'enemy-boat':'in-transit',...(retainedLegacyCargo?{visualCustody:'target-stern'}:{})}}
 }
 // Obtain the exact stock hull the Polar fleet actually drew at .64.
 update.polarAirTerrainModel=plane;
 update.polarContactHull=()=>originalSkiHull(embeddedBytes(jetSrc))
 return bindPaint(update,{'air-A':plane,'pickup-v04':truck,'water-ski':jet})
}

