import {captureReefLoss,captureReefTruck} from './terminal-view.mjs'
import {createAirBoost,AIR_BOOST_PROFILE} from '../arcade-air-boost.mjs'
import {createHeldFlightEnergy} from '../keyboard-led-flight.mjs'
import {canBoostReefCraft} from './reef-world-flight.mjs'
import {clearReefRecovery,prepareReefRecovery,contactReefRecovery,finishReefRecovery,reefRecoveryRead} from './physical-recovery.mjs'
import {actualReefFixtures,startReefWater,clearReefWater,moveReefWater,releaseReefFixtureBrake} from './reef-ski-world.mjs'
import {releaseBrakeIntent} from '../maps/free-pickup-brake-intent.mjs';
import {addReefRoadBed,startReefTruck,clearReefTruck,moveReefTruck} from './reef-world-pickup.mjs'
import {startReefCraft,moveReefCraft,reefFlightRead} from './reef-world-flight.mjs'
import {beginPursuit,fleetPose,advancePursuit,catchWindow,pursuedExit,pursuitHint} from '../maps/sea-pursuit.mjs'
import R from '@dimforge/rapier3d-compat'
import {Quaternion,Euler} from 'three'
import {DT,LIMIT,V,SWITCH_A,SWITCH_B,clamp,ease,axis,surface,point,margin,deck,bedTriangles,solids,route,rings,target,advisory,wet,tide,keel,minDraft,pockets,landCommit,seaCommit,airCommit,crossovers} from './routes.mjs'
const q=(y,p=0)=>{const a=new Quaternion().setFromEuler(new Euler(p,y,0,'YXZ'));return {x:a.x,y:a.y,z:a.z,w:a.w}}
let ready;
export function initPhysics(){return ready??=(R.init().then(()=>R.version()))}
export class Race{
 constructor(options={}){
  this.freeFlight=options.freeFlight===true;this.freeLand=options.freeLand===true;this.freeWater=options.freeWater===true;
  const w=this.world=new R.World({x:0,y:-9.81,z:0});w.timestep=DT;w.maxCcdSubsteps=4;
  const mesh=(tri,skin)=>w.createCollider(R.ColliderDesc.trimesh(tri.position,tri.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0).setContactSkin(skin));
  this.floor=mesh(deck(),.0013);this.seabed=mesh(bedTriangles(),.001);
  this.reefRoadBed=this.freeLand?addReefRoadBed(this):null;
  this.refs=new Map;
  for(const f of solids){
   const {center:p,half:h}=f,c=w.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(p.x,p.y,p.z).setRotation(q(f.yaw,f.pitch)));
   this.refs.set(c.handle,f)
   if(this.freeWater&&f.id==='reef-352')this.reef352Legacy=c;
  }
  this.reefFixtures=this.freeWater?actualReefFixtures(this):[];
  this.reset()
 }
 rival(){return fleetPose(this.pursuit,target(this.t,this.token))}
 setPhysicalFinish(enabled){
  if(this.stage!=='air'||this.ticks!==0||!this.freeWater)return false;
  this.physicalFinish=enabled===true;return true
 }
 setReefRecoveryShell(asset){
  if(this.stage!=='air'||this.ticks!==0||!this.physicalFinish||typeof asset!=='function')return false;
  this.reefRecoveryShell=asset;return true
 }
 collisionRecoveryRead(){return reefRecoveryRead(this)}
 reset(){
  this.airBoost?.release();this.keyboardAir=false;this.airBoost=this.freeFlight?createAirBoost(AIR_BOOST_PROFILE.reef):null;
  clearReefRecovery(this);this.physicalFinish=false;this.reefRecoveryShell=null;
  this.pursuit=null;this.recoveryPath=null;this.terminalView=null;this.parkedTruckView=null;clearReefTruck(this);clearReefWater(this);this.actualDock=null;
  this.unload();this.stage='air';this.branch='airReef';this.preferAir='airReef';this.airline=null;
  this.t=this.ticks=this.d=0;this.s=route.airReef[0];this.v=21;this.offset=this.steer=this.vertical=this.height=0;this.timeInStage=0;
  this.hit=null;this.strikes=this.groundings=this.passes=this.skid=this.sandLoad=0;this.marks=[];this.events=[];this.preferLand='bridge';this.preferSea='outer';
  this.land=this.sea=this.divert=this.esc=null;this.depth=3.0;this.waterline=0;this.tagged=false;this.location=point(this.branch,this.s);
  this.reefPlane=this.freeFlight?startReefCraft():null;this.actualPark=null;this.airFailure=null;this.airInteract=false;
 }
 free(){if(this.world){clearReefRecovery(this);this.unload();clearReefTruck(this);this.world.free();this.world=null}}
 unload(){
  // Reef removes the player body on the result transition, unlike Tide.
  // Restore the original filters while both original endpoints still exist.
  if(this.world&&this.physicalRecovery?.exact){
   this.physicalRecovery.exact.revert();this.physicalRecovery.exact=null;
  }
  if(this.world&&this.body)this.world.removeRigidBody(this.body);
  this.body=this.collider=null
 }
 event(id,args={}){this.events.push({id,t:+this.t.toFixed(3),s:+this.s.toFixed(2),...args})}
 choose(x){
  if(this.stage==='air'&&!this.airline){this.preferAir=x===1?'airReef':'airCape';return}
  if(this.stage==='air'||this.stage==='apron'||this.stage==='land'&&!this.land){this.preferLand=x===1?'sand':'bridge';return}
  if(this.stage==='land'&&this.branch==='sand'){
   if(this.reefTruck){this.esc=x===1?null:0;return}
   if(x===1){this.esc=null;return}
   if(this.esc!==null)return;
   const n=crossovers.findIndex(([a,b])=>a>=this.s+.48);
   this.esc=n>=0?n:3;this.event('escapeQueued',{ramp:n>=0?n:3});
   return
  }
  if(this.stage==='dock'||this.stage==='sea'&&!this.sea)this.preferSea=x===1?'reef':'outer';
 }
 // Pause/focus loss or a pedal release cannot carry a partial reverse
 // hold into a fresh press. Releasing E re-arms only the current context.
 releaseControl(action){
  if(action===undefined)this.airBoost?.clearPending();
  if(action===undefined||action==='brake')releaseReefFixtureBrake(this,action===undefined);
  if(this.reefTruck&&(action===undefined||action==='brake')){this.reefTruck.reverse=0;releaseBrakeIntent(this.reefTruck.brakeIntent);}
  if(action===undefined||action==='interact'){this.landInteract=false;this.airInteract=false;}
 }
 get done(){return this.stage==='won'||this.stage==='lost'}
 deploy(sea){
  this.unload();
  const [x,y,z]=sea?[.463,.49,1.135]:[.541,.472,1.175],u=this.location;
  this.lift=sea?.315:y;const w=this.world;
  const desc=!sea&&this.freeLand?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic();
  this.body=w.createRigidBody(desc.setTranslation(u.x,u.y+this.lift+.006,u.z).lockRotations().enabledTranslations(true,!sea,true).setGravityScale(sea?0:1).setCanSleep(false).setCcdEnabled(true));
  this.shape=new R.Cuboid(x,y,z);
  this.collider=w.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(0).setRestitution(0),this.body);
  w.step()
 }
 enter(stage){
  // Actual phase and articulated vehicle pose must be recorded before the
  // normal result cleanup destroys the drive state and resets the phase clock.
  if(stage==='lost')this.terminalView=captureReefLoss(this);
  // A parked car's wheels belong to its actual completed park, not to the
  // last frame drawn before a handoff or a previous attempt.
  if(stage==='dock')this.parkedTruckView=captureReefTruck(this.reefTruck)??Object.freeze({spin:-this.d/.211,steer:0});
  if(stage!=='air')this.airBoost?.release();
  this.stage=stage;this.timeInStage=0;this.event(stage);this.unload();
  if(this.done||stage==='dock')clearReefTruck(this);
  if(this.done)clearReefWater(this);
  if(this.done){this.v=0;return}
  this.v=this.offset=this.steer=this.height=this.vertical=0;this.hit=null;
  if(stage==='land'||stage==='sea'){
   const sea=stage==='sea';
   this.branch=sea?this.preferSea:this.preferLand;this.s=sea?226:0;this.d=0;this.location=point(this.branch,this.s);this.deploy(sea);if(sea){this.pursuit=beginPursuit('reef',target(this.t,this.token));if(this.freeWater)startReefWater(this);}else if(this.freeLand)startReefTruck(this)
  }
 }
 get caution(){return advisory(this.branch,this.s,this.t)}
 get wetness(){return this.stage==='land'&&this.branch==='sand'?wet(this.s,this.t):0}
 step(input={}){
  if(this.stage==='air'&&this.t===0&&input.airControlMode==='keyboard')this.setKeyboardAir();
  if(this.done)return;
  if(this.physicalRecovery?.contact){
   if(finishReefRecovery(this)){
    this.recoveryPath=this.physicalRecovery.contact.method;this.tagged=true;this.enter('won');
   }
   return
  }
  const gas=!!input.gas,brake=!!input.brake,dir=(+!!input.right)-(+!!input.left),old=this.s;
  this.t=++this.ticks*DT;this.timeInStage+=DT;
  if(this.t>=LIMIT){this.enter('lost');return}
  if(this.stage==='apron'){
   if(this.timeInStage>=SWITCH_A){
    this.enter('land');
    // The brake held at aircraft handoff still holds, but is not a fresh reverse request.
    if(brake&&this.reefTruck)Object.assign(this.reefTruck.brakeIntent,{held:true,stopOnly:true});
   }
   return
  }
  if(this.stage==='dock'){if(this.timeInStage>=SWITCH_B)this.enter('sea');return}
  if(this.stage==='air'&&this.reefPlane){
   const pose=this.reefPlane,e=!!input.interact&&!this.airInteract;
   this.airInteract=!!input.interact;
   const state=moveReefCraft(pose,{...input,interact:e},(index,id)=>{
    this.marks[index]=!!id;
    if(id){
     this.passes++;
     if(!this.airline){this.airline=id;this.branch=id;this.event(id)}
    }
    this.event(id?'signal':'miss',{index,passes:this.passes});
   },this.airBoost);
   if(pose.onDeck)this.airBoost?.release();
   this.location={x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw,pitch:pose.pitch,ratio:1};
   this.s=-pose.z;this.d=this.s+278;this.v=pose.v;this.steer=pose.turn;this.vertical=pose.dy;
   if(state==='parked'){this.actualPark={...this.location};this.enter('apron')}
   else if(state){this.airFailure=state;this.enter('lost')}
   return;
  }
  if(this.stage==='air'){
   if(!this.airline&&this.s>=airCommit){this.airline=this.branch=this.preferAir;this.event(this.branch)}
   this.v=clamp(this.v+(gas?9:-.69)*DT-(brake?12:0)*DT,14,32);
   // Escaping a deliberately reversed command crosses neutral faster.
   // Initial input, plain release, simultaneous opposites and lane limits
   // keep the original response; no flight-height or route change.
   const steerGain=dir*this.steer<0?17.5:7;
   this.steer+=(dir*9.8-this.steer)*DT*steerGain;
   this.s=Math.min(-10,this.s+this.v/point(this.branch,this.s).ratio*DT);this.d=this.s+278;
   const lim=margin(this.branch,this.s);this.offset=clamp(this.offset+this.steer*DT,-lim,lim);
   this.location=point(this.branch,this.s,this.offset);
   for(const b of rings)if(old<b.s&&this.s>=b.s){
    const yes=Math.abs(this.offset-b.lane)<=4.1;
    if(yes)this.passes++;
    this.marks.push(yes);this.event(yes?'signal':'miss',{passes:this.passes})
   }
   if(this.s>=-10)this.enter('apron');return
  }
  if(this.stage==='sea'&&this.reefSki){
   this.waterline=tide(this.s,this.t);
   if(this.physicalFinish&&this.pursuit)prepareReefRecovery(this,this.pursuit.real);
   moveReefWater(this,{gas,brake,direction:dir});
   if(this.physicalFinish&&contactReefRecovery(this)){
    this.event('physical-recovery-contact',{path:this.physicalRecovery.contact.method});return
   }
   this.resolveReefPursuit(input);return;
  }
  if(this.stage==='land'&&this.reefTruck){moveReefTruck(this,{gas,brake,direction:dir,interact:input.interact});return}
  const sea=this.stage==='sea';
  if(!sea&&!this.land&&this.s>=landCommit){this.land=this.branch=this.preferLand;this.event(this.land)}
  if(sea&&!this.sea&&this.s>=seaCommit){this.sea=this.branch=this.preferSea;this.event(this.sea)}
  if(!sea&&this.land==='sand'&&this.esc!==null){
   if(this.branch==='sand'&&(this.esc===3?this.s>=203:this.s>=crossovers[this.esc][0])){
    this.branch=this.esc===3?'bridge':'ramp'+this.esc;this.divert=true;this.event('escape',{ramp:this.branch});this.esc=null;
   }
  }
  if(this.branch.startsWith('ramp')&&this.s>=route[this.branch][1]){
   this.branch='bridge';this.event('joinedBridge')
  }
  const id=this.branch,isSand=id==='sand';
  this.waterline=tide(this.s,this.t);
  let bogged=false;
  this.steer+=(dir*(sea?5.05:4.01)-this.steer)*DT*(isSand?7:12);
  let next,lateral;
  if(this.hit){
   const age=this.t-this.hit.at;
   this.v=this.steer=0;next=this.hit.stop-this.hit.recoil*ease((age-.37)/.93);
   lateral=this.hit.start+ease((age-.37)/.93)*(this.hit.finish-this.hit.start);
   if(age>1.30){this.hit=null;this.event('restart')}
  }else{
   const safe=this.caution,wetness=this.wetness;
   const extra=isSand?Math.max(0,this.v-safe):0;
   const top=sea?(id==='reef'?17.4:18.3):isSand?16:14.4;
   const drag=sea?Math.max(0,.64-this.depth)*10:isSand?wetness*7:0;
   const accel=gas?(sea?11.8:9.5):-3.1;
   this.v=clamp(this.v+(accel-(brake?24:0)-drag-1.65*extra)*DT,0,top);
   const slip=isSand?clamp(extra*(1.05+wetness)*Math.sin(this.s*.104+.65),-4.7,4.7):0;
   this.sandLoad=isSand?Math.max(0,this.sandLoad+DT*(extra>1.15&&this.s>56&&this.s<178?extra*(.37+wetness*1.31):-.92)):0;
   if(this.sandLoad>=1.0){this.sandLoad=0;bogged=true;}
   if(Math.abs(slip)>.22)this.skid+=DT;
   next=this.s+this.v/point(id,this.s).ratio*DT;
   lateral=this.offset+(this.steer+slip)*DT;
  }
  const max=margin(id,next);
  const lat=clamp(lateral,-max,max),a=point(id,next,lat),oldPos=this.body.translation(),pitch=sea?0:a.pitch,rot=q(a.yaw,pitch);
  const wantVy=sea?0:(a.y-surface(id,this.s))/DT;
  const vel={x:(a.x-oldPos.x)/DT,y:wantVy,z:(a.z-oldPos.z)/DT};
  let hit=bogged?{id:'soft-sand',type:'bog'}:null;
  if(!this.hit&&(Math.abs(vel.x)+Math.abs(vel.z)>.001)){
   const o=this.world.castShape(oldPos,rot,vel,this.shape,.014,DT,true,undefined,undefined,this.collider,this.body,c=>this.refs.has(c.handle));
   if(o)hit??=this.refs.get(o.collider.handle)
   if(sea){const k=keel(a.x,next,a.yaw);if(k<minDraft)hit??={id:'shallow-reef',type:'shoal',k};}
  }
  if(hit&&!this.hit){
   const p=pockets.find(p=>next>=p.a&&next<=p.d),retreat=hit.type==='shoal'&&p?-p.side*2.1:0;
   this.hit={id:hit.id,type:hit.type,at:this.t,stop:this.s,recoil:Math.min(hit.type==='shoal'?5.6:4.65,this.s-route[id][0]),start:this.offset,finish:clamp(retreat,-max,max)};
   this.v=this.steer=0;vel.x=vel.z=0;this.strikes++;
   if(hit.type==='shoal')this.groundings++;
   this.event('impact',{object:hit.id,depth:hit.k??null})
  }
  const y=a.y+this.lift+(sea?.006:0),err=y-oldPos.y;
  this.body.setRotation(rot,true);
  this.body.setLinvel({x:vel.x,y:sea?0:(hit?0:wantVy)+clamp(err*22,-1.13,.68)+.048*this.body.linvel().y,z:vel.z},true);
  this.world.step();
  const pos=this.body.translation();this.s=-pos.z;this.d+=Math.abs(old-this.s)*point(id,this.s).ratio;
  this.offset=pos.x-axis(id,this.s);this.location={...point(id,this.s,this.offset),x:pos.x,z:pos.z,y:pos.y-this.lift+(sea?0:.003)};
  this.depth=sea?keel(pos.x,this.s,a.yaw):3.0;
  if(!sea&&this.s>=215){this.s=215;this.location=point('bridge',215);this.enter('dock');return}
  if(sea)this.resolveReefPursuit(input);
 }
 resolveReefPursuit(input){
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival(),dz=f.s-this.s;
   if(!this.physicalFinish&&catchWindow(this.pursuit,f,player,3.8,2.5)){this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.enter('won')}
   else {
    // In free water, crossing a stopped target's old route station is
    // not an escape. Players can turn back under the original limits.
    const canTurnBack=this.reefSki&&f.hp===0&&f.v===0&&this.depth>=minDraft;
    if(pursuedExit(this.pursuit)||(dz< -3.8&&!canTurnBack)||this.s>(this.reefSki?540:route[this.branch][1])+.15)this.enter('lost');
   }
 }
 setKeyboardAir(){
  if(this.stage!=='air'||this.t!==0||!this.reefPlane)return false;
  if(!this.keyboardAir){this.airBoost=createHeldFlightEnergy(AIR_BOOST_PROFILE.reef);this.keyboardAir=true;}
  return true;
 }
 queueAirBoost(brake=false){return this.stage==='air'&&this.airBoost?.queue?.({allowed:canBoostReefCraft(this.reefPlane),brake})===true;}
 clearAirBoostRequest(){this.airBoost?.clearPending();}
 boostRead(){return this.stage==='air'&&this.reefPlane&&!this.reefPlane.onDeck?this.airBoost?.read(canBoostReefCraft(this.reefPlane)):null;}
 flightRead(){return this.reefPlane&&this.stage==='air'?reefFlightRead(this.reefPlane,this.preferAir):null;}
 pursuitRead(){return pursuitHint(this.pursuit,{s:this.s,x:this.location.x})}
 snapshot(){
  return {stage:this.stage,t:+this.t.toFixed(3),s:+this.s.toFixed(3),d:+this.d.toFixed(3),elapsed:+this.timeInStage.toFixed(3),
   branch:this.branch,airline:this.airline,land:this.land,sea:this.sea,divert:this.divert,queued:this.esc,tagged:this.tagged,
   passes:this.passes,v:+this.v.toFixed(3),offset:+this.offset.toFixed(3),caution:this.caution,
   depth:+this.depth.toFixed(3),waterline:+this.waterline.toFixed(3),wet:this.wetness,skid:+this.skid.toFixed(3),
   strikes:this.strikes,groundings:this.groundings,location:this.location,events:this.events}
 }
}

