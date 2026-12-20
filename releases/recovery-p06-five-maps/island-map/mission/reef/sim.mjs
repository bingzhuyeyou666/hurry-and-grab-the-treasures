import {beginPursuit,fleetPose,advancePursuit,catchWindow,pursuedExit,pursuitHint} from '../maps/sea-pursuit.mjs'
import R from '@dimforge/rapier3d-compat'
import {Quaternion,Euler} from 'three'
import {DT,LIMIT,V,SWITCH_A,SWITCH_B,clamp,ease,axis,surface,point,margin,deck,bedTriangles,solids,route,rings,target,advisory,wet,tide,keel,minDraft,pockets,landCommit,seaCommit,airCommit,crossovers} from './routes.mjs'
const q=(y,p=0)=>{const a=new Quaternion().setFromEuler(new Euler(p,y,0,'YXZ'));return {x:a.x,y:a.y,z:a.z,w:a.w}}
let ready;
export function initPhysics(){return ready??=(R.init().then(()=>R.version()))}
export class Race{
 constructor(){
  const w=this.world=new R.World({x:0,y:-9.81,z:0});w.timestep=DT;w.maxCcdSubsteps=4;
  const mesh=(tri,skin)=>w.createCollider(R.ColliderDesc.trimesh(tri.position,tri.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0).setContactSkin(skin));
  this.floor=mesh(deck(),.0013);this.seabed=mesh(bedTriangles(),.001);
  this.refs=new Map;
  for(const f of solids){
   const {center:p,half:h}=f,c=w.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(p.x,p.y,p.z).setRotation(q(f.yaw,f.pitch)));
   this.refs.set(c.handle,f)
  }
  this.reset()
 }
 rival(){return fleetPose(this.pursuit,target(this.t,this.token))}
 reset(){
  this.pursuit=null;this.recoveryPath=null;
  this.unload();this.stage='air';this.branch='airReef';this.preferAir='airReef';this.airline=null;
  this.t=this.ticks=this.d=0;this.s=route.airReef[0];this.v=21;this.offset=this.steer=this.vertical=this.height=0;this.timeInStage=0;
  this.hit=null;this.strikes=this.groundings=this.passes=this.skid=this.sandLoad=0;this.marks=[];this.events=[];this.preferLand='bridge';this.preferSea='outer';
  this.land=this.sea=this.divert=this.esc=null;this.depth=3.0;this.waterline=0;this.tagged=false;this.location=point(this.branch,this.s)
 }
 free(){if(this.world){this.unload();this.world.free();this.world=null}}
 unload(){if(this.world&&this.body)this.world.removeRigidBody(this.body);this.body=this.collider=null}
 event(id,args={}){this.events.push({id,t:+this.t.toFixed(3),s:+this.s.toFixed(2),...args})}
 choose(x){
  if(this.stage==='air'&&!this.airline){this.preferAir=x===1?'airReef':'airCape';return}
  if(this.stage==='air'||this.stage==='apron'||this.stage==='land'&&!this.land){this.preferLand=x===1?'sand':'bridge';return}
  if(this.stage==='land'&&this.branch==='sand'){
   if(x===1){this.esc=null;return}
   if(this.esc!==null)return;
   const n=crossovers.findIndex(([a,b])=>a>=this.s+.48);
   this.esc=n>=0?n:3;this.event('escapeQueued',{ramp:n>=0?n:3});
   return
  }
  if(this.stage==='dock'||this.stage==='sea'&&!this.sea)this.preferSea=x===1?'reef':'outer';
 }
 get done(){return this.stage==='won'||this.stage==='lost'}
 deploy(sea){
  this.unload();
  const [x,y,z]=sea?[.463,.49,1.135]:[.541,.472,1.175],u=this.location;
  this.lift=sea?.315:y;const w=this.world;
  this.body=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(u.x,u.y+this.lift+.006,u.z).lockRotations().enabledTranslations(true,!sea,true).setGravityScale(sea?0:1).setCanSleep(false).setCcdEnabled(true));
  this.shape=new R.Cuboid(x,y,z);
  this.collider=w.createCollider(R.ColliderDesc.cuboid(x,y,z).setFriction(0).setRestitution(0),this.body);
  w.step()
 }
 enter(stage){
  this.stage=stage;this.timeInStage=0;this.event(stage);this.unload();
  if(this.done){this.v=0;return}
  this.v=this.offset=this.steer=this.height=this.vertical=0;this.hit=null;
  if(stage==='land'||stage==='sea'){
   const sea=stage==='sea';
   this.branch=sea?this.preferSea:this.preferLand;this.s=sea?226:0;this.d=0;this.location=point(this.branch,this.s);this.deploy(sea);if(sea)this.pursuit=beginPursuit('reef',target(this.t,this.token))
  }
 }
 get caution(){return advisory(this.branch,this.s,this.t)}
 get wetness(){return this.stage==='land'&&this.branch==='sand'?wet(this.s,this.t):0}
 step(input={}){
  if(this.done)return;
  const gas=!!input.gas,brake=!!input.brake,dir=(+!!input.right)-(+!!input.left),old=this.s;
  this.t=++this.ticks*DT;this.timeInStage+=DT;
  if(this.t>=LIMIT){this.enter('lost');return}
  if(this.stage==='apron'){if(this.timeInStage>=SWITCH_A)this.enter('land');return}
  if(this.stage==='dock'){if(this.timeInStage>=SWITCH_B)this.enter('sea');return}
  if(this.stage==='air'){
   if(!this.airline&&this.s>=airCommit){this.airline=this.branch=this.preferAir;this.event(this.branch)}
   this.v=clamp(this.v+(gas?9:-.69)*DT-(brake?12:0)*DT,14,32);
   this.steer+=(dir*9.8-this.steer)*DT*7;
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
  if(sea){
   const player={s:this.s,x:this.location.x};
   advancePursuit(this.pursuit,{player,real:target(this.t,this.token),input,step:DT,notify:(id,a)=>this.event(id,a)});
   const f=this.rival(),dz=f.s-this.s;
   if(catchWindow(this.pursuit,f,player,3.8,2.5)){this.recoveryPath=f.hp===0?'durability':'item';this.tagged=true;this.enter('won')}
   else if(pursuedExit(this.pursuit)||dz< -3.8||this.s>route[id][1]+.15)this.enter('lost')
  }
 }
 pursuitRead(){return pursuitHint(this.pursuit,{s:this.s,x:this.location.x})}
 snapshot(){
  return {stage:this.stage,t:+this.t.toFixed(3),s:+this.s.toFixed(3),d:+this.d.toFixed(3),elapsed:+this.timeInStage.toFixed(3),
   branch:this.branch,airline:this.airline,land:this.land,sea:this.sea,divert:this.divert,queued:this.esc,tagged:this.tagged,
   passes:this.passes,v:+this.v.toFixed(3),offset:+this.offset.toFixed(3),caution:this.caution,
   depth:+this.depth.toFixed(3),waterline:+this.waterline.toFixed(3),wet:this.wetness,skid:+this.skid.toFixed(3),
   strikes:this.strikes,groundings:this.groundings,location:this.location,events:this.events}
 }
}

