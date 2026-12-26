import {airLateralStep} from './air-lateral-rc14.mjs'
import {chooseRivalCourse} from './rival-water-course.mjs'
import {newSkiHelm,resetSkiHelm,skiHelm} from './ski-helm-rc3.mjs'
import {newPickupControl,resetPickupControl,commandPickup,pickupTurnGate} from './pickup-control-rc1.mjs'
import {runnerBayPath,RUNNER_BAY_LENGTH} from './harbor/runner-bay-path.mjs'
import {QUAY_BODY} from './harbor/quay-wall-r24.mjs'
import {proximityDrive,SEA_SUPPLY,newSeaKit,kitLimit,applyFictionalBrake,readyToRecoverByItems} from './pursuit-presence.mjs'
import {Vector3 as V, CatmullRomCurve3} from 'three'
import {exitDirection,insideBay} from './shore-guide.mjs'
import {quaySkiClearance,sweepQuaySki} from './islands-quay-ski-contact.mjs'
import {berthSkiClearance,sweepBerthSki} from './islands-berth-ski-contact.mjs'
import {pulseGate,seaContact,SEA_PULSE_RANGE,SEA_PULSE_FACING,SEA_CONTACT_RANGE} from './sea-contact.mjs'
import {approach,air,roads,nodes,graph} from '../routes.js'
import {enemyMovingFit,playerMovingFit,predictableAILane} from './moving-pickup-clearance.mjs'
import {arc,side,laneLimits,roadDeckWidth,closedLane,itemAt,obstaclesAhead,clearAILane,recoveryCandidate,activeSection,leftToDock,OBSTACLES,VEHICLES} from './course.mjs'

