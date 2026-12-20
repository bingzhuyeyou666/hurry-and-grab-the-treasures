import {beginPursuit,fleetPose,advancePursuit,catchWindow,pursuedExit,pursuitHint} from '../maps/sea-pursuit.mjs'
import {freshIntercept,tickIntercept,interceptState} from './intercept.mjs'
import R from '@dimforge/rapier3d-compat'
import {V,DT,TIDE,LIMIT,SWITCH_A,SWITCH_B,clamp,ease,axis,point,margin,deck,solids,course,rings,target} from './routes.mjs'
import {ATV,PICKUP} from './atv-course.mjs'
import {addTrialCourse,spawnATV,stepATV,atvState} from './atv-physics.mjs'
const Y=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)})
let physics;
export function initPhysics(){return physics??=R.init().then(()=>R.version())}
export class Race{
 constructor(options={}){
  this.options={atvTrial:options.atvTrial===true};this.landVehicle=PICKUP;
  const world=this.world=new R.World({x:0,y:-9.81,z:0});
  world.timestep=DT;world.maxCcdSubsteps=4;
  const ground=deck();this.floor=world.createCollider(R.ColliderDesc.trimesh(ground.position,ground.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0).setContactSkin(.001));
  this.refs=new Map;
  for(const o of solids){
   const {center:c,half:h}=o;
   const col=world.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(c.x,c.y,c.z).setRotation(Y(o.yaw)).setFriction(.25));
   if(o.type==='gate')this.gate=col;
   this.refs.set(col.handle,o);
  }
  if(this.options.atvTrial)this.trialObjs=addTrialCourse(this);
  this.reset()
 }
 free(){this.world.free()}
 setIntercept(enabled,key=''){
  if(this.stage!=='air'||this.ticks!==0)return false;
  this.intercept=freshIntercept(enabled===true,key);return true
 }
 setLandVehicle(id){
  if(!this.options.atvTrial||(id!==ATV&&id!==PICKUP)||this.stage!=='air'||this.ticks!==0)return false;
  this.landVehicle=id;return true
 }
 rival(){return fleetPose(this.pursuit,target(this.t,this.token))}
 reset(){
  this.pursuit=null;this.recoveryPath=null;
  this.unload();this.stage='air';this.branch='air';this.t=0;this.ticks=0;this.s=-277;this.v=19;this.offset=0;this.steer=0;this.timeInStage=0;
  this.dockATV=null;this.hit=null;this.strikes=0;this.passes=0;this.marks=[];this.events=[];this.preferLand='bank';this.preferSea='lock';this.land=null;this.sea=null;this.clamped=false;this.divert=false;this.tagged=false;
  this.intercept=freshIntercept();
  this.gate.setEnabled(false);this.location=point('air',this.s);this.initial='air';
 }
 event(id,args={}){this.events.push({id,t:+this.t.toFixed(3),s:+this.s.toFixed(2),...args})}
 choose(which){
  if(this.stage==='air'||this.stage==='apron'||(this.stage==='land'&&!this.land))this.preferLand=which===1?'yard':'bank';
  if(this.stage==='dock'||(this.stage==='sea'&&!this.sea))this.preferSea=which===1?'lock':'ocean';
 }
 get permit(){return this.passes>=2}
 get open(){return this.sea?this.sea==='lock':this.t<=TIDE||this.permit}
 get done(){return ['won','lost'].includes(this.stage)}
 unload(){if(this.body)this.world.removeRigidBody(this.body);this.body=this.collider=null;this.atv=null;this.world.timestep=DT;this.world.numSolverIterations=4}
 deploy(water){
  this.unload();
  if(!water&&this.landVehicle===ATV){spawnATV(this,0,this.s);return}
  const [x,y,z]=water?[.46,.49,1.13]:[.536,.46,1.17];
  this.lift=water?.315:y;this.height=water?.036:V+.004;
  this.body=this.world.createRigidBody(R.RigidBodyDesc.dynamic()
    .setTranslation(0,this.lift+this.height,-this.s).lockRotations().enabledTranslations(true,!water,true)
    .setGravityScale(water?0:1).setCanSleep(false).setCcdEnabled(true));
  this.shape=new R.Cuboid(x,y,z);
  this.collider=this.world.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(0).setRestitution(0),this.body);
  this.world.step();
 }
 enter(stage){
  this.stage=stage;this.timeInStage=0;this.event(stage);
  if(this.done){this.v=0;return}
  this.unload();
  this.offset=this.steer=this.v=0;
  if(stage==='land'||stage==='sea'){
   const sea=stage==='sea';this.s=sea?250:0;this.branch=sea?this.preferSea:this.preferLand;
   this.location=point(this.branch,this.s);this.deploy(sea);if(sea)this.pursuit=beginPursuit('tidal',target(this.t,this.token))
  }
 }
 step(input={}){
  if(this.done)return;
  const gas=+!!input.gas,brake=+!!input.brake,direction=clamp((+!!input.right)-(+!!input.left),-1,1);
  const old=this.s,trail=this.location;
  this.t=++this.ticks*DT;this.timeInStage+=DT;
  if(this.t>=LIMIT){this.enter('lost');return}
  if(this.stage==='apron'){if(this.timeInStage>=SWITCH_A)this.enter('land');return}
  if(this.stage==='dock'){if(this.timeInStage>=SWITCH_B)this.enter('sea');return}
  if(this.stage==='air'){
   // Preserve the existing brake-only approach even if throttle is still held.
   // Leave the map's route guidance, landing, truck, ATV and water pedals untouched.
   this.v=clamp(this.v+(gas&&!brake?7:-.8)*DT-(brake?13:0)*DT,12,30);
   this.steer+=(direction*10-this.steer)*Math.min(1,DT*7);
   this.s=Math.min(-10,this.s+this.v*DT/point('air',this.s).ratio);
   const lim=margin('air',this.s);
   this.offset=clamp(this.offset+this.steer*DT,-lim,lim);
   this.location=point('air',this.s,this.offset);
   for(const ring of rings)if(old<ring.s&&this.s>=ring.s){
    const ok=Math.abs(this.offset-ring.lane)<=3.55;if(ok)this.passes++;
    this.marks.push(ok);this.event(ok?'signal':'miss',{passes:this.passes})
   }
   if(this.s>=-10)this.enter('apron');
   return
  }
  const water=this.stage==='sea';
  if(!water&&!this.land&&this.s>=30){
   this.land=this.branch=this.preferLand;this.event(this.branch);
  }
  if(water&&!this.sea&&this.s>=281){
   const isOpen=this.open;this.divert=this.preferSea==='lock'&&!isOpen;
   this.sea=this.branch=this.divert?'ocean':this.preferSea;this.clamped=this.sea==='lock';this.gate.setEnabled(!this.clamped);
   this.event(this.branch,{permit:this.permit,divert:this.divert})
  }
  const id=this.branch;
  if(!water&&this.atv){
   stepATV(this,gas,brake,direction);
   if(this.s>=239){
    this.s=239;this.dockATV={...this.location,z:-239,s:239,view:atvState(this)};
    this.location=point(id,239);this.enter('dock')
   }
   return
  }
  this.steer+=(direction*(water?5.2:3.7)-this.steer)*Math.min(1,DT*10);
  let next,allowSteer=true;
  if(this.hit){
   const elapsed=this.t-this.hit.at;
   this.v=0;this.steer=0;allowSteer=false;
   next=this.hit.stop-this.hit.recoil*ease((elapsed-.40)/.96);
   if(elapsed>1.36){this.hit=null;this.event('restart')}
  }else{
   const limit=water?(id==='ocean'?18:19):(id==='bank'?14:14.6);
   this.v=clamp(this.v+DT*((gas?(water?11:9):-3)-(brake?20:0)),0,limit);
   next=this.s+this.v*DT/point(id,this.s).ratio
  }
  const max=margin(id,next);
  const lateral=clamp(this.offset+(allowSteer?this.steer*DT:0),-max,max);
  const aim=point(id,next,lateral);
  const raw=this.body.translation(), turn=Y(aim.yaw);
  const vel={x:(aim.x-raw.x)/DT,y:0,z:(aim.z-raw.z)/DT};
  const hit=this.world.castShape(raw,turn,vel,this.shape,.012,DT,true,undefined,undefined,this.collider,this.body,c=>this.refs.has(c.handle));
  if(hit&&!this.hit&&(this.v>0||Math.abs(this.steer)>.1)){
    const o=this.refs.get(hit.collider.handle);
    this.hit={id:o.id,at:this.t,stop:this.s,recoil:Math.min(5.4,this.s-course[id][0])};
    this.strikes++;this.v=this.steer=0;vel.x=vel.z=0;this.event('impact',{object:o.id})
  }
  this.body.setRotation(turn,true);
  this.body.setLinvel({x:vel.x,y:this.body.linvel().y,z:vel.z},true);
  this.world.step();
  const pos=this.body.translation();
  this.s=-pos.z;this.offset=pos.x-axis(id,this.s);
  this.location={...point(id,this.s,this.offset),x:pos.x,y:pos.y-this.lift+(water?0:.003),z:pos.z};
  if(!water&&this.s>=239){this.s=239;this.location=point(id,239);this.enter('dock');return}
  if(water){
   tickIntercept(this,trail);
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival();
   if(catchWindow(this.pursuit,f,player,3.7,2.35)){this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.enter('won')}
   else if(pursuedExit(this.pursuit)||this.s>f.s+3.7||this.s>course[id][1]+.16)this.enter('lost')
  }
 }
 pursuitRead(){return pursuitHint(this.pursuit,{s:this.s,x:this.location.x})}
 snapshot(){
  return {stage:this.stage,intercept:interceptState(this),landVehicle:this.landVehicle,atv:atvState(this),dockATV:this.dockATV,t:+this.t.toFixed(3),s:+this.s.toFixed(3),elapsed:+this.timeInStage.toFixed(3),offset:+this.offset.toFixed(3),v:+this.v.toFixed(3),strikes:this.strikes,passes:this.passes,permit:this.permit,land:this.land,sea:this.sea,divert:this.divert,tagged:this.tagged,open:this.open,location:this.location,events:this.events}
 }
}

