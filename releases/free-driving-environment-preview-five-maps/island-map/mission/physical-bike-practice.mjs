// Optional original-islands motorcycle mechanics training, unequivocally no
// rider-IK claim and no score/target/transfer. Existing game routes are untouched.
import R from '@dimforge/rapier3d-compat';
import moto from './fleet/road-moto.glb';
import {embeddedBytes} from '../embedded-assets.mjs';
import {DECK,START} from './free-dock-drive.mjs';
import {roads} from '../routes.js';
import {WorldBikeDrill} from './world-bike-route.mjs';
import {createDynamicMotorcycle} from './islands-dynamic-bike.mjs';
import {cutStockBikeGLB,registerDockBikePhysics,passageAcrossExit} from './physical-bike-quay.mjs';
let engine;
export async function prepareBikePractice(land){
 const cranes=await land.quay.rig.ready;
 if(!cranes)throw Error('original dock cranes have not decoded');
 try{await (engine??=R.init());}catch(e){engine=null;throw e;}
 return registerDockBikePhysics(land.quay,land.surveyedRoad.mesh,roads.PD,{fit:cutStockBikeGLB(embeddedBytes(moto)),seed:START});
}
export class PhysicalBikePractice extends WorldBikeDrill{
 constructor(terrain,roadWorld,geometry){
  super(terrain,roadWorld);
  this.physicalBikeDrill=true;
  this.exitGate=geometry.exit;
  this.physics=createDynamicMotorcycle(R,{...geometry,seed:{...START,y:DECK.y1}});
  this.fallTicks=0;this.lastBikeContact=null;this.impactStep=-1;this.signedDistance=0;this.physicsOutcome=null;
  this.applyRigidBike(this.physics.read());
 }
 applyRigidBike(o,previous){
  const a=this.player;
  if(previous)this.signedDistance+=Math.sign(o.speed)*Math.hypot(o.x-previous.x,o.z-previous.z);
  a.p.set(o.x,o.y,o.z);a.heading=o.h;a.roll=o.lean;a.speed=o.speed;a.frontSteer=o.wheel;
  a.bikeVisual={y:o.y,pitch:o.pitch,travel:this.signedDistance,walking:o.walking,physicalQuaternion:o.q};
  this.bikePose=o;this.dockReady=false;
 }
 releaseWorldInput(){this.physics?.release();}
 releaseMotoParkingChord(){this.physics?.releaseParkingChord();}
 landTick(input){
  for(let n=0;n<2;n++){
   const prev=this.bikePose,o=this.physics.step(input);
   this.applyRigidBike(o,prev);
   const impact=o.impacts.at(-1);if(impact&&impact.step>this.impactStep){
    this.impactStep=impact.step;this.lastBikeContact={...impact,at:this.tickNo};
   }
   if(o.failure)this.fallTicks++;
   if(this.fallTicks&&(o.y<.24||this.fallTicks>175)){
    this.physicsOutcome=o.failure;this.setStage('lost');break;
   }
   if(passageAcrossExit(this.exitGate,prev,o)){
    this.physicsOutcome='bridge-exit';this.setStage('lost');break;
   }
  }
 }
 dispose(){this.physics?.dispose();this.physics=null;}
}