const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),lerp=(a,b,t)=>a+(b-a)*t
const DT=1/60, SEA_LIMIT=7200, SEA_RANGE=SEA_CONTACT_RANGE, TAU=2*Math.PI
// Rearm once genuinely clear; unlike the starter delay, this is measured progress.
const RESTART_BACKOFF=.42, RIVAL_QUAY_BAY=RUNNER_BAY_LENGTH
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const turn=(a,b,step)=>a+clamp(Math.atan2(Math.sin(b-a),Math.cos(b-a)),-step,step)
const actor=(kind)=>({kind,p:new V(),heading:0,speed:0,lateral:0,alt:0,hp:100,road:null,cursor:0,reverse:false,roll:0})
// Only a genuinely completed land-to-dock handoff can retain its real closed-deck vehicles.
const dockLandActors=(player,enemy)=>[player,enemy].flatMap((a,index)=>{
 const p=a?.p,q=QUAY_BODY;
 if(![1,2].includes(a?.kind)||!p?.isVector3||![p.x,p.y,p.z,a.heading].every(Number.isFinite)||
  p.x<q.x0||p.x>q.x1||p.z<q.z0||p.z>q.z1||Math.abs(p.y-q.y1)>.35)return [];
 return [{index,kind:a.kind,p:p.clone(),heading:a.heading,roll:a.roll??0,pitch:a.pitch??0,speed:0,
  frontSteer:a.frontSteer??0,pickupWheelTravel:a.pickupWheelTravel?.slice(),
  bikeVisual:a.bikeVisual?{...a.bikeVisual}:null}];
});
const AIR_START=approach.getLength(), LOOP=air.getLength()
export const ISLANDS={A:'白塔岛',B:'云脊岛',C:'风轮岛'}
const position=(k,y=3.02)=>new V(nodes[k][0],y,nodes[k][1])
const opposite=(key,node)=>key[0]===node?key[1]:key[0]
export function nearestIsland(point) {
 return Object.keys(ISLANDS).sort((a,b)=>range(point,position(a))-range(point,position(b)))[0]
}
function roadToDock(start){
 const dist={D:0},queue=['D']
 while(queue.length){
  const cur=queue.sort((a,b)=>dist[a]-dist[b]).shift()
  for(const edge of graph[cur]){
   const n=opposite(edge,cur),d=roads[edge].len+dist[cur]
   if(!(n in dist)||d<dist[n]){dist[n]=d;queue.push(n)}
  }
 }
 return graph[start].slice().sort((a,b)=>roads[a].len+dist[opposite(a,start)]-(roads[b].len+dist[opposite(b,start)]))
}
// Aircraft loop order is the authored air survey: south entrance, west, north, east, south.
const airSample=(s)=>s<AIR_START?approach.getPointAt(clamp(s/AIR_START,0,1)):air.getPointAt(((s-AIR_START)%LOOP)/LOOP)
export class Mission {
 constructor({terrain=()=>-1,parking=null,movingAS=true,outerShoalContact=null}={}) {this.terrain=terrain;this.outerShoalContact=outerShoalContact;this.parking=parking;this.movingAS=movingAS;this.reset()}
 reset(){
  this.originalSeaBridge?.clear();
  this.parkedLandVehicles=null;this.parking?.reset();
  this.player=actor(0);this.enemy=actor(0);this.player.arc=0;this.enemy.arc=23
  this.shore=null;this.quayLegacyInside=false;this.skiHelm=newSkiHelm();this.airSideSpeed=0;this.stage='ready';this.resumeAs='';this.bank=0;this.tickNo=0;this.stageTick=0;this.seaTicks=0;this.island='';this.reason='';this.mode='';this.landPick=1;this.circle=0
  this.previous={};this.cooldown=0;this.jam=0;this.signal=0;this.lastShot=null;this.checkpoint=null;this.landStops=false;this.enemyAtDock=false;this.lastOnce='';this.junction=0;this.dockReady=false;this.events=[]
  this.seaKit=newSeaKit();this.recoveryPath=null;this.carried=null;this.taken=new Set();this.scanTicks=0;this.phantomTicks=0;this.stalled=null;this.recoveryHold=0;
  this.safeMarks=[];this.constrainedPass=false;this.brakeHold=0;this.pickupControl=newPickupControl();this.wearContacts=0;this.blockContact='';this.fullNotice='';this.startGrace=0;this.escapeAfterRestart=null;this.restartBlocked=''
  this.counts={soft:0,hard:0,restarted:0,recovered:0,aiStops:0,picked:0,used:0};this.lastRecovery=null
  this.airPose(this.player);this.airPose(this.enemy)
 }
 go(){if(this.stage==='ready')this.setStage('air')}
 setStage(stage){if(this.stage==='land'&&stage==='dock')this.parkedLandVehicles=dockLandActors(this.player,this.enemy);if(this.stage==='air'||stage==='air')this.airSideSpeed=0;if(stage==='land')resetPickupControl(this.pickupControl);this.stage=stage;this.stageTick=0;this.junction=0;this.emit(stage)}
 pause(){if(this.stage==='paused'){this.stage=this.resumeAs;this.previous={}}
  else if(!['ready','won','lost'].includes(this.stage)){if(this.stage==='air')this.airSideSpeed=0;if(this.stage==='land'&&this.player.kind===2)resetPickupControl(this.pickupControl);if(this.stage==='sea')resetSkiHelm(this.skiHelm);this.resumeAs=this.stage;this.stage='paused';this.bank=0;this.previous={}}}
 restart(){this.reset();this.go()}
 retry(){
  if(!this.checkpoint){this.restart();return}
  const {x,z,h,pX,pZ,pH,carry}=this.checkpoint
  this.carried=carry||null
  this.initSea(x,z,h,pX,pZ,pH)
  this.bank=0;this.previous={}
  this.emit('retry')
 }
 emit(type,extra={}){this.events.push({type,...extra})}
 drain(){return this.events.splice(0)}
 step(seconds,input={}){
  if(['ready','paused','lost','won'].includes(this.stage)||!Number.isFinite(seconds)||seconds<=0)return
  this.bank+=Math.min(seconds,.25)
  for(let f=0;this.bank+1e-9>=DT&&f<16;f++){
   this.bank-=DT;this.tickNo++;this.stageTick++;this.cooldown=Math.max(0,this.cooldown-1);this.jam=Math.max(0,this.jam-1)
   this.scanTicks=Math.max(0,this.scanTicks-1);this.phantomTicks=Math.max(0,this.phantomTicks-1);this.startGrace=Math.max(0,this.startGrace-1)
   const edge=(k)=>input[k]&&!this.previous[k]
   if(edge('use')&&['land','sea'].includes(this.stage))this.useItem()
   if(this.stage==='air')this.airTick(input)
   else if(this.stage==='landing')this.landingTick(input,edge)
   else if(this.stage==='land')this.landTick(input,edge)
   else if(this.stage==='dock')this.dockTick()
   else if(this.stage==='sea')this.seaTick(input,edge)
   this.previous={...input}
   if(['won','lost'].includes(this.stage))break
  }
 }
 shoot(input,a,b,within,damage,deadzone=Math.PI){
  if(!input.action||this.cooldown||b.hp===0)return false
  if(pulseGate(a,b,within,deadzone).blocked)return false
  this.cooldown=29;b.hp=Math.max(0,b.hp-damage)
  this.lastShot={from:a.p.clone(),to:b.p.clone(),tick:this.tickNo};this.emit('hit',{hp:b.hp});return true
 }
 speed(a,target,accel=2.65){a.speed+=clamp(target-a.speed,-accel*DT,accel*DT)}
 airPose(a){
  const p=airSample(a.arc),t=airSample(a.arc+.25).sub(p).normalize()
  a.p.set(p.x-t.z*a.lateral,p.y+a.alt,p.z+t.x*a.lateral)
  a.heading=Math.atan2(t.x,t.z)
 }
 airTick(input){
  const p=this.player,b=this.enemy
  const threat=proximityDrive('air',Math.max(0,b.arc-p.arc),{healthy:b.hp>0});
  this.speed(b,threat.desired,threat.accel);this.speed(p,input.brake?4.5:input.gas?12.8:8.1)
  b.arc+=b.speed*DT;p.arc=Math.max(0,p.arc+p.speed*DT)
  const side=airLateralStep(p.lateral,this.airSideSpeed,Number(input.right||0)-Number(input.left||0),DT);
  p.lateral=side.lateral;this.airSideSpeed=side.sideSpeed;
  p.alt=clamp(p.alt+(Number(input.up||0)-Number(input.down||0))*8*DT,-24,31)
  p.roll=lerp(p.roll,side.bank,.12)
  this.airPose(p);this.airPose(b)
  const old=this.circle;this.circle=clamp(Math.floor((b.arc-AIR_START)/LOOP),0,3)
  if(this.circle>old)this.emit('lap',{circle:this.circle})
  this.shoot(input,p,b,46,25,2.28)
  if(b.hp<=0||this.circle>=3)this.startLanding(b.hp<=0?'disabled':'third-loop')
 }
 startLanding(mode){
  const a=this.player,b=this.enemy;
  this.mode=mode;this.landingGap=clamp(range(a.p,b.p),3.4,11);this.island=nearestIsland(b.p)
  const dest=position(this.island)
  const routes=[a,b].map((actor,k)=>{
    const x=dest.x+(k?.9:-.9),z=dest.z
    const sign=actor.p.z<z?1:-1
    const before=new V(x,Math.max(10,this.terrain(x,z-sign*20)+9),z-sign*20)
    const mid=actor.p.clone().lerp(before,.52);mid.y=Math.max(mid.y,this.terrain(mid.x,mid.z)+15,14)
    return new CatmullRomCurve3([actor.p.clone(),mid,before,new V(x,2.85,z)])
  })
  this.landApproach=routes;this.setStage('landing')
 }
 landingTick(input,edge){
  if(edge('select'))this.landPick=this.landPick===1?2:1
  if(input.bike)this.landPick=1
  if(input.truck)this.landPick=2
  const u=clamp(this.stageTick/660,0,1);
  for(const [i,a] of [this.player,this.enemy].entries()){
   const path=this.landApproach[i],v=path.getPointAt(u),t=path.getTangentAt(u)
   a.p.copy(v);a.heading=Math.atan2(t.x,t.z);a.roll*=.95
  }
  if(u>=1&&edge('interact'))this.enterLand()
 }
 startRoad(a,key,node){
  a.road=key;a.reverse=key[1]===node;a.cursor=0;this.roadPose(a);
 }
 enterLand(){
  const target=roadToDock(this.island)[0]
  this.player.kind=this.landPick;this.enemy.kind=2;this.enemy.hp=100
  this.startRoad(this.player,target,this.island);this.startRoad(this.enemy,target,this.island)
  this.enemy.cursor=Math.min(this.landingGap||7,roads[target].len/3);this.enemy.lateral=.50;this.player.lateral=-.45
  this.enemy.speed=2.2;this.player.speed=0;this.roadPose(this.enemy);this.roadPose(this.player)
  this.landStops=false;this.dockReady=false;this.setStage('land')
 }
 roadPose(a){
  const {curve,len}=roads[a.road],d=clamp(a.cursor/len,0,1),u=a.reverse?1-d:d
  const p=curve.getPointAt(u),t=curve.getTangentAt(u).multiplyScalar(a.reverse?-1:1)
  const h=Math.atan2(t.x,t.z),bay=a.quayTravel?runnerBayPath(h,a.quayTravel):null;
  a.p.set(p.x-t.z*a.lateral+(bay?.dx||0),3.052,p.z+t.x*a.lateral+(bay?.dz||0));a.heading=bay?.h??h
 }
 roadEnd(a){return a.road[a.reverse?0:1]}
 roadOptions(a){return roadToDock(this.roadEnd(a)).filter(key=>key!==a.road)}
 roadTick(a,dist,select=0){
  const len=roads[a.road].len
  a.cursor=clamp(a.cursor+dist,0,len);
  if(dist<0){if(!a.cursor)a.speed=0;this.roadPose(a);return false}
  if(a.cursor<len){this.roadPose(a);return false}
  const node=this.roadEnd(a);
  if(node==='D'){
   // The carrier continues across the existing wide concrete apron into its
   // own bay. The player's marked parking point and controls stay at D.
   if(a===this.enemy){
    if(a.quayTravel===undefined)a.quayTravel=0;
    else a.quayTravel=Math.min(RIVAL_QUAY_BAY,a.quayTravel+Math.max(0,dist));
    if(a.quayTravel<RIVAL_QUAY_BAY){this.roadPose(a);return false}
   }
   a.speed=0;this.roadPose(a);return true
  }
  const choices=this.roadOptions(a)
  this.startRoad(a,choices[select%choices.length]||a.road,node)
  return false
 }
 landScanTargets(){return obstaclesAhead(this.player);}
 useItem(){
  const type=this.carried,p=this.player;
  if(!type){this.emit('item-refused',{cause:'empty'});return false}
  if(type==='repair'){
   if(p.hp>=100){this.emit('item-refused',{cause:'full'});return false}
   const from=p.hp;p.hp=Math.min(100,p.hp+36);
   this.emit('item-use',{type,gain:p.hp-from})
  }else if(type==='scan'){
   if(this.stage!=='land'||this.landScanTargets().length===0){this.emit('item-refused',{cause:'no-ahead'});return false}
   this.scanTicks=9*60;this.emit('item-use',{type})
  }else if(type==='phantom'){
   if(this.enemy.hp<=0||this.stage==='land'&&this.enemyAtDock){this.emit('item-refused',{cause:'stopped'});return false}
   this.phantomTicks=330;this.emit('item-use',{type})
  }else return false
  this.carried=null;this.counts.used++;return true
 }
 collectBetween(road,s){
  const p=this.player
  if(road!==p.road)return
  const item=itemAt(p,s,arc(p))
  if(!item||this.taken.has(item.id)){this.fullNotice='';return}
  if(this.carried){
   if(this.fullNotice!==item.id){this.fullNotice=item.id;this.emit('item-refused',{cause:'occupied'})}
   return
  }
  this.carried=item.type;this.taken.add(item.id);this.counts.picked++;this.emit('item-pick',{type:item.type,id:item.id})
 }
 recordSafe(){
  const p=this.player,at=arc(p),last=this.safeMarks.at(-1)
  if(!p.road||closedLane(p,at,at,p.lateral,.24))return
  if(last&&last.road===p.road&&last.reverse===p.reverse&&Math.abs(last.cursor-p.cursor)<.53)return
  this.safeMarks.push({road:p.road,cursor:p.cursor,reverse:p.reverse,lateral:p.lateral});
  if(this.safeMarks.length>196)this.safeMarks.shift()
 }
 recoverLand(){
  const p=this.player,b=this.enemy,safe=recoveryCandidate(p,b,this.safeMarks);
  if(!safe){this.emit('recovery-refused');return false}
  const from=leftToDock(p.road,arc(p)),aheadLimit=leftToDock(b.road,arc(b));
  const safeLeft=leftToDock(safe.road,arc(safe));
  this.lastRecovery={from,enemy:aheadLimit,to:safeLeft,road:p.road};
  p.cursor=safe.cursor;p.lateral=safe.lateral;p.speed=0;p.roll=0;resetPickupControl(this.pickupControl);this.stalled=null;this.startGrace=14;this.blockContact='';this.escapeAfterRestart=null;this.restartBlocked='';
  this.counts.recovered++;this.roadPose(p);this.emit('recovered');return true
 }
 driveLand(input,edge){
  const p=this.player,oldRoad=p.road,oldS=arc(p),lastRoll=p.roll;this.constrainedPass=false;this.restartBlocked='';
  const stalledAtStart=!!this.stalled;
  if(input.resetHold&&(this.stalled||closedLane(p,oldS,oldS,p.lateral,.11))){
   this.recoveryHold++;
   if(this.recoveryHold===72&&this.recoverLand())return false;
  }else this.recoveryHold=0
  if(this.stalled){
   p.speed=0
   if(edge('interact')){
    const o=p.kind===2&&OBSTACLES.find(v=>v.id===this.stalled&&v.road===p.road);
    this.escapeAfterRestart=o?{o,at:oldS,dir:(p.impactDirection||1)*(p.reverse?-1:1)}:null;
    this.stalled=null;resetPickupControl(this.pickupControl);this.startGrace=12;this.counts.restarted++;this.emit('restarted')
   }
   return false
  }
  if(!stalledAtStart&&edge('reverse')&&p.road){
   const refused=p.kind===2?pickupTurnGate(p.speed,input.gas):null;
   if(refused)this.emit('pickup-turn-refused',{cause:refused});
   else{
    p.reverse=!p.reverse;p.cursor=roads[p.road].len-p.cursor;p.lateral=-p.lateral;this.junction=0;this.dockReady=false;p.speed=0;resetPickupControl(this.pickupControl,!!input.brake&&!input.gas)
    if(p.kind===2)this.emit('pickup-turned');
   }
  }
  const cap=(p.kind===1?2.88:2.56)*(p.hp<45?.68+.32*p.hp/45:1)
  const steer=Number(input.right||0)-Number(input.left||0),pickup=p.kind===2;
  let sideRate=steer*.98;
  if(pickup){
   const cmd=commandPickup(this.pickupControl,{speed:p.speed,cap,gas:input.gas,brake:input.brake,steer,dt:DT,startLocked:!!this.startGrace,escape:!!this.escapeAfterRestart});
   p.speed=cmd.speed;sideRate=cmd.sideRate
  }else{
   this.brakeHold=input.brake&&p.speed<.025?this.brakeHold+1:0;
   const target=this.startGrace?0:input.brake?(this.brakeHold>20?-.92:0):input.gas?cap:0;
   this.speed(p,target,input.brake?3.72:2.65)
  }
  const d=p.speed*DT,nextCursor=clamp(p.cursor+d,0,roads[p.road].len),nS=arc(p,nextCursor)
  const base=arc(p),{lo,hi}=laneLimits(p,nS),lastLat=p.lateral
  p.lateral=clamp(p.lateral+sideRate*DT,lo,hi)
  const load=pickup?clamp((p.lateral-lastLat)/DT,-1,1)*Math.min(1,Math.abs(p.speed)/1.03):steer;
  p.roll=p.roll+(load*(pickup?.057:.125)-p.roll)*.105
  const hit=closedLane(p,base,nS,p.lateral),away=hit&&Math.abs(nS-hit.s)>Math.abs(base-hit.s)+.00001
  const escape=this.escapeAfterRestart;
  if(escape){
   const {o,at,dir}=escape;
   if(p.road!==o.road||(base-at)*dir<=-RESTART_BACKOFF){
    this.escapeAfterRestart=null;
   }else if(!away&&(nS-base)*dir>0&&(hit===o||
      // R15 can clip a requested side-step. Don't advance if it might leave
      // the pickup on the original obstructed line before that solve runs.
      p.lateral!==lastLat&&closedLane(p,base,nS,lastLat)===o)){

    // Stop at the original swept obstacle, not at an invisible new boundary.
    // Because no longitudinal motion was accepted, there is no second impact.
    // Leave lateral motion and the other travel direction available.
    p.speed=0;
    this.restartBlocked=d>0?'brake':'gas';
   }
  }
  if(!hit){this.blockContact=''}
  if(!this.restartBlocked&&hit&&(!away||Math.abs(p.lateral-lastLat)>.0001&&d===0)){
   const center=Math.abs(side(p)-hit.lane)
   if(center<=hit.halfWidth*.96&&Math.abs(p.speed)>.12){
    this.blockContact=hit.id;this.stalled=hit.id;p.impactDirection=Math.sign(d)||1;
    p.lateral=lastLat;p.speed=0;p.roll=0;resetPickupControl(this.pickupControl);p.hp=Math.max(1,p.hp-31);
    this.counts.hard++;this.roadPose(p);this.emit('hard-hit',{id:hit.id,label:hit.label,hp:p.hp});return false
   }
   if(this.blockContact!==hit.id&&Math.abs(p.speed)>.08){
    this.blockContact=hit.id;p.hp=Math.max(1,p.hp-12);p.speed*=.49;this.counts.soft++
    this.emit('soft-hit',{id:hit.id,label:hit.label,hp:p.hp})
   }
  }
  if(this.movingAS&&this.parking?.clearance&&!this.landStops){
   const wish={cursor:clamp(p.cursor+p.speed*DT,0,roads[p.road].len),lat:p.lateral,roll:p.roll};
   const clip=playerMovingFit(p,this.enemy,{cursor:p.cursor,lat:lastLat,roll:lastRoll},wish,(cursor,lateral,roll)=>this.movingPose(p,cursor,lateral,roll),(a,b)=>this.parking.clearance(a,b));
   if(clip){p.speed=(clip.cursor-p.cursor)/DT;p.lateral=clip.lat;p.roll=clip.roll;
    this.constrainedPass=Math.abs(clip.cursor-wish.cursor)>.00014||Math.abs(clip.lat-wish.lat)>.00014}
  }
  if(this.escapeAfterRestart===escape&&escape&&
    Math.abs(side(p)-escape.o.lane)>=VEHICLES[p.kind].w+escape.o.halfWidth)this.escapeAfterRestart=null;
  const reached=this.roadTick(p,p.speed*DT,this.junction);
  if(p.road!==oldRoad){this.junction=0;resetPickupControl(this.pickupControl,!!input.brake&&!input.gas);}
  this.collectBetween(oldRoad,oldS);this.recordSafe();
  return reached
 }
 movingPose(a,cursor,lateral,roll){
  const v={...a,cursor,lateral,roll,p:new V()};
  this.roadPose(v);return v
 }
 driveEnemyLand(){
  const b=this.enemy,base=arc(b),lastLat=b.lateral;
  const oldTarget=clearAILane(b),{lo,hi}=laneLimits(b,base)
  const target=this.movingAS&&this.parking?.clearance?predictableAILane(this.player,b,oldTarget):oldTarget
  if(!b.rivalJoin)b.lateral=clamp(b.lateral+clamp(target-b.lateral,-1.09*DT,1.09*DT),lo,hi);
  // Track real remaining travel on the authored road graph as well as
  // adjoining paved branches. The pursuit moves the rival, never clips
  // a player's clear lane or pretends overlapping footprints are apart.
  const p=this.player,ownLeft=leftToDock(p.road,arc(p)),joinedLeft=this.rivalJoinLeft?.(b),theirLeft=joinedLeft??leftToDock(b.road,base);
  const gap=joinedLeft==null&&p.road===b.road&&p.reverse===b.reverse?b.cursor-p.cursor:
   Math.min(ownLeft-theirLeft,range(p.p,b.p));
  const pace=proximityDrive('land',gap,{healthy:b.hp>0,released:this.jam>0||this.phantomTicks>0});
  const park=b.road==='PD'&&roads.PD.len-b.cursor<7;
  const remaining=roads.PD.len-b.cursor+RIVAL_QUAY_BAY-(b.quayTravel||0);
  const desired=this.jam||this.phantomTicks?1.48:pace.desired;
  this.speed(b,park?Math.min(desired,Math.max(.58,Math.sqrt(Math.max(0,remaining)*3.4))):desired,pace.accel);
 
  const travel=b.speed*DT,hit=!b.rivalJoin&&closedLane(b,base,arc(b,b.cursor+travel),b.lateral);
  if(hit&&Math.abs(arc(b,b.cursor+travel)-hit.s)<=Math.abs(base-hit.s)){
   if(b.speed>.08&&!b.brakedObstacle)this.counts.aiStops++;
   b.brakedObstacle=true;b.speed=0;
   if(this.movingAS&&this.parking?.clearance){
    const clip=enemyMovingFit(this.player,b,{cursor:b.cursor,lat:lastLat,roll:b.roll},{cursor:b.cursor,lat:b.lateral,roll:b.roll},(cursor,lateral,roll)=>this.movingPose(b,cursor,lateral,roll),(a,b)=>this.parking.clearance(a,b));
    if(clip)b.lateral=clip.lat;
   }
   this.roadPose(b);return false
  }
  b.brakedObstacle=false;
  if(this.movingAS&&this.parking?.clearance){
   const desire={cursor:clamp(b.cursor+travel,0,roads[b.road].len),lat:b.lateral,roll:b.roll};
   const clip=enemyMovingFit(this.player,b,{cursor:b.cursor,lat:lastLat,roll:b.roll},desire,(cursor,lateral,roll)=>this.movingPose(b,cursor,lateral,roll),(a,b)=>this.parking.clearance(a,b));
   if(clip){b.speed=(clip.cursor-b.cursor)/DT;b.lateral=clip.lat;return this.roadTick(b,b.speed*DT)}
  }
  return this.roadTick(b,travel);
 }
 landTick(input,edge){
  const p=this.player,b=this.enemy;
  if(edge('jam')&&!this.signal){this.signal=1;this.jam=360;this.emit('jam')}
  const options=this.roadOptions(p)
  if(edge('select')&&options.length>1)this.junction=(this.junction+1)%options.length
  const parkingFrom=this.parking?.before(this);
  this.dockReady=this.driveLand(input,edge)
  let arrived=false
  if(!this.landStops){
   arrived=this.driveEnemyLand()
   this.shoot(input,p,b,7.9,25,2.25)
   if(b.hp<=0){this.landStops=true;b.speed=0;this.emit('stopped')}
  }
  const acceptRecovery=this.landStops&&range(p.p,b.p)<=1.04
  if(parkingFrom)this.parking.after(this,parkingFrom)
  if(this.landStops){if(acceptRecovery){this.reason='land-recovery';this.parking?.complete(this);this.setStage('won')}return}
  if(arrived&&this.jam===0){this.enemyAtDock=true;this.emitOnce('enemy-at-dock')}
  if(this.enemyAtDock&&this.dockReady&&edge('interact'))this.setStage('dock')
 }
 emitOnce(type){if(this.lastOnce!==type){this.lastOnce=type;this.emit(type)}}
 dockTick(){
  if(this.stageTick>=6*60)this.initSea(754,446,0,749,444,0)
 }
 initSea(x,z,h,pX,pZ,pH){
  this.originalSeaBridge?.clear();
  this.checkpoint={x,z,h,pX,pZ,pH,carry:this.carried};this.setStage('sea')
  this.scanTicks=0;this.phantomTicks=0;this.seaKit=newSeaKit();this.recoveryPath=null;
  this.shore=null;
  // An older caller can supply an already invalid sea start (inside the
  // previously unregistered solid). Preserve that attempt's original
  // ability to leave; once clear, it can never enter again. All authored
  // ordinary practice/transfer/retry starts are outside this body.
  this.quayLegacyInside=quaySkiClearance(pX,pZ,pH)<-.001;
  resetSkiHelm(this.skiHelm);this.seaTicks=0;this.cooldown=0;this.lastShot=null;this.recover=0
  for(const [a,X,Z,H] of [[this.enemy,x,z,h],[this.player,pX,pZ,pH]]){
   a.kind=5;a.hp=100;a.p.set(X,.12,Z);a.heading=H;a.speed=0;a.roll=0;
  }
 }
 water(x,z){return insideBay(x,z)&&this.terrain(x,z)<-.018}
 driveBoat(a){
  let x=a.p.x+Math.sin(a.heading)*a.speed*DT,z=a.p.z+Math.cos(a.heading)*a.speed*DT
  if(this.water(x,z)){a.p.x=x;a.p.z=z;return true}
  a.speed=0;return false
 }
 // Practice and pursuit use the same actual player helm, drag and shoreline contact.
 stepPlayerSki(input){
  const p=this.player;this.seaTicks++
  const from={x:p.p.x,z:p.p.z,h:p.heading},roll0=p.roll;
  const steer=Number(input.right||0)-Number(input.left||0)
  const helm=skiHelm(this.skiHelm,{steer,speed:p.speed,escaping:!!this.shore,dt:DT});
  p.heading-=helm.yaw*DT;
  p.roll=lerp(p.roll,helm.load,.1);
  // Releasing propulsion leaves momentum on the water. Only the deliberate
  // brake gets the original quick stop, including when throttle is also held.
  const waterDrag=.95+.31*p.speed;
  this.speed(p,input.brake?0:input.gas?3.55:0,input.brake||input.gas?4.5:waterDrag)
  const attempted=p.speed*DT;
  const to={x:from.x+Math.sin(p.heading)*attempted,z:from.z+Math.cos(p.heading)*attempted,h:p.heading};
  // Preserve original sea/terrain rejection. Only the proven original
  // quay body and actual wooden berth posts add whole-hull sweeps; the
  // rival and open-water progression keep the original drivetrain.
  const valid=this.water(to.x,to.z);
  if(!valid){to.x=from.x;to.z=from.z;}
  if(this.quayLegacyInside&&quaySkiClearance(from.x,from.z,from.h)>=.003)this.quayLegacyInside=false;
  const quayFraction=this.quayLegacyInside?1:sweepQuaySki(from,to);
  const berthFraction=sweepBerthSki(from,to),shoalFraction=this.outerShoalContact?.sweep(from,to)??1,
   fraction=Math.min(quayFraction,berthFraction,shoalFraction);
  const obstruction=shoalFraction<=Math.min(berthFraction,quayFraction)?'dry-shore':berthFraction<quayFraction?'berth':'quay';
  if(fraction<1){
   p.p.x=from.x+(to.x-from.x)*fraction;p.p.z=from.z+(to.z-from.z)*fraction;
   p.heading=from.h+(to.h-from.h)*fraction;p.roll=lerp(roll0,p.roll,fraction);p.speed=0;
   if(this.shore?.cause!==obstruction)this.shore={x:p.p.x,z:p.p.z,cause:obstruction,turn:'search',prefer:steer>0?'right':'left',due:0};
  }else if(!this.driveBoat(p)&&attempted>0&&!this.shore){
   const {x,z}=p.p,cause=insideBay(x+Math.sin(p.heading)*attempted,z+Math.cos(p.heading)*attempted)?'shoal':'edge';
   this.shore={x,z,cause,turn:'search',prefer:steer>0?'right':'left',due:0};
  }
  const shore=this.shore;
  if(shore){
   const dx=p.p.x-shore.x,dz=p.p.z-shore.z;
   if(dx*dx+dz*dz>=.44*.44)this.shore=null;
   else if(this.seaTicks>=shore.due){
    shore.turn=shore.cause==='dry-shore'&&this.outerShoalContact?
     this.outerShoalContact.recoveryTurn((x,z)=>this.water(x,z),p.p.x,p.p.z,p.heading,shore.prefer):
     exitDirection((x,z,h)=>this.water(x,z)&&
      ((shore.cause!=='quay'&&shore.cause!=='berth')||(quaySkiClearance(x,z,h)>=.001&&berthSkiClearance(x,z,h)>=.001)),
      p.p.x,p.p.z,p.heading,shore.prefer);
    if(shore.turn==='left'||shore.turn==='right')shore.prefer=shore.turn;
    shore.due=this.seaTicks+8;
   }
  }
 }
 setOriginalSeaBridge(bridge){this.originalSeaBridge?.clear();this.originalSeaBridge=bridge||null;}
 seaTick(input,edge=k=>input[k]&&!this.previous[k]){
  const bridge=this.originalSeaBridge;
  if(bridge?.impact){
   if(bridge.coast(this)){this.recoveryPath=bridge.impact.method;this.reason='sea-recovery';this.setStage('won');}
   return
  }
  const before=bridge?.sample(this);
  this.stepPlayerSki(input);
  const p=this.player,b=this.enemy;
  if(!this.seaKit.picked&&range(p.p,SEA_SUPPLY)<=SEA_SUPPLY.radius&&this.water(SEA_SUPPLY.x,SEA_SUPPLY.z)){
   this.seaKit={...this.seaKit,picked:true,charges:kitLimit.size};
   this.counts.picked++;this.emit('marine-kit-pick',{charges:kitLimit.size});
  }
  const separation=range(p.p,b.p);
  if(edge('jam')){
   const fired=applyFictionalBrake(this.seaKit,{hp:b.hp,gap:separation},this.seaTicks);
   if(fired.spent){
    this.seaKit=fired.state;this.counts.used++;
    this.emit('marine-kit-use',{uses:this.seaKit.uses,charges:this.seaKit.charges,until:this.seaKit.slowUntil});
   }else this.emit('marine-kit-refused',{cause:!b.hp?'stopped':!this.seaKit.charges?'empty':separation>kitLimit.range?'range':'cooldown'});
  }
  const viaItems=readyToRecoverByItems(this.seaKit,this.seaTicks);
  const kitActive=this.seaTicks<this.seaKit.slowUntil;
  const pressed=!!input.action&&!this.previous.action;let refused=null
  if(b.hp>0){
   const pace=proximityDrive('sea',separation,{healthy:true,released:viaItems,
    slowRate:viaItems?.29:kitActive?.68:this.phantomTicks?1.72/2.33:1});
   this.speed(b,pace.desired,pace.accel);
   const clock=this.seaTicks*DT
   // Steer toward navigable open water, changing course over time. No player checkpoints or finish line.
   const goalX=863+121*Math.sin(clock*.056),goalZ=491+47*Math.sin(clock*.059)
   const courseHeading=heading(b.p,{x:goalX,z:goalZ});
   const away=heading(p.p,b.p);
   const turnOut=pace.response*pace.response*Math.PI;
   const wanted=turn(courseHeading,away,turnOut),avoid=[0,-.50,.50,-1.03,1.03,-1.57,1.57,-2.1,2.1,Math.PI];
   const options=avoid.map(d=>wanted+d);
   const retreat=pace.response>.51;
   let safe,score=-Infinity;const eligible=[];
   for(const h of options){
    const sx=Math.sin(h),cz=Math.cos(h);
    if(!this.water(b.p.x+sx*3,b.p.z+cz*3)||retreat&&!this.water(b.p.x+sx*1.5,b.p.z+cz*1.5))continue;
    if(!retreat){safe??=h;eligible.push({h,rank:0});continue}
    const radial=(b.p.x-p.p.x)*sx+(b.p.z-p.p.z)*cz;
    const rank=radial/Math.max(.3,separation)-.12*Math.abs(Math.atan2(Math.sin(h-b.heading),Math.cos(h-b.heading)));
    eligible.push({h,rank});if(rank>score){score=rank;safe=h}
   }
   const rate=2.3+(retreat?.83:0);
   if(retreat)eligible.sort((a,b)=>b.rank-a.rank);
   // The dry island is the same actual high/low mesh already used by
   // the player. Preview the rival's own hull at each real turn pose, and
   // constrain only a truly blocked next movement. No route reposition.
   const shoal=this.outerShoalContact?.rivalSweep?this.outerShoalContact:null;
   const navigable=(x,z,h)=>this.water(x,z)&&(!shoal||shoal.rivalClearance(x,z,h)>=.003);
   const course=chooseRivalCourse(navigable,b.p.x,b.p.z,b.heading,safe,
    eligible.map(c=>c.h),b.speed,rate,DT);
   const nextHeading=turn(b.heading,course,rate*DT),from={x:b.p.x,z:b.p.z,h:b.heading};
   const to={x:from.x+Math.sin(nextHeading)*b.speed*DT,z:from.z+Math.cos(nextHeading)*b.speed*DT,h:nextHeading};
   // Do not let a sweep permit a centre step rejected by the old chart.
   if(shoal&&!this.water(to.x,to.z)){to.x=from.x;to.z=from.z;}
   const clear=shoal?.rivalSweep(from,to)??1;
   if(clear<1){
    b.p.x=from.x+(to.x-from.x)*clear;b.p.z=from.z+(to.z-from.z)*clear;
    b.heading=from.h+(to.h-from.h)*clear;b.speed=0;
   }else{
    b.heading=nextHeading;
    if(!this.driveBoat(b)){
     const stopped={x:b.p.x,z:b.p.z,h:b.heading},turnOnly={...stopped,h:b.heading+.1};
     b.heading+=.1*(shoal?.rivalSweep(stopped,turnOnly)??1);
    }
   }
   if(!this.shoot(input,p,b,SEA_PULSE_RANGE,25,SEA_PULSE_FACING)&&pressed)refused=seaContact(p,b,this.cooldown).state
  }else if(pressed)refused='recovery'
  if(b.hp===0)b.speed=0;
  const recovery=b.hp===0?'durability':viaItems?'item':null;
  if(bridge&&bridge.update(this,before,recovery)){
   this.emit('physical-recovery-contact',{path:recovery});
   return
  }
  if(!bridge&&recovery&&range(p.p,b.p)<=SEA_RANGE){this.recoveryPath=recovery;this.reason='sea-recovery';this.setStage('won');return}
  if(refused&&refused!=='ready'&&refused!=='returned')this.emit('sea-pulse-refused',{cause:refused})
  if(this.seaTicks===5400)this.emit('fuel-warning')
  if(this.seaTicks===6600)this.emit('rescue-warning')
  if(this.seaTicks>=SEA_LIMIT){p.speed=b.speed=0;this.reason='fuel';this.setStage('lost')}
 }
 snapshot(){
  const a=this.player,b=this.enemy;
  const put=v=>({kind:v.kind,x:v.p.x,y:v.p.y,z:v.p.z,h:v.heading,hp:v.hp,speed:v.speed,
   road:v.road,cursor:v.cursor,reverse:v.reverse,lateral:v.lateral,roll:v.roll})
  return {stage:this.stage,stageTick:this.stageTick,tick:this.tickNo,island:this.island,mode:this.mode,
    circle:this.circle,landPick:this.landPick,seaTicks:this.seaTicks,left:(SEA_LIMIT-this.seaTicks)/60,
    gap:range(a.p,b.p)*20,enemyAtDock:!!this.enemyAtDock,dockReady:this.dockReady,jam:this.jam,signal:this.signal,
    reason:this.reason,retry:!!this.checkpoint,shore:this.stage==='sea'&&this.shore?{cause:this.shore.cause,turn:this.shore.turn}:null,player:put(a),enemy:put(b),fork:this.stage==='land'?this.roadOptions(a):[],
    junction:this.junction,inventory:this.carried,taken:[...this.taken],scanTicks:this.scanTicks,phantomTicks:this.phantomTicks,
    seaKit:{...this.seaKit,active:this.seaTicks<this.seaKit.slowUntil,ready:readyToRecoverByItems(this.seaKit,this.seaTicks)},
    recoveryPath:this.recoveryPath,
    section:this.stage==='land'?activeSection(a.road,arc(a)):null,movingPass:this.stage==='land'&&this.constrainedPass,
    deck:this.stage==='land'?roadDeckWidth(a.road,arc(a)):null,
    ahead:this.stage==='land'&&this.scanTicks?this.landScanTargets():[],stalled:this.stalled,hold:this.recoveryHold,restartBlocked:this.stage==='land'?this.restartBlocked:'',
    ...(this.parking?{parking:this.parking.status()}:{}),counts:{...this.counts},lastRecovery:this.lastRecovery?{...this.lastRecovery}:null}
 }
}
export {SEA_LIMIT, SEA_RANGE, AIR_START, LOOP, roadToDock}
