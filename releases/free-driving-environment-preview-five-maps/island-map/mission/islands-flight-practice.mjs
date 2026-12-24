import {IslandsFreeAirMission,islandAirGate} from './islands-free-air-mission.mjs';
import {createWorldAirControl} from './islands-free-air-controls.mjs';
import {createAirBoost,AIR_BOOST_PROFILE} from './arcade-air-boost.mjs';
import {createHeldFlightEnergy} from './keyboard-led-flight.mjs';
import {nodes} from '../routes.js';
const DT=1/60, RUNWAY='A', LANDED=660;
// A deliberately short independent in-air training start, outside the same
// landing window used in a run. This is not a takeoff simulation or run shortcut.
export function trainingAirStart(space){
 const [padX,padZ]=nodes[RUNWAY],x=padX-.9;
 for(const end of [1,-1]){
  const check=Array.from({length:32},(_,i)=>padZ+end*(58-i));
  const y=Math.max(23,...check.map(z=>space.low(x,z)+.55));
  if(y>25.6||!check.every(z=>space.legal(x,y,z)))continue;
  return {x,y,z:check[0],h:end>0?Math.PI:0,speed:4.5};
 }
 return null;
}
export class IslandsFlightPractice extends IslandsFreeAirMission{
 constructor(options){super(options);this.airDrill=true;}
 go(mode=this.preferredAirMode){
  if(this.stage!=='ready')return false;
  const start=trainingAirStart(this.freeAirSpace);if(!start)return false;
  this.preferredAirMode=mode==='keyboard'?'keyboard':'legacy';
  this.airBoost=this.preferredAirMode==='keyboard'?createHeldFlightEnergy(AIR_BOOST_PROFILE.islands):createAirBoost(AIR_BOOST_PROFILE.islands);
  this.flight=createWorldAirControl(start,this.freeAirSpace,this.airBoost);
  // Only the genuine return/landing permission is enabled. No rival, pursuit
  // interactions, checkpoint, challenge time, inventory or settlement exists.
  this.flightReturn={island:RUNWAY,mode:'practice-approach'};
  this.setStage('air');this.syncPilot(this.flight.read());return true;
 }
 syncPilot(p){
  this.player.p.set(p.x,p.y,p.z);this.player.heading=p.h;this.player.speed=p.speed;
  this.player.roll=p.bank||0;this.player.pitch=p.pitch||0;
  this.flightSnapshot={pilot:p,gate:islandAirGate(p,RUNWAY),ret:RUNWAY};
 }
 airTick(input){
  // The same fixed flight steering, world collision volume and boost as the
  // normal original-islands return leg. Do not step or spawn a chase carrier.
  this.syncPilot(this.flight.step({...input,allowAirBoost:true,airControlMode:this.preferredAirMode},DT));
  if(input.interact&&!this.previous.interact)this.requestAirLanding();
 }
 landingTick(){
  // Animate the same verified approach and parking path as the formal return.
  // Suppress the formal aircraft-to-ground vehicle confirmation in this drill.
  super.landingTick({},()=>false);
  if(this.stageTick>=LANDED){this.player.speed=0;this.reason='practice-flight-landed';this.setStage('won');this.stageTick=LANDED;}
 }
 report(){return {airDrill:true,landed:this.reason==='practice-flight-landed'};}
}
