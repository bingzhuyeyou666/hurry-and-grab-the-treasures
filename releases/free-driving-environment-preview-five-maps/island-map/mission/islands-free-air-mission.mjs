import {CatmullRomCurve3,Vector3} from 'three';
import {WorldBikeMission} from './world-bike-route.mjs';
import {ISLANDS,nearestIsland} from './rules.mjs';
import {approach,nodes} from '../routes.js';
import {createWorldAirControl,gameAirSpace} from './islands-free-air-controls.mjs';
import {createAirBoost,AIR_BOOST_PROFILE} from './arcade-air-boost.mjs';
import {createHeldFlightEnergy} from './keyboard-led-flight.mjs';
import {createCircuitCarrier} from './islands-air-circuit.mjs';
import {whiteTowerAssistedRivalParking} from './white-tower-assisted-rival-parking.mjs';
import {whiteTowerAssistedPlayerParking} from './white-tower-assisted-player-parking.mjs';
const DT=1/60, clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const range=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const at=s=>approach.getPointAt(s/approach.getLength());
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const pack=(p,s)=>{p.p.set(s.x,s.y,s.z);p.heading=s.h;p.speed=s.speed;p.roll=s.bank||0;p.pitch=s.pitch||0;};
export function islandAirGate(p,id){
 const [x,z]=nodes[id],dz=z-p.z,alt=p.y,h=p.h;
 const dx=x-p.x,space=Math.hypot(dx,dz),near=Math.abs(dx)<=6.50&&Math.abs(dz)>=21.5&&Math.abs(dz)<=49.5;
 const track=near&&Math.sign(dz)*Math.cos(h)>=.89;
 const course=Math.atan2(dx,dz);
 return {x,z,dx,dz,space,course,near,track,alt,speed:p.speed,
  ready:track&&alt>=12&&alt<=26&&p.speed<=6.65};
}
function initial(offset,speed){const a=at(offset);return {x:a.x,y:a.y,z:a.z,h:heading(a,at(offset+.25)),speed};}
export class IslandsFreeAirMission extends WorldBikeMission{
 constructor(c={}){
  super(c);
  let floor=-3;
  const sample=(x,z)=>{floor=this.terrain(x,z);const t=c.visualAirGround?.(x,z);return Number.isFinite(t)&&Number.isFinite(floor)?Math.max(t,floor):Number.isFinite(t)?t:floor;};
  this.freeAirSpace=gameAirSpace(sample);
  if(c.airTerrainShell)this.setAirTerrainShell(c.airTerrainShell);
 }
 setAirTerrainShell(shell){
  if(!shell?.first||!shell?.query)throw Error('original physical game shell not ready');
  this.freeAirSpace.shell=shell;
 }
 reset(){
  super.reset();this.airBoost?.release();this.airBoost=null;this.flight=null;this.airCarrier=null;this.flightSnapshot=null;this.flightReturn=null;this.whiteTowerRivalPark=false;this.whiteTowerPlayerPark=false;this.parkedAirframes=null;this.parkedAirframesPhysical=null;
 }
 go(mode=this.preferredAirMode){
  if(this.stage!=='ready')return;
  this.preferredAirMode=mode==='keyboard'?'keyboard':'legacy';
  this.airBoost=this.preferredAirMode==='keyboard'?createHeldFlightEnergy(AIR_BOOST_PROFILE.islands):createAirBoost(AIR_BOOST_PROFILE.islands);
  this.flight=createWorldAirControl(initial(0,0),this.freeAirSpace,this.airBoost);
  this.airCarrier=createCircuitCarrier(initial(23,10),this.freeAirSpace);
  this.setStage('air');
  const p=this.flight.read(),q=this.airCarrier.read();
  pack(this.player,p);pack(this.enemy,q);
  this.flightSnapshot={pilot:p,carrier:q,reset:true};
 }
 setStage(stage){if(stage!=='air')this.airBoost?.release();super.setStage(stage);}
 queueAirBoost(brake=false){
  return this.stage==='air'&&!!this.flightReturn&&
   this.airBoost?.queue?.({allowed:this.flight.read().y>16,brake})===true;
 }
 clearAirBoostRequest(){this.airBoost?.clearPending();}
 readAirBoost(){
  if(this.stage!=='air'||!this.flightReturn)return null;
  return this.airBoost?.read(this.flight.read().y>16);
 }
 airTick(input){
  // This map is unique: the unfinished aerial pursuit never changes its player
  // speed cap or carrier gap. Once the existing return-to-runway leg starts,
  // the pilot can use the same independent boost to transit back manually.
  const returning=!!this.flightReturn;
  const p=this.flight.step(this.preferredAirMode==='keyboard'?{...input,airControlMode:'keyboard',allowAirBoost:returning}:returning?{...input,allowAirBoost:true}:input,DT);
  const q=this.airCarrier.step(p,DT);
  pack(this.player,p);pack(this.enemy,q);
  if(!this.flightReturn){
   const old=this.circle;this.circle=Math.min(3,q.circle);
   if(old!==this.circle)this.emit('lap',{circle:this.circle});
   // Keep the original game interaction and its parameters unchanged.
   super.shoot(input,this.player,this.enemy,46,25,2.28);
   if(this.enemy.hp===0){
    // Retain the original fictional encounter's immediate, continuous
    // scripted handoff. Do not leave a zero-durability rival orbiting.
    this.player.pitch=this.enemy.pitch=0;
    super.startLanding('disabled');
    return;
   }
   if(this.circle===3){
    const originalLoopApproach={x:470,z:462};
    this.flightReturn={island:nearestIsland(originalLoopApproach),mode:'third-loop'};
    this.emit('air-return',{island:this.flightReturn.island});
   }
  }
  const gate=this.flightReturn?islandAirGate(p,this.flightReturn.island):null;
  this.flightSnapshot={pilot:p,carrier:q,range:range(p,q),gate,ret:this.flightReturn?.island??null};
  if(input.interact&&!this.previous.interact)this.requestAirLanding();
 }
 requestAirLanding(){
  if(this.stage!=='air'||!this.flightReturn||!islandAirGate(this.flight.read(),this.flightReturn.island).ready)return false;
  this.enterFlightRecovery();return true;
 }
 enterFlightRecovery(){
  const f=this.flightReturn,id=f.island,[px,pz]=nodes[id];
  this.mode=f.mode;this.island=id;this.landingGap=clamp(flat(this.player.p,this.enemy.p),3.4,11);
  this.landApproach=[this.player,this.enemy].map((a,i)=>{
   const x=px+(i?.9:-.9),z=pz,sign=a.p.z<z?1:-1;
   const look= i?8: Math.min(6,Math.abs(z-a.p.z)*.28);
   const first=new Vector3(a.p.x+Math.sin(a.heading)*look,a.p.y,a.p.z+Math.cos(a.heading)*look);
   const middle=i?a.p.clone().lerp(new Vector3(x,14,z-sign*20),.56):new Vector3(x,10.4,z-sign*12.5);
   middle.y=Math.max(middle.y,(this.terrain(middle.x,middle.z)||2.7)+(i?12:5.5));
   return new CatmullRomCurve3([a.p.clone(),first,middle,new Vector3(x,2.85,z)]);
  });
  this.whiteTowerRivalPark=id==='A'&&this.mode==='third-loop'&&!this.airDrill;
  if(this.whiteTowerRivalPark)this.landApproach[1]=whiteTowerAssistedRivalParking(this.enemy.p,this.enemy.heading);
  this.whiteTowerPlayerPark=this.whiteTowerRivalPark;
  if(this.whiteTowerPlayerPark)this.landApproach[0]=whiteTowerAssistedPlayerParking(this.player.p,this.player.heading,pz);
  this.player.pitch=this.enemy.pitch=0;this.setStage('landing');
 }
 landingTick(input,edge){
  const before=this.whiteTowerRivalPark?this.enemy.p.clone():null;
  const beforePlayer=this.whiteTowerPlayerPark?this.player.p.clone():null;
  super.landingTick(input,edge);
  if(before&&this.stage==='landing')this.enemy.speed=this.stageTick>=660?0:before.distanceTo(this.enemy.p)/DT;
  if(beforePlayer&&this.stage==='landing')this.player.speed=this.stageTick>=660?0:beforePlayer.distanceTo(this.player.p)/DT;
 }
 setParkedAirframesFactory(factory){this.parkedAirframesFactory=factory;}
 parkedAirframeContact(p,kind,ground,control){
  return this.parkedAirframesPhysical?.at(p,kind,ground,control)??null;
 }
 enterLand(){
  // The actual same two aircraft end their original assisted scene at
  // their real parked pose. Retain them only where that scene and the
  // original mesh-backed collision are both present.
  this.parkedAirframes=null;this.parkedAirframesPhysical=null;
  if(this.whiteTowerPlayerPark&&this.stage==='landing'&&this.stageTick>=660&&this.parkedAirframesFactory){
   const poses=[this.player,this.enemy].map((a,index)=>({index,kind:0,p:a.p.clone(),heading:a.heading,pitch:a.pitch??0,roll:a.roll??0,speed:0,canopyOpen:index===0}));
   const physical=this.parkedAirframesFactory(poses);
   if(physical){this.parkedAirframes=poses;this.parkedAirframesPhysical=physical;}
  }
  super.enterLand();
 }
 snapshot(){
  return {...super.snapshot(),freeAir:this.stage==='air'||(this.stage==='paused'&&this.resumeAs==='air')?this.flightSnapshot:null};
 }
}
export {ISLANDS};
