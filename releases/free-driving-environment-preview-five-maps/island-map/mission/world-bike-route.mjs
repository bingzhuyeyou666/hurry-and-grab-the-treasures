import {canConfirmWorldLand} from './handoff-input.mjs';
import {WorldPickupMission} from './pickup-world-mission.mjs';
import {SOLIDS,PARK,START} from './free-dock-drive.mjs';
import {DockPractice} from './dock-practice.mjs';
import {streetCargo,streetKits,targetRect,playerFromActor,signedSpacing,touchingItem,landedClearance} from './pickup-world-route.mjs';
import {createWorldMoto,MOTO_SHAPE,MOTO_SPEED_KMH} from './world-bike.mjs';
const DT=1/60, near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function motoCorners(p){
 const c=Math.cos(p.h),s=Math.sin(p.h),w=MOTO_SHAPE.w,l=MOTO_SHAPE.l;
 return [-1,1].flatMap(q=>[-1,1].map(j=>[p.x+q*w*c+j*l*s,p.z-q*w*s+j*l*c]));
}
export function motoOverlap(p,b,extra=0){
 const c=Math.cos(p.h),s=Math.sin(p.h),x=Math.cos(b.h),z=Math.sin(b.h),d=b.x-p.x,e=b.z-p.z;
 const [l,w]=[MOTO_SHAPE.l,MOTO_SHAPE.w];
 return [[c,-s],[s,c],[x,-z],[z,x]].every(([u,v])=>Math.abs(d*u+e*v)<
  w*Math.abs(c*u-s*v)+l*Math.abs(s*u+c*v)+(b.w+extra)*Math.abs(x*u-z*v)+(b.l+extra)*Math.abs(z*u+x*v));
}
const groundShape=Object.freeze({...MOTO_SHAPE,corners:motoCorners,overlap:motoOverlap});
export function bikePark(p){return Math.abs(p.speed)<.034&&Math.abs(p.y-2.98)<.23&&motoCorners(p).every(([x,z])=>Math.abs(x-PARK.x)<PARK.w*.5&&Math.abs(z-PARK.z)<PARK.l*.5);}
export class WorldBikeMission extends WorldPickupMission {
 reset(){super.reset();this.bike=null;this.worldBike=false;this.bikePose=null;this.bikeSpacing=null;}
 setMotoRepairContact(contact){this.motoRepairContact=contact;}
 setMotoValleyCargoContact(contact){this.motoValleyCargoContact=contact;}
 enterLand(){
  super.enterLand();if(this.player.kind!==1)return;
  this.mountMoto({...playerFromActor(this.player),y:this.player.p.y-.052});
 }
 mountMoto(start){this.bike=createWorldMoto(start,p=>this.bikeContact(p));this.worldBike=true;this.applyMoto();}
 contactOnGround(p){return this.physicalGround.support(p,p.y,groundShape);}
 bikeContact(p){
  const g=this.contactOnGround(p);if(g.id)return g;
  const obst=p.x>739&&p.x<762&&p.z>417&&p.z<434&&g.y<3.4?SOLIDS:Math.abs(g.y-3)<.45?streetCargo:[];
  for(const o of obst)if(near(o,p)<3.65){
   // Only the original formal valley crate's proven early-contact case
   // uses the actual fitted motorcycle parts. Everything else retains
   // the existing conservative collision shape and all parking rules.
   const fitted=o.id==='valley-crates'&&this.motoValleyCargoContact
    ?this.motoValleyCargoContact(p,g,o,this.bike?.read().wheel??0):null;
   if(fitted??motoOverlap(p,o))return {id:o.id,y:p.y};
  }
  let parked=null;
  if(this.parkedAirframeContact){
   const actual=this.bike?.read();
   if(actual&&this.bike.readWheelTravel)actual.wheelTravel=this.bike.readWheelTravel();
   parked=this.parkedAirframeContact(p,1,g,actual??p);
  }
  if(parked)return {id:parked.id,y:p.y,airframe:parked};
  const b=playerFromActor(this.enemy);
  if(Math.abs(b.y-g.y)<.88&&near(b,p)<3.6&&motoOverlap(p,targetRect(b)))return {id:'rival-body',y:p.y};
  return g;
 }
 releaseWorldInput(){super.releaseWorldInput();this.bike?.release();}
 releaseMotoParkingChord(){this.bike?.releaseParkingChord();}
 applyMoto(){
  const a=this.player,p=this.bike.read(),n=this.roadGuide.find(p,a.road);
  a.p.set(p.x,p.y+.013,p.z);a.heading=p.h;a.speed=p.speed;a.roll=p.roll;a.frontSteer=p.wheel;
  a.bikeVisual={y:p.visualY,pitch:p.pitch,travel:p.signedTravel,wheelTravel:this.bike.readWheelTravel(),walking:p.walking};
  if(n){a.road=n.road;a.reverse=n.reverse;a.cursor=n.reverse?n.len-n.s:n.s;a.lateral=n.reverse?-n.lateral:n.lateral;}
  this.worldNav=n;this.stalled=p.stalled;this.bikePose=p;return p;
 }
 actualBikerival(p){
  if(this.enemyAtDock)return true;
  const e=this.enemy,old={...e,p:e.p.clone()},test=this.movingAS;
  let out=false;try{this.movingAS=false;out=this.driveEnemyLand();}finally{this.movingAS=test;}
  if(Math.abs(p.y-e.p.y)<.88&&near(p,playerFromActor(e))<3.6&&motoOverlap(p,targetRect(playerFromActor(e)))){
   for(const k of Object.keys(e))if(!(k in old))delete e[k];Object.assign(e,old);e.speed=0;return false;
  }
  return out;
 }
 moveBike(input,edge){const a=this.player,stopped=!!this.stalled;
  const event=this.bike.step(input,DT,{interact:edge('interact'),health:a.hp}),p=this.applyMoto();
  if(event?.type==='hard-hit'){
   this.counts.hard++;a.hp=Math.max(1,a.hp-31);this.emit(event.type,{id:event.id,label:'实体障碍',hp:a.hp});
  }else if(event?.type==='restarted'){this.counts.restarted++;this.emit(event.type);}
  this.dockReady=bikePark(p);return {p,stopped};
 }
 landTick(input,edge){
  if(!this.worldBike){super.landTick(input,edge);return;}
  const a=this.player,b=this.enemy,prior=this.bike.read();
  prior.wheelTravel=a.bikeVisual?.wheelTravel??this.bike.readWheelTravel?.();
  if(edge('jam')&&!this.signal){this.signal=1;this.jam=360;this.emit('jam');}
  const {p,stopped}=this.moveBike(input,edge);
  // One notice per actual repair-case approach. No additional item
  // type, slot, obstacle or recovery rule receives the wider query.
  const contact=this.motoRepairContact;
  if(this.fullNotice){
   const previous=streetKits.find(o=>o.id===this.fullNotice);
   if(!this.carried||!previous||this.taken.has(previous.id)||!contact?.near(p,previous))this.fullNotice='';
  }
  if(Math.abs(p.y-3)<.42){
   const o=streetKits.find(o=>!this.taken.has(o.id)&&(!this.carried||o.type==='repair'&&contact)&&
    !(this.carried&&this.fullNotice===o.id)&&
    (touchingItem(prior,p,o)||o.type==='repair'&&contact?.sweep(prior,{...p,wheelTravel:a.bikeVisual?.wheelTravel},o,this.tickNo)));
   if(o&&!this.carried){this.carried=o.type;this.taken.add(o.id);this.counts.picked++;this.fullNotice='';this.emit('item-pick',{item:o.type,id:o.id});}
   else if(o?.type==='repair'){this.fullNotice=o.id;this.emit('item-refused',{cause:'occupied'});}
  }
  const arrived=!this.landStops&&this.actualBikerival(p);
  if(!this.landStops){this.shoot(input,a,b,7.9,25,2.25);if(b.hp===0){this.landStops=true;b.speed=0;this.emit('stopped');}}
  const target=playerFromActor(b),space={...signedSpacing(p,target,this.roadGuide),physicalClear:!motoOverlap(p,targetRect(target,0))};
  this.bikeSpacing=space;
  if(this.landStops){
   if(!this.landedOnce&&Math.abs(p.y-target.y)<.88&&near(p,target)<3.6&&space.physicalClear&&motoOverlap(p,targetRect(target,landedClearance+.07))){
    this.landedOnce=true;this.reason='land-recovery';a.speed=0;this.setStage('won');
   }
   return;
  }
  if(arrived&&this.jam===0){this.enemyAtDock=true;this.emitOnce('enemy-at-dock');}
  // The same motorcycle training rule applies in a formal run: never
  // hand off during an intentional throttle reversal through parking speed.
  if(this.dockReady&&this.enemyAtDock&&!stopped&&canConfirmWorldLand('bike',input)&&edge('interact')){this.releaseWorldInput();this.setStage('dock');}
 }
 snapshot(){return {...super.snapshot(),freeBike:this.worldBike&&['land','dock','paused'].includes(this.stage)?
  {chassis:this.bikePose,guide:this.worldNav,spacing:this.bikeSpacing,parked:this.dockReady}:null,
  ...(this.worldBike&&this.motoRepairContact?{bikeRepairGeometry:true}:null)};}
}
export class WorldBikeDrill extends WorldBikeMission {
 constructor(terrain,world){
  super({terrain,roadWorld:world});this.bikeDrill=true;
  this.landPick=this.player.kind=1;this.startRoad(this.player,'PD','P');
  this.enemy.kind=2;this.startRoad(this.enemy,'PD','P');this.enemy.p.set(900,3,540);this.enemyAtDock=true;
  this.mountMoto({...START,y:3});this.stage='land';
 }
 shoot(){return false;}
 step(dt,input){const {gas,brake,left,right,interact,reverse}=input??{};super.step(dt,{gas,brake,left,right,interact,reverse});}
 landTick(input,edge){const {stopped}=this.moveBike(input,edge);
  if(this.dockReady&&!stopped&&canConfirmWorldLand('bike',input)&&edge('interact')){this.releaseWorldInput();this.setStage('dock');}}
 initSea(...args){this.releaseWorldInput();DockPractice.prototype.initSea.call(this,...args);}
 seaTick(input){DockPractice.prototype.seaTick.call(this,input);}
 report(){return {...DockPractice.prototype.report.call(this),bikeDrive:this.bikePose};}
}
