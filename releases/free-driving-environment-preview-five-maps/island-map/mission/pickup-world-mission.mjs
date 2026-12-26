import {canConfirmWorldLand} from './handoff-input.mjs';
import {Mission} from './rules.mjs';
import {roads} from '../routes.js';
import {possibleRivalJoin,rivalJoinSpec,startRivalJoin,advanceRivalJoin,rivalJoinRemaining,rivalLanePose} from './rival-road-join.mjs';
import {pickupRepairWheelContact,repairContactStillNear} from './repair-pickup-contact.mjs';
import {pulseGate} from './sea-contact.mjs';
import {OBSTACLES} from './course.mjs';
import {SOLIDS,overlap} from './free-dock-drive.mjs';
import {createWorldPickup} from './world-pickup.mjs';
import {buildRoadGuide,playerFromActor,targetRect,signedSpacing,secureDockPose,streetCargo,streetKits,touchingItem,landedClearance} from './pickup-world-route.mjs';
const DT=1/60;
const pickupPulse=Object.freeze({range:7.9,damage:25,facing:2.25});
const disabledReach=landedClearance+.07;
const local=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const copyActor=a=>({...a,p:a.p.clone()});
const restore=(a,b)=>{for(const k of Object.keys(a))if(!(k in b))delete a[k];Object.assign(a,b);};
const inQuay=q=>q.x>739&&q.x<762&&q.z>417&&q.z<434&&q.y<3.4;

