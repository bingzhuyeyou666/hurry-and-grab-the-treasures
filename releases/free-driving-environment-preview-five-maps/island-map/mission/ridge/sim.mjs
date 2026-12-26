import {installTidalExactHullPair as installVisibleSkiPair} from '../tidal/tidal-ski-contact-pair.mjs'
import {scenarioWaterRecovery} from '../maps/scenario-water-recovery.mjs'
import {createAirBoost,AIR_BOOST_PROFILE} from '../arcade-air-boost.mjs'
import {createHeldFlightEnergy} from '../keyboard-led-flight.mjs'
import {canBoostRidgeCraft} from './ridge-world-flight.mjs'
import {beginRidgeTruck,clearRidgeTruck,moveRidgeTruck,ridgeRoadColliders,ridgeTruckCanPark} from './ridge-free-pickup.mjs'
import {releaseBrakeIntent} from '../maps/free-pickup-brake-intent.mjs';
import {fitRidgeDockAndBuoys,startRidgeSki,clearRidgeSki,moveRidgeSki,ridgeLakeFlow,ridgeSkiTouchesBank,releaseRidgeSkiEscape} from './ridge-world-ski.mjs'
import {initialRidgeCraft,flightStation,flightAdvice,stepRidgeCraft} from './ridge-world-flight.mjs'
import {beginPursuit,fleetPose,advancePursuit,catchWindow,pursuedExit,pursuitHint} from '../maps/sea-pursuit.mjs'
import R from '@dimforge/rapier3d-compat'
import {Euler,Quaternion} from 'three'
import {V,DT,LIMIT,SWITCH_A,SWITCH_B,clamp,ease,point,margin,deck,solids,course,rings,target,advisory,current,landCommit,seaCommit,width} from './routes.mjs'
const ang=(y,p=0)=>{const q=new Quaternion().setFromEuler(new Euler(p,y,0,'YXZ'));return {x:q.x,y:q.y,z:q.z,w:q.w}}
const rad=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const recovery=scenarioWaterRecovery({seat:'ridgeSki',waterFits:(x,z,h)=>!ridgeSkiTouchesBank(x,z,h),waterAt:ridgeLakeFlow,
 // Ridge's single native movement step and live lake current stay in use.
 // The contact fleet already draws at each body's existing waterline datum.
 installColliderPair(r,c){
  if(!r.ridgeRecoveryShell)return null;
  const pair=installVisibleSkiPair(r,c,r.ridgeRecoveryShell().vertices);
  if(!pair)throw Error('云脊实碰需要原云脊艇壳');
  return pair
 }
});
let init;
export function initPhysics(){return init??=(R.init().then(()=>R.version()))}
export class Race{
 constructor(options={}){
  this.freeFlight=options.freeFlight===true;this.freeWater=options.freeWater===true;this.freeTruck=options.freeTruck===true;
  const w=this.world=new R.World({x:0,y:-9.81,z:0});
  w.timestep=DT;w.maxCcdSubsteps=4;
  const surf=deck();
  this.floor=w.createCollider(R.ColliderDesc.trimesh(surf.position,surf.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0).setContactSkin(.002));
  this.refs=new Map;
  for(const o of solids){
   const {center:c,half:h}=o;
   const col=w.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(c.x,c.y,c.z).setRotation(ang(o.yaw,o.pitch)).setFriction(.24));
   this.refs.set(col.handle,o)
  }
  this.skiBuoys=this.freeWater?fitRidgeDockAndBuoys(this):[];this.roadObjects=this.freeTruck?ridgeRoadColliders(this):[];
  this.reset()
 }
 setPhysicalFinish(on){return recovery.set(this,on)}
 setRidgeRecoveryShell(asset){
  if(this.stage!=='air'||this.ticks!==0||!this.physicalFinish||typeof asset!=='function')return false;
  this.ridgeRecoveryShell=asset;return true
 }
 collisionRecoveryRead(){return recovery.read(this)}
 free(){if(this.world){recovery.clear(this);this.unload();this.world.free();this.world=null}}
 rival(){return fleetPose(this.pursuit,target(this.t,this.token))}
 reset(){
  this.airBoost?.release();this.keyboardAir=false;this.airBoost=this.freeFlight?createAirBoost(AIR_BOOST_PROFILE.ridge):null;
  recovery.clear(this);this.physicalFinish=false;this.ridgeRecoveryShell=null;
  this.pursuit=null;this.recoveryPath=null;this.terminalView=null;this.parkedTruckView=null;clearRidgeSki(this);this.lastSkiImpact=null;clearRidgeTruck(this);this.actualDock=null;
  this.unload();this.stage='air';this.branch='air';this.t=this.ticks=this.s=this.d=0;this.v=21;this.offset=this.height=this.steer=this.vertical=0;this.timeInStage=0;
  this.hit=null;this.strikes=0;this.passes=0;this.marks=[];this.events=[];this.preferLand='scenic';this.preferSea='quiet';
  this.land=this.sea=null;this.tagged=false;this.wind={along:0,across:0,phase:0};this.skid=0;this.location=point('air',0);this.s=-this.location.z;
  this.visualPitch=this.location.pitch;
  this.ridgePlane=this.freeFlight?initialRidgeCraft():null;this.actualPark=null;this.airFailure=null;this.airInteract=false;
 }
 event(id,args={}){this.events.push({id,t:+this.t.toFixed(3),d:+this.d.toFixed(2),s:+this.s.toFixed(2),...args})}
 choose(which){
  if(this.stage==='air'||this.stage==='apron'||(this.stage==='land'&&!this.land))this.preferLand=which===1?'switchback':'scenic';
  if(this.stage==='dock'||(this.stage==='sea'&&!this.sea))this.preferSea=which===1?'quiet':'rapid'
 }
 releaseControl(action){
  if(action===undefined)this.airBoost?.clearPending();
  if(this.ridgeTruck&&(action===undefined||action==='brake')){this.ridgeTruck.arm=0;releaseBrakeIntent(this.ridgeTruck.brakeIntent);}
  releaseRidgeSkiEscape(this,action);
 }
 get done(){return ['won','lost'].includes(this.stage)}
 unload(){
  recovery.releasePair(this);
  if(this.world&&this.body)this.world.removeRigidBody(this.body);
  this.body=this.collider=null
 }
 deploy(water){
  this.unload();
  const [x,y,z]=water?[.462,.49,1.135]:[.539,.49,1.175];
  this.lift=water?.315:y;
  const u=this.location;
  const desc=!water&&this.freeTruck?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic();
  this.body=this.world.createRigidBody(desc.setTranslation(u.x,this.lift+u.y+.008,u.z)
   .lockRotations().enabledTranslations(true,!water,true).setGravityScale(water?0:1).setCanSleep(false).setCcdEnabled(true));
  this.shape=new R.Cuboid(x,y,z);
  this.collider=this.world.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(0).setRestitution(0),this.body);
  this.world.step()
 }
 enter(stage){
  // Loss unloads the Rapier body but keeps Ridge's actual presentation
  // states. Preserve the phase and animation time rather than guess a seat
  // from the road selected before the timeout.
  if(stage==='lost')this.terminalView=Object.freeze({stage:this.stage,timeInStage:this.timeInStage});
  if(stage==='dock'){
   const p=this.ridgeTruck;
   this.parkedTruckView=Object.freeze(p?{spin:p.spin,steer:p.steer,v:p.v,pitch:p.pitch}:{spin:-this.d/.211,steer:0});
  }
  if(stage!=='air')this.airBoost?.release();
  this.stage=stage;this.timeInStage=0;this.event(stage);this.unload();
  if(stage==='dock')clearRidgeTruck(this);
  if(this.done){this.v=0;return}
  this.v=this.offset=this.steer=this.height=this.vertical=0;this.hit=null;
  if(stage==='land'||stage==='sea'){
   const sea=stage==='sea';this.d=0;this.branch=sea?this.preferSea:this.preferLand;
   this.location=point(this.branch,0);this.s=-this.location.z;this.deploy(sea);if(sea){this.pursuit=beginPursuit('ridge',target(this.t,this.token));if(this.freeWater)startRidgeSki(this)}else if(this.freeTruck)beginRidgeTruck(this)
  }
 }
 get caution(){
  if((this.ridgeTruck?this.activeRoad:this.branch)!=='switchback')return 15.5;
  return advisory(this.branch,this.d)
 }
 step(input={}){
  if(this.stage==='air'&&this.t===0&&input.airControlMode==='keyboard')this.setKeyboardAir();
  if(this.done)return;
  if(this.physicalRecovery?.contact){
   if(recovery.coast(this)){this.recoveryPath=this.physicalRecovery.contact.method;this.tagged=true;this.enter('won');}
   return
  }
  const gas=+!!input.gas,brake=+!!input.brake,direction=clamp((+!!input.right)-(+!!input.left),-1,1),vert=clamp((+!!input.climb)-(+!!input.descend),-1,1);
  const before=this.d;
  this.t=++this.ticks*DT;this.timeInStage+=DT;
  if(this.t>=LIMIT){this.enter('lost');return}
  if(this.stage==='apron'){
   if(this.timeInStage>=SWITCH_A){
    this.enter('land');
    // A brake carried from the aircraft still holds, but must not arm reverse.
    if(brake&&this.ridgeTruck)Object.assign(this.ridgeTruck.brakeIntent,{held:true,stopOnly:true});
   }
   return
  }
  if(this.stage==='dock'){if(this.timeInStage>=SWITCH_B)this.enter('sea');return}
  if(this.stage==='air'&&this.ridgePlane){
   const f=this.ridgePlane, fresh=!!input.interact&&!this.airInteract;
   this.airInteract=!!input.interact;
   const result=stepRidgeCraft(f,{...input,interact:fresh},(j,pass)=>{
    this.marks[j]=pass;if(pass)this.passes++;
    this.event(pass?'signal':'miss',{passes:this.passes,index:j});
   },this.airBoost,this.ridgeTerrainShell);
   if(f.ground)this.airBoost?.release();
   this.location={x:f.x,y:f.y,z:f.z,yaw:f.yaw,pitch:f.pitch,t:{x:-Math.sin(f.yaw),y:0,z:-Math.cos(f.yaw)}};
   this.s=-f.z;this.d=flightStation(f.z);this.v=f.v;this.steer=f.turn;this.vertical=f.dy;this.visualPitch=f.pitch;
   if(result==='parked'){this.actualPark={...this.location};this.enter('apron');}
   else if(result){this.airFailure=result;this.enter('lost');}
   return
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
    const ok=Math.hypot((this.offset-ring.lane)/4.45,(this.height-ring.h)/3.25)<=1;
    if(ok)this.passes++;
    this.marks.push(ok);this.event(ok?'signal':'miss',{passes:this.passes})
   }
   if(this.d>=end)this.enter('apron');
   return
  }
  if(this.stage==='land'&&this.ridgeTruck){moveRidgeTruck(this,{gas,brake,direction,interact:input.interact});return;}
  if(this.stage==='sea'&&this.ridgeSki){
   recovery.prepare(this);
   moveRidgeSki(this,{gas,brake,direction});
   if(this.physicalFinish&&recovery.admit(this)){this.event('physical-recovery-contact',{path:this.physicalRecovery.contact.method});return;}
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival(),z=f.s-this.s;
   if(!this.physicalFinish&&catchWindow(this.pursuit,f,player,3.7,2.35)){
    this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.enter('won')
   }else{
    // The world-driven ski can steer back to a truly stopped craft.
    // An active rival still escapes on overshoot; the lake limit and clock stay in force.
    const passedActive=z< -3.7&&(f.hp!==0||f.v!==0);
    if(pursuedExit(this.pursuit)||passedActive||this.s>496)this.enter('lost');
   }
   return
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
  const a=point(id,next,lat),old=this.body.translation();
  const y=a.y+this.lift,pitch=water?0:a.pitch,rot=ang(a.yaw,pitch);
  const vel={x:(a.x-old.x)/DT,y:water?0:(a.y-this.location.y)/DT,z:(a.z-old.z)/DT};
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
  this.world.step();
  const pos=this.body.translation();
  if(!hit){
   const block=Math.hypot(pos.x-a.x,pos.z-a.z);
   if(block<.12)this.d=next
  }
  const b=point(id,this.d);this.offset=(pos.x-b.x)*Math.cos(b.yaw)-(pos.z-b.z)*Math.sin(b.yaw);
  this.location={...b,x:pos.x,y:pos.y-this.lift+(water?0:.003),z:pos.z};this.s=-pos.z;
  if(!water&&this.d>=course[id][1]-.06){this.location=point(id,course[id][1]);this.s=-this.location.z;this.enter('dock');return}
  if(water){
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival(),z=f.s-this.s;
   if(catchWindow(this.pursuit,f,player,3.7,2.35)){this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.enter('won')}
   else if(pursuedExit(this.pursuit)||z< -3.7||this.d>course[id][1]+1)this.enter('lost')
  }
 }
 truckRead(){return this.ridgeTruck&&this.stage==='land'?{park:ridgeTruckCanPark(this),edge:!this.ridgeTruck.road,blocked:this.hit?.id??null,heading:this.location.yaw,reversing:this.v<-.04}:null;}
 setKeyboardAir(){
  if(this.stage!=='air'||this.t!==0||!this.ridgePlane)return false;
  if(!this.keyboardAir){this.airBoost=createHeldFlightEnergy(AIR_BOOST_PROFILE.ridge);this.keyboardAir=true;}
  return true;
 }
 queueAirBoost(brake=false){return this.stage==='air'&&this.airBoost?.queue?.({allowed:canBoostRidgeCraft(this.ridgePlane),brake})===true;}
 clearAirBoostRequest(){this.airBoost?.clearPending();}
 boostRead(){return this.stage==='air'&&this.ridgePlane&&!this.ridgePlane.ground?this.airBoost?.read(canBoostRidgeCraft(this.ridgePlane)):null;}
 flightRead(){return this.ridgePlane&&this.stage==='air'?flightAdvice(this.ridgePlane):null;}
 pursuitRead(){return pursuitHint(this.pursuit,{s:this.s,x:this.location.x})}
 snapshot(){
  return {stage:this.stage,t:+this.t.toFixed(3),s:+this.s.toFixed(3),d:+this.d.toFixed(3),elapsed:+this.timeInStage.toFixed(3),offset:+this.offset.toFixed(3),height:+this.height.toFixed(3),v:+this.v.toFixed(3),wind:this.wind,caution:this.caution,skid:+this.skid.toFixed(2),strikes:this.strikes,passes:this.passes,land:this.land,sea:this.sea,tagged:this.tagged,location:this.location,events:this.events}
 }
}

