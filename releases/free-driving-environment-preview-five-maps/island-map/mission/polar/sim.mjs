import {installTidalExactHullPair as installVisibleSkiPair} from '../tidal/tidal-ski-contact-pair.mjs'
import {scenarioWaterRecovery} from '../maps/scenario-water-recovery.mjs'
import {createAirBoost,AIR_BOOST_PROFILE} from '../arcade-air-boost.mjs'
import {createHeldFlightEnergy} from '../keyboard-led-flight.mjs'
import {canBoostPolarCraft} from './polar-world-flight.mjs'
import {addPolarWaterFixed,startPolarWater,clearPolarWater,movePolarSki,polarWaterAt,polarSkiTouchesShelf} from './polar-world-ski.mjs'
import {releaseBrakeIntent} from '../maps/free-pickup-brake-intent.mjs';
import {polarTruckBed,startPolarTruck,clearPolarTruck,movePolarTruck} from './polar-free-pickup.mjs'
import {startPolarPlane,advancePolarPlane,polarFlightAdvice,polarStation} from './polar-world-flight.mjs'
import {beginPursuit,fleetPose,advancePursuit,catchWindow,pursuedExit,pursuitHint} from '../maps/sea-pursuit.mjs'
import R from '@dimforge/rapier3d-compat'
import {Euler,Quaternion} from 'three'
import {V,DT,LIMIT,SWITCH_A,SWITCH_B,clamp,ease,point,margin,deck,solids,course,rings,target,advisory,current,landCommit,seaCommit,width,lantern,anchor,decoy,signals} from './routes.mjs'
const ang=(y,p=0)=>{const q=new Quaternion().setFromEuler(new Euler(p,y,0,'YXZ'));return {x:q.x,y:q.y,z:q.z,w:q.w}}
const rad=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const recovery=scenarioWaterRecovery({seat:'polarSki',realTargetAuthorized:r=>r.confirmed&&!r.decoySeen,waterFits:(x,z,h)=>!polarSkiTouchesShelf(x,z,h),waterAt:polarWaterAt,substeps:2,
 // The Polar drawn stock water-ski uses the same .64 source and both
 // body-to-drawing waterline offsets are its own existing r.lift = .315.
 // Only the eligible real opponent sees the massless fitting pair.
 installColliderPair(r,c){
  if(!r.polarRecoveryShell)return null;
  const pair=installVisibleSkiPair(r,c,r.polarRecoveryShell().vertices);
  if(!pair)throw Error('极夜实碰需要原极夜艇壳');
  return pair
 }
});
let init;
export function initPhysics(){return init??=(R.init().then(()=>R.version()))}
export class Race{
 constructor(options={}){
  this.freeFlight=options.freeFlight===true;this.freeLand=options.freeLand===true;this.freeWater=options.freeWater===true;
  const w=this.world=new R.World({x:0,y:-9.81,z:0});
  w.timestep=DT*.5;w.maxCcdSubsteps=4;w.numSolverIterations=10;w.integrationParameters.normalizedAllowedLinearError=.0002;
  const surf=deck();
  this.floor=w.createCollider(R.ColliderDesc.trimesh(surf.position,surf.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0).setContactSkin(.020));
  this.refs=new Map;
  this.truckGround=this.freeLand?polarTruckBed(this):[];
  for(const o of solids){
   const {center:c,half:h}=o;
   const col=w.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(c.x,c.y,c.z).setRotation(ang(o.yaw,o.pitch)).setFriction(.24));
   this.refs.set(col.handle,o)
  }
  this.polarPosts=this.freeWater?addPolarWaterFixed(this):[];
  this.reset()
 }
 setKeyboardAir(){
  if(this.stage!=='air'||this.t!==0||!this.polarPlane)return false;
  if(!this.keyboardAir){this.airBoost=createHeldFlightEnergy(AIR_BOOST_PROFILE.polar);this.keyboardAir=true;}
  return true;
 }
 queueAirBoost(brake=false){return this.stage==='air'&&this.airBoost?.queue?.({allowed:canBoostPolarCraft(this.polarPlane),brake})===true;}
 clearAirBoostRequest(){this.airBoost?.clearPending();}
 boostRead(){return this.stage==='air'&&this.polarPlane&&!this.polarPlane.onDeck?this.airBoost?.read(canBoostPolarCraft(this.polarPlane)):null;}
 setPhysicalFinish(on){return recovery.set(this,on)}
 setPolarRecoveryShell(asset){
  if(this.stage!=='air'||this.ticks!==0||!this.physicalFinish||typeof asset!=='function')return false;
  this.polarRecoveryShell=asset;return true
 }
 collisionRecoveryRead(){return recovery.read(this)}
 free(){if(this.world){recovery.clear(this);this.unload();this.world.free();this.world=null}}
 rival(){return fleetPose(this.pursuit,target(this.t,this.token))}
 illusion(){return fleetPose(this.pursuit,decoy(this.t,this.token),true)}
 reset(){
  this.airBoost?.release();this.keyboardAir=false;this.airBoost=this.freeFlight?createAirBoost(AIR_BOOST_PROFILE.polar):null;
  recovery.clear(this);this.physicalFinish=false;this.polarRecoveryShell=null;
  this.pursuit=null;this.recoveryPath=null;clearPolarTruck(this);clearPolarWater(this);this.actualDock=null;this.parkedTruckView=null;
  this.unload();this.stage='air';this.branch='air';this.t=this.ticks=this.s=this.d=0;this.v=21;this.offset=this.height=this.steer=this.vertical=0;this.timeInStage=0;
  this.reason=null;this.hit=null;this.strikes=0;this.passes=0;this.marks=[];this.events=[];this.preferLand='scenic';this.preferSea='quiet';
  this.land=this.sea=null;this.tagged=false;this.wind={along:0,across:0,phase:0};this.skid=0;this.bonus=0;this.anchorPassed=false;this.anchorLit=false;this.decoys=0;this.decoySeen=false;this.confirmed=false;this.decodeProgress=0;this.token=0;this.racing=0;this.maxPenetration=0;this.supportError=0;this.pairPeak={};this.location=point('air',0);this.s=-this.location.z;
  this.visualPitch=this.location.pitch;
  this.polarPlane=this.freeFlight?startPolarPlane():null;this.actualPark=null;this.flightFailure=null;this.airInteract=false;
 }
 event(id,args={}){this.events.push({id,t:+this.t.toFixed(3),d:+this.d.toFixed(2),s:+this.s.toFixed(2),...args})}
 choose(which){
  if(this.stage==='air'||this.stage==='apron'||(this.stage==='land'&&!this.land))this.preferLand=which===1?'switchback':'scenic';
  if(this.stage==='dock'||(this.stage==='sea'&&!this.sea))this.preferSea=which===1?'quiet':'rapid'
 }
 releaseControl(a){
  if(a===undefined){
   this.airBoost?.clearPending();
   if(this.polarSki)this.polarSki.pierBack=null;
  }
  if(a==='brake'&&this.polarSki?.pierBack){
   const mode=this.polarSki.pierBack.mode;
   if(mode==='release')this.polarSki.pierBack={...this.polarSki.pierBack,mode:'ready'};
   else if(mode==='backing'||mode==='clear'||mode==='blocked')this.polarSki.pierBack=null;
  }
  if(a===undefined||a==='interact'){this.airInteract=false;this.landInteract=false;}
  if(this.polarTruck&&(a===undefined||a==='brake')){this.polarTruck.hold=0;releaseBrakeIntent(this.polarTruck.brakeIntent);}
 }
 get done(){return ['won','lost'].includes(this.stage)}
 unload(){
  // Settlement destroys the player body, but leaves the settled rival
  // available for the result view. Restore original groups before removal.
  recovery.releasePair(this);
  if(this.world&&this.body)this.world.removeRigidBody(this.body);
  this.body=this.collider=null
 }
 deploy(water){
  this.unload();
  const [x,y,z]=water?[.462,.49,1.135]:[.539,.49,1.175];
  this.lift=water?.315:y;
  const u=this.location;
  const desc=!water&&this.freeLand?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic();
  this.body=this.world.createRigidBody(desc.setTranslation(u.x,this.lift+u.y+.008,u.z)
   .lockRotations().enabledTranslations(true,!water,true).setGravityScale(water?0:1).setCanSleep(false).setCcdEnabled(true).setSoftCcdPrediction(.12));
  this.shape=new R.Cuboid(x,y,z);
  this.collider=this.world.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(0).setRestitution(0),this.body);
  this.world.step()
 }
 enter(stage){
  // The visible stopped pickup belongs to the final real fixed-step pose,
  // not to whichever land render happened before accepting the handoff.
  if(stage==='dock'){
   const p=this.polarTruck;this.parkedTruckView=Object.freeze({spin:p?.spin??-this.d/.211,steer:p?.steer??0});
  }
  if(stage!=='air')this.airBoost?.release();
  this.stage=stage;this.timeInStage=0;this.event(stage);this.unload();
  if(this.done||stage==='dock')clearPolarTruck(this);
  if(this.done)clearPolarWater(this);
  if(this.done){this.v=0;return}
  this.v=this.offset=this.steer=this.height=this.vertical=0;this.hit=null;
  if(stage==='land'||stage==='sea'){
   const sea=stage==='sea';this.d=0;this.branch=sea?this.preferSea:this.preferLand;
   this.location=point(this.branch,0);this.s=-this.location.z;this.deploy(sea);if(sea){this.pursuit=beginPursuit('polar',target(this.t,this.token),decoy(this.t,this.token));if(this.freeWater)startPolarWater(this);}else if(this.freeLand)startPolarTruck(this)
  }
 }
 get caution(){
  if((this.polarTruck?this.activeRoad:this.branch)!=='switchback')return 15.5;
  return advisory(this.branch,this.d)
 }
 step(input={}){
  if(this.stage==='air'&&this.t===0&&input.airControlMode==='keyboard')this.setKeyboardAir();
  if(this.done)return;
  if(this.physicalRecovery?.contact){
   if(recovery.coast(this)){const f=this.rival();this.recoveryPath=this.physicalRecovery.contact.method;this.tagged=true;this.reason='recovered';this.event('verified',{sign:f.mark,bars:f.code});this.enter('won');}
   return
  }
  const gas=+!!input.gas,brake=+!!input.brake,direction=clamp((+!!input.right)-(+!!input.left),-1,1),vert=clamp((+!!input.climb)-(+!!input.descend),-1,1);
  const before=this.d;
  this.ticks++;this.timeInStage+=DT;
  if(!['apron','dock'].includes(this.stage))this.t=++this.racing*DT;
  if(this.t>=LIMIT+this.bonus){this.reason='timeout';this.enter('lost');return}
  if(this.stage==='apron'){
   if(this.timeInStage>=SWITCH_A){
    this.enter('land');
    // The aircraft brake can still hold the pickup stopped, but it isn't
    // a new request to reverse. The driver's actual release re-arms reverse.
    if(brake&&this.polarTruck){
     this.polarTruck.brakeIntent.held=true;
     this.polarTruck.brakeIntent.stopOnly=true;
    }
   }
   return
  }
  if(this.stage==='dock'){if(this.timeInStage>=SWITCH_B)this.enter('sea');return}
  if(this.stage==='air'&&this.polarPlane){
   const f=this.polarPlane,fresh=!!input.interact&&!this.airInteract;this.airInteract=!!input.interact;
   const state=advancePolarPlane(f,{...input,interact:fresh},(j,h,recovered)=>{
    this.marks[j]=h==='real';this.passes+=Number(h==='real');this.decoys+=Number(h==='fake');
    this.event(h==='real'?'signal':h==='fake'?'false-signal':'miss',{passes:this.passes,mark:rings[j].name,...(recovered?{recovered:true}:{})});
    if(!recovered&&f.marks.every(a=>a!==null))this.event('identified',{passes:this.passes});
   },this.airBoost,this.polarTerrainShell);
   if(f.onDeck)this.airBoost?.release();
   this.location={x:f.x,y:f.y,z:f.z,yaw:f.yaw,pitch:f.pitch,t:{x:-Math.sin(f.yaw),y:0,z:-Math.cos(f.yaw)}};
   this.s=-f.z;this.d=polarStation(f.z);this.v=f.v;this.steer=f.turn;this.vertical=f.dy;this.visualPitch=f.pitch;
   if(state==='parked'){
    this.actualPark={...this.location};this.token=(this.tokenSeed??0)%2;this.confirmed=this.passes>=2;this.enter('apron');
   }else if(state){this.flightFailure=state;this.reason='air';this.enter('lost');}
   return;
  }
  if(this.stage==='air'){
   this.v=clamp(this.v+(gas?9:-.48)*DT-(brake?14:0)*DT,15,35);
   this.steer+=(direction*10-this.steer)*DT*7;
   this.vertical+=(vert*5.5-this.vertical)*DT*5;const end=course.air[1];
   this.d=Math.min(end,this.d+this.v*DT);
   const lim=margin('air',this.d),h=6.8*(1-ease((this.d-end+128)/78));
   this.offset=clamp(this.offset+this.steer*DT,-lim,lim);this.height=clamp(this.height+this.vertical*DT,-h,h);
   this.location=point('air',this.d,this.offset,this.height);this.s=-this.location.z;
   for(const ring of rings)if(before<ring.s&&this.d>=ring.s){
    const ok=Math.hypot((this.offset-ring.lane)/2.71,(this.height-ring.h)/2.23)<=1;
    if(ok)this.passes++;
    const falseGate=Math.hypot((this.offset-ring.decoy)/2.7,(this.height-ring.h)/2.23)<1
    this.marks.push(ok);if(falseGate)this.decoys++
    this.event(ok?'signal':falseGate?'false-signal':'miss',{passes:this.passes,mark:ring.name})
    if(this.marks.length===rings.length)this.event('identified',{passes:this.passes})

   }
   if(this.d>=end){this.token=(this.tokenSeed??0)%2;this.confirmed=this.passes>=2;this.enter('apron')};
   return
  }
  if(this.stage==='land'&&this.polarTruck){movePolarTruck(this,{gas,brake,direction,interact:input.interact});return;}
  if(this.stage==='sea'&&this.polarSki){
   recovery.prepare(this);
   movePolarSki(this,{gas,brake,direction},this.physicalRecovery?()=>recovery.admit(this):null);
   if(this.physicalRecovery?.contact){this.event('physical-recovery-contact',{path:this.physicalRecovery.contact.method});return;}
   this.resolvePolarPursuit(input);return;
  }
  const water=this.stage==='sea';
  if(!water&&!this.land&&this.d>=landCommit){this.land=this.branch=this.preferLand;this.event(this.branch)}
  if(water&&!this.sea&&this.d>=seaCommit){this.sea=this.branch=this.preferSea;this.event(this.branch)}
  const id=this.branch;
  this.wind=water&&this.sea?current(id,this.d,this.t):{along:0,across:0,phase:0};
  this.steer+=(direction*(water?6.1:4.1)-this.steer)*DT*11;
  let next,lateral,drift=0;
  if(this.hit){
   const age=this.t-this.hit.at;
   this.v=0;this.steer=0;
   next=this.hit.stop-this.hit.recoil*ease((age-.38)/.88);
   lateral=this.hit.lane;
   if(age>1.26){this.hit=null;this.event('restart')}
  }else{
   const limit=water?17.3:id==='scenic'?13.4:16.05;
   const forward=point(id,this.d);
   const grade=water?0:clamp(-forward.t.y*14,-3.2,4.8)*ease(this.v/3);
   this.v=clamp(this.v+DT*((gas?(water?12:10):-3.6)+grade-(brake?(water?23:23):0)),0,limit+(brake?0:Math.max(0,grade)*.54));
   const need=id==='switchback'?advisory(id,this.d):this.v;
   if(id==='switchback'&&this.v>need+1.05){
    const y2=point(id,this.d+3).yaw,t=rad(y2,forward.yaw),sign=t>0?1:-1;
    drift=sign*Math.min(5.7,(this.v-need)*.87);this.skid+=DT;
   }
   next=this.d+Math.max(0,this.v+this.wind.along)*DT;
   lateral=this.offset+(this.steer+this.wind.across+drift)*DT;
  }
  const lim=margin(id,next);
  const slip=id==='switchback'&&Math.abs(drift)>.2;
  const lat=clamp(lateral,-lim-(slip?.56:0),lim+(slip?.56:0));
  this.anchorLit=lantern(anchor.s,this.t)>.54
  const a=point(id,next,lat),old=this.body.translation();
  const y=a.y+this.lift+(water?0:.006),pitch=water?0:a.pitch,rot=ang(a.yaw,pitch);
  const vel={x:(a.x-old.x)/DT,y:water?0:(a.y-point(id,this.d).y)/DT,z:(a.z-old.z)/DT};
  let hit;
  if(!this.hit&&(Math.abs(vel.x)+Math.abs(vel.z)>.001))
   hit=this.world.castShape(old,rot,vel,this.shape,.014,DT,true,undefined,undefined,this.collider,this.body,c=>this.refs.has(c.handle));
  if(hit&&!this.hit&&(this.v>.001||Math.abs(this.steer)>.001)){
   const o=this.refs.get(hit.collider.handle);
   this.hit={id:o.id,at:this.t,stop:this.d,recoil:Math.min(4.5,this.d),lane:clamp(this.offset,-lim+.43,lim-.43)};
   this.strikes++;this.v=this.steer=0;vel.x=vel.z=0;this.event('impact',{object:o.id})
   next=this.d
  }
  this.body.setRotation(rot,true);
  const grounded=water?0:clamp(this.body.linvel().y+(y-old.y)*6,-5,5);
  const want=water?0:(point(id,next).y-point(id,this.d).y)/DT;
  this.body.setLinvel({x:vel.x,y:water?0:want+clamp((y-old.y)*20,-1.2,.75)+.10*grounded,z:vel.z},true);
  this.world.step();this.world.step();
  const pos=this.body.translation();
  this.world.contactPairsWith(this.collider,c=>{
   const o=this.refs.get(c.handle),key=o?.type??'deck',h=this.collider.contactCollider(c,.0003)
   if(h){const depth=Math.max(0,-h.distance);this.maxPenetration=Math.max(this.maxPenetration,depth);this.pairPeak[key]=Math.max(this.pairPeak[key]||0,depth)}
  });

  if(!hit){
   const block=Math.hypot(pos.x-a.x,pos.z-a.z);
   if(block<.12)this.d=next
  }
  const b=point(id,this.d);this.offset=(pos.x-b.x)*Math.cos(b.yaw)-(pos.z-b.z)*Math.sin(b.yaw);
  const p={...b,x:pos.x,y:pos.y-this.lift+(water?0:-.015),z:pos.z};
  if(!water){
    // The real Rapier body drives collisions. Correct only the visible tyre
    // datum for the difference between the rigid box and its rounded wheel.
    const ray=new R.Ray({x:p.x,y:p.y+4,z:p.z},{x:0,y:-1,z:0});
    const dist=this.floor.castRay(ray,6,true),d=dist-4;
    if(dist>=0&&Math.abs(d)<.24)p.y-=d*.78;
  }
  this.location=p;this.s=-pos.z;
  if(id==='switchback'&&!this.anchorPassed&&this.d>=anchor.s){
   this.anchorPassed=true
   const near=Math.abs(this.offset-anchor.lane)<=1.18
   if(near&&this.anchorLit&&this.v>=4){this.bonus=anchor.bonus;this.event('anchor',{bonus:this.bonus})}
   else this.event('anchor-missed',{lit:this.anchorLit,near})
  }
  if(!water&&this.d>=course[id][1]-.06){this.location=point(id,course[id][1]);this.s=-this.location.z;this.enter('dock');return}
  if(water)this.resolvePolarPursuit(input);
 }
 resolvePolarPursuit(input){
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),alternate:decoy(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival(),bad=this.illusion(),z=f.s-this.s;
   if(!this.confirmed&&this.s>=353&&this.s<z+this.s+3&&this.v>=2.2&&this.v<=8.1){
    if(++this.decodeProgress>=40){this.confirmed=true;this.event('secondary-scan',{sign:f.mark,bars:f.code})}
   }else if(!this.confirmed)this.decodeProgress=0;

   // Resolve at a safe craft standoff envelope, before the models can lap
   // over. General moving-boat rigid body impacts are not simulated.
   if(!this.decoySeen&&catchWindow(this.pursuit,bad,player,4.75,2.35)){
    this.decoySeen=true;this.reason='decoy';this.event('decoy',{wrong:bad.mark,right:f.mark});this.enter('lost');return
   }
   if((!this.physicalFinish||!this.confirmed)&&catchWindow(this.pursuit,f,player,4.65,2.20)){
    if(!this.confirmed){this.reason='unidentified';this.enter('lost');return}
    this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.reason='recovered';this.event('verified',{sign:f.mark,bars:f.code});this.enter('won')
   }
   else {
    const escaped=pursuedExit(this.pursuit);
    // Only the identified real craft at a complete stop may be approached
    // again by free steering. Neither the catch geometry nor the water edge changes.
    const canTurnBack=this.polarSki&&this.confirmed&&f.hp===0&&f.v===0&&!escaped;
    const passedTarget=z< -4.4&&!canTurnBack;
    if(escaped||passedTarget||(this.polarSki?this.s>495.35:this.d>course[this.branch][1]+1)){this.reason=!this.confirmed?'unidentified':this.decoySeen?'decoy':'overshoot';this.enter('lost')}
   }

 }
 pursuitRead(){return pursuitHint(this.pursuit,{s:this.s,x:this.location.x},this.confirmed)}
 snapshot(){
  return {stage:this.stage,reason:this.reason,token:this.token,confirmed:this.confirmed,decodeProgress:this.decodeProgress,anchorLit:this.anchorLit,anchorPassed:this.anchorPassed,bonus:this.bonus,decoys:this.decoys,decoySeen:this.decoySeen,depth:this.maxPenetration,byType:this.pairPeak,signals:this.marks.slice(),t:+this.t.toFixed(3),s:+this.s.toFixed(3),d:+this.d.toFixed(3),elapsed:+this.timeInStage.toFixed(3),offset:+this.offset.toFixed(3),height:+this.height.toFixed(3),v:+this.v.toFixed(3),wind:this.wind,caution:this.caution,skid:+this.skid.toFixed(2),strikes:this.strikes,passes:this.passes,land:this.land,sea:this.sea,tagged:this.tagged,location:this.location,events:this.events}
 }
}