export class WorldPickupMission extends Mission{
 constructor({roadWorld,...cfg}={}) {
  super(cfg);if(!roadWorld)throw TypeError('actual registered drive surface required');
  this.physicalGround=roadWorld;this.roadGuide=buildRoadGuide();
 }
 reset(){
  this.chassis=null;this.worldNav=null;this.worldState=null;this.worldClear=null;
  this.landedOnce=false;this.worldPickup=false;this.worldFalloff=false;
  super.reset();
 }
 contact(p){
  const water=this.physicalGround.support(p,p.y);
  if(water.id)return water;
  if(inQuay({...p,y:water.y})){
   const struck=SOLIDS.find(o=>Math.abs(p.x-o.x)<o.l+o.w+1.6&&Math.abs(p.z-o.z)<o.l+o.w+1.6&&overlap(p,o));
   if(struck)return {id:struck.id,y:p.y};
  }
  if(Math.abs(water.y-3)<.45){
   const struck=streetCargo.find(o=>local(p,o)<3.3&&overlap(p,o));
   if(struck)return {id:struck.id,y:p.y};
  }
  const parked=this.parkedAirframeContact?.(p,2,water,this.chassis?.read()??p);
  if(parked)return {id:parked.id,y:p.y,airframe:parked};
  const rival=playerFromActor(this.enemy);
  if(Math.abs(rival.y-water.y)<.88&&local(p,rival)<3.6&&overlap(p,targetRect(rival)))return {id:'rival-body',y:p.y};
  return water;
 }
 enterLand(){
  super.enterLand();
  if(this.player.kind!==2)return;
  const start=playerFromActor(this.player);
  this.chassis=createWorldPickup({...start,y:start.y-.052},p=>this.contact(p));
  this.worldPickup=true;this.applyPose();
 }
 landScanTargets(){
  const eligible=super.landScanTargets(),p=this.worldPickup?this.chassis?.read():this.worldBike?this.bike?.read():null;
  if(!p||!eligible.length)return eligible;
  // Keep the old road range and bypass guidance, then reject an entire
  // obstacle footprint behind the current freely steered land vehicle. Use this
  // same list during an already running scan; its timer is untouched.
  const fx=Math.sin(p.h),fz=Math.cos(p.h);
  return eligible.filter(s=>{
   const o=streetCargo.find(q=>q.id===s.id);
   if(!o)return false;
   const side=Math.abs(Math.sin(p.h-o.h))*o.w,along=Math.abs(Math.cos(p.h-o.h))*o.l;
   return (o.x-p.x)*fx+(o.z-p.z)*fz+side+along>=0;
  });
 }
 // Readiness for a fresh native short input uses the same existing
 // fictional action gate as the subsequent production physics update.
 pickupActionReady(){
  return this.stage==='land'&&this.worldPickup&&this.player.kind===2&&
   !this.landStops&&this.enemy.hp>0&&this.cooldown===0&&
   !pulseGate(this.player,this.enemy,pickupPulse.range,pickupPulse.facing).blocked;
 }
 releaseWorldInput(){this.chassis?.release();}
 releaseWorldBrake(){if(this.worldPickup&&this.stage==='land')this.chassis?.releaseBrake();}
 pause(){this.releaseWorldInput();super.pause();}
 applyPose(){
  const p=this.player,w=this.chassis.read(),n=this.roadGuide.find(w,p.road);
  // This is the only write to the live player body in the new land phase.
  // The curve is queried afterwards for HUD and foe guidance, never posed on.
  p.p.set(w.x,w.y+.032,w.z);p.heading=w.h;p.speed=w.speed;p.roll=w.roll;p.frontSteer=w.wheel;p.pickupWheelTravel=w.wheelTravel;
  if(n){
   p.road=n.road;p.reverse=n.reverse;p.cursor=p.reverse?n.len-n.s:n.s;
   p.lateral=p.reverse?-n.lateral:n.lateral;this.worldNav=n;
  }else this.worldNav=null;
  this.stalled=w.stalled;this.worldState=w;
  return w;
 }
 // NPC only: the original player chassis, captured health, proximity
 // coefficients, road selection and timer are untouched.
 rivalJoinLeft(a){return a.rivalJoin?rivalJoinRemaining(a.rivalJoin):null;}
 rivalJoinGround(p,y){
  const g=this.physicalGround.support(p,y);
  if(g.id)return g;
  const obstruct=streetCargo.find(o=>local(p,o)<3.6&&overlap(p,o));
  return obstruct?{id:obstruct.id,y}:g;
 }
 roadPose(a){
  // A stopped actor on a real connector cannot be repositioned onto the
  // old incoming road by the legacy pose helper.
  if(a===this.enemy&&a.rivalJoin)return;
  return super.roadPose(a);
 }
 roadTick(a,dist,select=0){
  if(a!==this.enemy||a.kind!==2||!this.physicalGround)return super.roadTick(a,dist,select);
  if(!(dist>0))return a.rivalJoin?false:super.roadTick(a,dist,select);
  const check=(p,y)=>this.rivalJoinGround(p,y);
  let d=dist,j=a.rivalJoin,seconds=DT;
  if(!j){
   const possible=possibleRivalJoin(a.road,a.reverse);
   if(!possible||a.cursor+dist<possible.entry||a.cursor>possible.entry+.08||a.joinRejected===possible.from)return super.roadTick(a,dist,select);
   const choices=this.roadOptions(a),next=choices[select%choices.length],node=this.roadEnd(a);
   const spec=next?rivalJoinSpec(a.road,a.reverse,next,next[1]===node):null;
   if(!spec)return super.roadTick(a,dist,select);
   const prefix=Math.max(0,spec.entry-a.cursor);
   if(prefix>0)super.roadTick(a,prefix,select);
   // Estimate the real existing incoming road curvature for the initial
   // mechanical wheel, instead of an arbitrary instantaneous angle.
   const prev=rivalLanePose(a.road,a.reverse,a.cursor-.035,a.lateral),
    future=rivalLanePose(a.road,a.reverse,a.cursor+.035,a.lateral);
   const arc=Math.atan2(Math.sin(future.h-prev.h),Math.cos(future.h-prev.h));
   a.rivalWheel=Math.atan((1.72+1.76)*.394*arc/Math.max(.001,Math.hypot(future.x-prev.x,future.z-prev.z)));
   j=startRivalJoin(spec,a,check);
   d=Math.max(0,dist-prefix);seconds=DT*d/dist;
   if(!j){
    a.joinRejected=spec.from;
    // Preserve the existing route in any still unqualified geometry.
    return d>0?super.roadTick(a,d,select):false;
   }
   a.rivalJoin=j;
   if(!d)return false;
  }
  const out=advanceRivalJoin(j,a,d,seconds,check);a.rivalJoin=out.join;
  if(out.p){a.p.set(out.p.x,out.p.y,out.p.z);a.heading=out.p.h;}
  a.rivalWheel=out.join.wheel;
  if(out.blocked){a.speed=0;return false;}
  if(out.done){
   // Metadata describes the already real body; do not assign a new pose.
   a.road=out.done.road;a.reverse=out.done.reverse;a.cursor=out.done.cursor;
   a.lateral=out.done.lateral;a.rivalJoin=null;
  }
  return false;
 }
 advanceRival(player){
  if(this.enemyAtDock)return true;
  const b=this.enemy,old=copyActor(b),validation=this.movingAS;
  let reached=false;
  try{this.movingAS=false;reached=this.driveEnemyLand();}finally{this.movingAS=validation;}
  if(Math.abs(player.y-b.p.y)<.88&&local(player,playerFromActor(b))<4&&overlap(player,targetRect(playerFromActor(b)))){
   restore(b,old);b.speed=0;return false;
  }
  return reached;
 }
 landTick(input,edge){
  if(!this.worldPickup){super.landTick(input,edge);return;}
  const p=this.player,b=this.enemy,prior=this.chassis.read(),wasStalled=!!prior.stalled;
  if(edge('jam')&&!this.signal){this.signal=1;this.jam=360;this.emit('jam');}
  const e=this.chassis.step(input,DT,{interact:edge('interact'),health:p.hp}),w=this.applyPose();
  if(e?.type==='hard-hit'){
   this.counts.hard++;p.hp=Math.max(1,p.hp-31);
   this.emit(e.type,{id:e.id,label:OBSTACLES.find(o=>o.id===e.id)?.label||(e.id==='no-wheel-support'?'地形断边':'实体障碍'),hp:p.hp,contact:e.contact});
  }else if(e?.type==='restarted'){
   this.counts.restarted++;this.emit(e.type,{contact:e.contact});
  }
  if(this.fullNotice){
   const previous=streetKits.find(o=>o.id===this.fullNotice);
   if(!previous||this.taken.has(previous.id)||!repairContactStillNear(w,previous))this.fullNotice='';
  }
  if(Math.abs(w.y-3)<.42){
   const item=streetKits.find(o=>!this.taken.has(o.id)&&(touchingItem(prior,w,o)||pickupRepairWheelContact(prior,w,o)));
   if(item&&!this.carried){
    this.carried=item.type;this.taken.add(item.id);this.counts.picked++;this.fullNotice='';
    this.emit('item-pick',{item:item.type,id:item.id});
   }else if(item?.type==='repair'&&this.fullNotice!==item.id){
    // The physical case remains exactly where it was; one notice per real
    // continuous approach, even if both actual tires pass through it.
    this.fullNotice=item.id;this.emit('item-refused',{cause:'occupied'});
   }
  }
  this.dockReady=secureDockPose(w);
  const arrived=!this.landStops&&this.advanceRival(w);
  if(!this.landStops){
   this.shoot(input,p,b,pickupPulse.range,pickupPulse.damage,pickupPulse.facing);
   if(b.hp===0){this.landStops=true;b.speed=0;this.emit('stopped');}
  }
  const target=playerFromActor(b);
  this.worldClear=signedSpacing(w,target,this.roadGuide);
  if(this.landStops){
   if(!this.landedOnce&&Math.abs(w.y-target.y)<.88&&local(w,target)<3.6&&
    this.worldClear.physicalClear&&overlap(w,targetRect(target,disabledReach))){
    this.landedOnce=true;this.reason='land-recovery';p.speed=0;this.setStage('won');
   }
   return;
  }
  if(arrived&&this.jam===0){this.enemyAtDock=true;this.emitOnce('enemy-at-dock');}
  // Match the existing free pickup drill: an active, unopposed throttle
  // is not a parking confirmation, even during a real reversal through zero.
  if(this.enemyAtDock&&this.dockReady&&!wasStalled&&edge('interact')&&canConfirmWorldLand('pickup',input)){
   this.releaseWorldInput();this.setStage('dock');
  }
 }
 initSea(...args){this.releaseWorldInput();super.initSea(...args);}
 snapshot(){
  const a=super.snapshot();
  return {...a,freePickup:this.worldPickup&&['land','dock','paused'].includes(this.stage)?
   {chassis:this.worldState,guide:this.worldNav,spacing:this.worldClear,parked:this.dockReady,contact:this.chassis?.readImpact()??null}:null};
 }
}
