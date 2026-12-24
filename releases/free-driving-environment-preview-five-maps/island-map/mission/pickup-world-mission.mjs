import {Mission} from './rules.mjs';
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
  const eligible=super.landScanTargets(),p=this.worldPickup?this.chassis?.read():null;
  if(!p||!eligible.length)return eligible;
  // Keep the old road range and bypass guidance, then reject an entire
  // obstacle footprint behind the actual freely steered pickup. Use this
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
  p.p.set(w.x,w.y+.032,w.z);p.heading=w.h;p.speed=w.speed;p.roll=w.roll;p.frontSteer=w.wheel;
  if(n){
   p.road=n.road;p.reverse=n.reverse;p.cursor=p.reverse?n.len-n.s:n.s;
   p.lateral=p.reverse?-n.lateral:n.lateral;this.worldNav=n;
  }else this.worldNav=null;
  this.stalled=w.stalled;this.worldState=w;
  return w;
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
  if(Math.abs(w.y-3)<.42&&!this.carried){
   const item=streetKits.find(o=>!this.taken.has(o.id)&&touchingItem(prior,w,o));
   if(item){
    this.carried=item.type;this.taken.add(item.id);this.counts.picked++;
    this.emit('item-pick',{item:item.type,id:item.id});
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
  if(this.enemyAtDock&&this.dockReady&&!wasStalled&&edge('interact')){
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
