import {canConfirmWorldLand} from './handoff-input.mjs';
import {WorldPickupMission} from './pickup-world-mission.mjs';
import {DockPractice,placeTransferPracticeApproach} from './dock-practice.mjs';
import {createWorldPickup} from './world-pickup.mjs';
import {START} from './free-dock-drive.mjs';
import {secureDockPose} from './pickup-world-route.mjs';
export class WorldPickupDrill extends WorldPickupMission {
 constructor(terrain,roadWorld,{transfer=false}={}){
  super({terrain,roadWorld});this.free=true;this.worldDrill=true;
  this.transferDrill=transfer===true;this.rainyQuay=false;
  this.landPick=this.player.kind=2;
  if(this.transferDrill)placeTransferPracticeApproach(this);
  else this.startRoad(this.player,'PD','P');
  const p=this.player;
  this.driveStart=this.transferDrill?{x:p.p.x,y:p.p.y,z:p.p.z,h:p.heading}:{...START,y:3};
  // Independent user-selected session, same pickup solver/collider as formal
  // play. The dock/boat inputs and ordinary animation are retained.
  this.enemy.kind=2;this.startRoad(this.enemy,'PD','P');
  this.enemy.p.set(900,3,540);this.enemy.hp=100;this.enemyAtDock=true;
  this.chassis=createWorldPickup(this.driveStart,pose=>this.contact(pose),{
   rainingOnQuay:()=>!this.transferDrill&&this.rainyQuay===true&&this.stage==='land'
  });
  this.carControl=this.chassis;this.worldPickup=true;this.applyPose();this.stage='land';
 }
 setRainyQuay(enable){this.rainyQuay=enable===true&&!this.transferDrill;}
 shoot(){return false;}
 driveEnemyLand(){return false;}
 step(dt,input){return DockPractice.prototype.step.call(this,dt,input);}
 landTick(input,edge){
  const paper=this.chassis.read(),wasStalled=!!paper.stalled,p=this.player;
  const interact=edge('interact'),event=this.chassis.step(input,1/60,{interact,health:p.hp});
  const t=this.applyPose();this.dockReady=secureDockPose(t);
  if(event?.type==='hard-hit'){p.hp=Math.max(1,p.hp-31);this.counts.hard++;this.emit(event.type,{id:event.id,label:'码头实体障碍',hp:p.hp,contact:event.contact});}
  if(event?.type==='restarted'){this.counts.restarted++;this.emit(event.type,{contact:event.contact});}
  // Match the actual stopped pickup: an actively held service brake
  // takes priority over throttle. Unopposed gas still cannot start the drill handoff.
  if(!wasStalled&&this.dockReady&&interact&&canConfirmWorldLand('pickup',input)){this.releaseWorldInput();this.setStage('dock');}
 }
 initSea(...args){this.releaseWorldInput();return DockPractice.prototype.initSea.call(this,...args);}
 seaTick(input){return DockPractice.prototype.seaTick.call(this,input);}
 report(){
  return {...DockPractice.prototype.report.call(this),worldDrill:true,freeDrive:
   this.stage==='land'||this.stage==='paused'&&this.resumeAs==='land'?{...this.chassis.read(),parked:this.dockReady}:null};
 }
}
export function drillRead(state,origin=START){
 return {bearing:((Math.round(180-state.h*180/Math.PI)%360)+360)%360,
  fromStart:Math.hypot(state.x-origin.x,state.z-origin.z)/.394};
}
