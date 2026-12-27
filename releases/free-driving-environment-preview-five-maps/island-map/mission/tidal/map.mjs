import {atvRearSeat,atvRearSpeed} from './atv-rear-view.mjs';
import {trueSkiRearSeat,trueSkiRearSpeed} from './true-ski-rear-view.mjs';
import {rearCheckAvailable} from '../truck-view.mjs';
import {airBoostText} from '../arcade-air-boost.mjs'
import {tidalPickupPracticeRearCheck} from '../truck-view.mjs'
import {boatBearingFromBow,boatTurnHint} from '../hub/handling-guide.mjs'
import {atvDockAdvice} from './atv-dock-feedback.mjs'
import {tidalLandNavigation,tidalLandText} from './land-navigation.mjs'
import {recoveredTidalLocation} from './tidal-water-collision.mjs'
import {tenderGuide,tenderText} from './tender-guidance.mjs'
import {outerMouthCue,outerMouthText} from './outer-mouth-guidance.mjs'
import {interceptState} from './intercept.mjs'
import {interceptHelm,interceptHelmText} from './intercept-helm.mjs'
import {buildWorld} from './art.mjs'
import {assemble,tidalRecoveryGroundSpeed} from './fleet.mjs'
import {tidalOrdinaryBoatGroundSpeed} from './tidal-ski-motion.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,TIDE,stageName,label,target,clamp,rings} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {ATV,PICKUP,TRAITS,GATE_S,SLOT_X,TRIAL_DETOUR_X} from './atv-course.mjs'
// Only the optional real pickup and only its actual contact with the parked
// player's aircraft. No phase, pose, force or collision permission is set here.
function rearAirframeTouchedByPickup(r){
 const q=r.pickupPose;
 if(r.stage!=='land'||!r.formalRigidTruck||
    !q?.hits.some(h=>h.id==='parked-player-airframe'&&h.contactPoints>0)||
    q.hits.some(h=>h.id!=='parked-player-airframe'&&h.impulse>1e-5))return false;
 let rear=false,front=false;
 for(const cell of r.parkedBodies??[]){
  r.world.contactPairsWith(cell,other=>{
   const body=other.parent(),p=body?.translation();
   if(!body?.isDynamic()||!p||Math.hypot(p.x-q.pos.x,p.y-q.pos.y,p.z-q.pos.z)>.001)return;
   const contact=other.contactCollider(cell,.0022);
   if(!contact||contact.distance>.0022)return;
   const a=contact.point1,f=q.forward;
   const along=(a.x-q.pos.x)*f.x+(a.y-q.pos.y)*f.y+(a.z-q.pos.z)*f.z;
   if(along<-.55)rear=true;
   if(along>.43)front=true;
  });
 }
 return rear&&!front;
}
// A practice impact is not a permanent obstacle. Classify the present
// resolved hull contact, not the last strike or the reverse command.
function practiceSkiObstruction(r){
 const q=r.skiPose,hull=r.practiceSki?.hull;
 if(!hull||!q?.contacts.some(s=>s.kind==='actual-pose'&&s.points>0))return null;
 const f=q.forward,len=Math.hypot(f.x,f.z),directions=new Set();
 if(len<.5)return null;
 r.world.contactPairsWith(hull,other=>{
  if(!r.refs.has(other.handle))return;
  const c=hull.contactCollider(other,.003);
  if(!c||c.distance>.003)return;
  const n=c.normal1,p=c.point1;
  const normal=(f.x*n.x+f.z*n.z)/len,end=(f.x*(p.x-q.pos.x)+f.z*(p.z-q.pos.z))/len;
  // Purely vertical slopes, broadside and opposed simultaneous contacts
  // do not tell the player which way is clear.
  if(Math.abs(n.y)>.52)directions.add('unclear');
  else if(normal<-.58&&end<-.46)directions.add('stern');
  else if(normal>.58&&end>.46)directions.add('bow');
  else directions.add('unclear');
 });
 if(!directions.size)return null;
 if(q.wetCells>0&&q.jetWater<.0001)return 'no-jet';
 return directions.size===1?directions.values().next().value:'unclear';
}
import {atvGateLessonCue} from './atv-gate-lesson.mjs';
import {skiControlLessonCue} from './ski-control-lesson.mjs';
export const tidal=Object.freeze({
 id:'tidal-port',physicalSkiPractice:()=>({...tidal,practiceMode:'physical-ski',describe:physicalSkiCopy}),skiControlPractice:()=>({...tidal,practiceMode:'physical-ski',skiControlLesson:true,describe:physicalSkiCopy}),physicalPickupPractice:()=>({...tidal,practiceMode:'physical-pickup',describe:physicalPickupCopy,rearHold:true,rearCheck:tidalPickupPracticeRearCheck}),atvPractice:()=>({...tidal,practiceMode:'atv',describe:practiceCopy}),atvGatePractice:()=>({...tidal,practiceMode:'atv',atvGateLesson:true,describe:practiceCopy}),options:Object.freeze({atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true}),prepare:(r,key,settings,physicalSkiResources,physicalLandSource)=>{r.setLandVehicle(settings.landVehicle===ATV?ATV:PICKUP);r.setManualDock(settings.tidalManualDock===true);r.setIntercept(settings.intercept===true,key);r.setClockAssist(settings.tidalAssisted===true);r.setPhysicalFinish(settings.physicalFinish===true);if(settings.airControlMode==='keyboard')r.setKeyboardAir();r.setFormalRapierPickup(settings.formalRapierPickup===true,physicalLandSource);r.setFormalATVConnected(settings.formalATVConnected===true,physicalLandSource);if(settings.formalRapierSki===true)r.setFormalRapierSki(true,physicalSkiResources);if(r.physicalFinish&&typeof physicalSkiResources==='function')r.setTidalContactGeometry(physicalSkiResources)},step:DT,limit:LIMIT,allowedLimit:r=>r.deadline,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'tidal-timeout',missed:'tidal-missed',
 failure:r=>r.airFailure?'tidal-missed':null,
 failureText:(r,scene)=>scene?.airFailure==='wing-touch'?'机翼碰到潮港铺面。低空先松开滚转、回正并缓降，同一目标可以重试。':scene?.airFailure?'未能安全进入跑道。留在进场空域，沿跑道减速着陆后开进青框。同一目标可以重试。':null,
 label:'潮汐货港',number:'02',ride:{speed:{0:30,2:[14.6,14],5:[19,18]},purpose:{0:'穿过两个信标可保留潮门通行权。',2:'外堤公路较宽；穿柜捷径必须绕过右侧的窄门立柱。',5:'从 B2 码头换艇，潮门限制内港通行。'}},
 // Existing pickup and rigid ski rear observation remains unchanged.
 // An actual ATV can also look behind while stopped or reversing.
 rearCheck:r=>r.stage==="land"&&!r.practiceMode&&r.options.freeTruck===true&&r.landVehicle===PICKUP&&Boolean(r.truck)||trueSkiRearSeat(r)||atvRearSeat(r),
 rearHoldFor:r=>trueSkiRearSeat(r)||atvRearSeat(r),
 rearCheckSpeed:r=>trueSkiRearSeat(r)?trueSkiRearSpeed(r):atvRearSeat(r)?atvRearSpeed(r):rearCheckAvailable(r.v),
 driverView:r=>(r.stage==='air'&&r.options.freeAir===true&&Boolean(r.fly))||(r.stage==='land'&&((r.landVehicle===ATV&&Boolean(r.atv))||
  (r.landVehicle===PICKUP&&Boolean(r.truck)&&r.options.freeTruck)))||
  (r.stage==='sea'&&r.options.freeBoat===true&&Boolean(r.boat)),
 pace:{air:30,truck:14.6,ski:19,atv:TRAITS[ATV].max},inputs:['gas','brake','left','right','up','down','interact','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,climb,descend,interact}={})=>({jam,action,gas,brake,left,right,climb:up??climb,descend:down??descend,interact}),
 locate:recoveredTidalLocation,
 project:r=>{
  if(r.practiceMode==='physical-ski'){
   const q=r.skiPose;
   return {name:r.skiLesson?'真艇操控入门训练':'真实物理摩托艇练习',freeBoat:true,reversing:q?.reverse??false,
    ...(r.skiLesson?{skiLesson:r.skiLesson.read()}:{}),
    practiceSki:{wet:q?.wetCells??0,signed:q?.signed??0,thrust:q?.thrust??0,stopped:q?.reverseReady??false,heading:q?.yaw??0,lastContact:r.lastSkiHit??null,obstruction:practiceSkiObstruction(r)},
    open:true,pursuit:null,objective:null,physicalGroundSpeed:q?.speed,v:r.v,s:r.s,location:r.location};
  }
  const f=r.rival(),phase=r.stage,h=interceptState(r),vehicle=r.atv||r.truck;
  const coastingGround=phase==='sea'?tidalRecoveryGroundSpeed(r):null;
  const ordinaryGround=phase==='sea'?tidalOrdinaryBoatGroundSpeed(r):null;
  const physicalRecovery=r.collisionRecoveryRead(),visibleTarget=physicalRecovery??f;
  // Once prepared the real player-visible hull is already drawn, even
  // before its first contact. Preserve the original pursuit's objective.
  const objectiveDistance=phase==='sea'&&r.boat&&physicalRecovery?Math.hypot(visibleTarget.x-r.location.x,-visibleTarget.s-r.location.z):undefined;
  const pursuit=r.pursuitRead(),boatBearing=r.boat?boatBearingFromBow(r.location.x,r.location.z,r.boat.yaw,visibleTarget.x,-visibleTarget.s):null;
  // The short shared pursuit prompt must agree with the rendered bow, not
  // the world's X axis. The sign in that prompt is left negative, right positive.
  if(phase==='sea'&&pursuit&&Number.isFinite(boatBearing))pursuit.approachBearing=-boatBearing;
  const groundNav=phase==='land'&&vehicle?tidalLandNavigation(r.location,r.v,Boolean(r.atv),vehicle.edge,r.atv?.through===true):null;
  const roadNow=groundNav?groundNav.road:r.land,waterNow=r.activeWaterway??r.sea;
  return {craft:coastingGround!==null?{ground:coastingGround,recoveryCoast:true}:ordinaryGround!==null?{ground:ordinaryGround,ordinaryMeasured:true,impactCoast:!!r.hit&&Math.round(ordinaryGround*3.6)>0}:null,rearPickupAirframe:rearAirframeTouchedByPickup(r),formalRapierPickup:r.formalRapierPickup===true,formalRapierSki:r.formalRapierSki===true,
   ...(r.formalPickupLand?{formalLandCoverage:true,formalLandStaticContact:r.pickupPose?.hits.some(h=>h.id.startsWith('actual-visual-')&&h.contactPoints>0&&h.clearance<=.0022)}:{}),
   physicalSki:r.formalRigidSki?r.skiPose:null,physicalGroundSpeed:coastingGround??ordinaryGround??(phase==='land'&&r.atv?r.atv.planarSpeed:r.formalRigidSki?r.skiPose?.speed:(phase==='land'&&(r.formalRigidTruck||r.practiceMode==='physical-pickup'))?r.pickupPose?.planar:undefined),assistedClock:r.assistedClock,contactFinish:r.physicalFinish,physicalRecovery,groundNav,activeWaterway:r.activeWaterway,waterNow,tenderGuide:phase==='sea'?tenderGuide(r):null,freeBoat:r.options.freeBoat===true,outerMouth:phase==='sea'&&r.boat&&!r.open?outerMouthCue({x:r.location.x,z:r.location.z,yaw:r.boat.yaw}):null,boatBearing,flight:r.flightRead(),cockpitPose:phase==='air'&&r.fly?{pitch:r.fly.pitch,bank:r.fly.bank}:null,airFailure:r.airFailure,intercept:h,interceptHelm:phase==='sea'&&r.boat?interceptHelm(h,r.boat):null,permit:r.permit,open:r.open,divert:r.divert,objectiveDistance,objective:r.boat?Math.hypot(f.s-r.s,f.x-r.location.x):r.sea?f.s-r.s:null,nextRing:r.marks.length,x:r.location.x,side:r.offset,steer:r.steer,timeInStage:r.timeInStage,foeX:f.x,pursuit,recoveryPath:r.recoveryPath,
   ...(r.practiceMode==='atv'&&r.atvLesson?{atvLesson:r.atvLesson.read()}:{}),
   ...(r.formalATVConnected?{formalATVConnected:true}:{}),
   ...((r.practiceMode==='atv'&&r.atvPracticeLand)||r.formalATVLand?{atvLandCoverage:true,atvRearEdge:r.atv?.edge===true&&r.atv?.reversing===true,atvRealStaticContact:r.atv?.clearance?.id?.startsWith('actual-visual-')===true,
    atvRearStaticBlocked:r.atv?.reversing===true&&r.atv?.clearance?.id?.startsWith('actual-visual-')===true&&/^rear[LR]$/.test(r.atv.clearance.part??'')} :{}),
   ...(r.practiceMode==='physical-pickup'?{practicePickup:{wheels:r.pickupPose?.groundCount??0,heading:r.location.yaw,speed:r.planar,parked:r.pickupParked,fell:r.pickupFell,landCoverage:!!r.landPhysics,staticContact:r.landPhysics&&r.pickupPose?.hits.some(h=>h.id.startsWith('actual-visual-')&&h.contactPoints>0&&h.clearance<=.0022)}}:{}),
   landingHeld:r.landingHeld,...(r.options.manualDock?{manualDock:{ready:r.manualDockReady()}}:{}),landVehicle:r.landVehicle,freeTruck:r.landVehicle===PICKUP&&r.options.freeTruck===true,reversing:!!(r.atv||r.truck)&&r.v<-.04,atvEdge:r.atv?.edge===true||r.truck?.edge===true,airframeBlock:r.atv?.reversing===true&&r.atv?.clearance?.id==='parked-player-airframe',parkIntent:r.parkIntent,atvDock:(r.atv||r.truck)&&phase==='land'?atvDockAdvice({s:-r.location.z,x:r.location.x,heading:(r.atv||r.truck).yaw,v:r.v,edge:(r.atv||r.truck).edge,hit:r.hit,pickup:Boolean(r.truck),realPickup:r.formalRapierPickup===true}):null,passedSlot:r.atv?.through===true,
   name:phase==='apron'&&r.landVehicle===ATV?'转乘 ATV':roadNow&&phase==='land'?label[roadNow]:waterNow&&phase==='sea'?label[waterNow]:stageName[phase],
   fraction:phase==='air'?clamp((r.s+277)/267):phase==='land'?clamp(r.s/239):phase==='sea'?clamp((r.s-250)/(f.s-250)):1}
 },
 describe:(a,key)=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  let status=a.permit?'信标优先通航':a.waterNow?a.waterNow==='lock'?'已获潮门放行':'外海航线':a.open?'潮窗 '+Math.max(0,TIDE-a.t).toFixed(1)+' 秒':'潮门已关闭';
  let routes=null,notes=null,choice=1,hint='',warning='';const atv=a.landVehicle===ATV,realPickup=a.formalRapierPickup===true,realSki=a.formalRapierSki===true&&sea,connectedATV=atv&&a.formalATVConnected===true;
  // A grounded plane stopped short cannot glide. Surface a real taxi
  // option, not new motion, and keep the original physical park gate.
  const f=a.flight;
  const taxiResume=air&&Boolean(f?.ground&&!f.park&&f.runwayAligned&&f.speed<=.055&&f.runwayDistance>.10);
  const runwayOverrun=air&&Boolean(f?.pastParkBox);
  const brakeRoom=f?f.runwayDistance+1.65:Infinity;
  const groundRoll=air&&Boolean(f?.ground&&!f.park&&!f.pastParkBox);
  const brakeNow=groundRoll&&f.speed>.85&&brakeRoom<=f.stopRoom+.28;
  // At higher taxi speed, use the existing stopping-distance estimate plus
  // a visible preparation interval. The pilot decides and brakes; the
  // actual runway, stop interval, physics and handoff are unchanged.
  const brakePrepare=groundRoll&&!brakeNow&&f.runwayAligned&&f.speed>5.85&&
   brakeRoom<=f.stopRoom+Math.max(2.5,f.speed*.70);
  if((apron||land&&!a.land)&&!atv&&!a.freeTruck){routes=['穿柜捷径','外堤公路'];notes=['更短；先绕开货柜，再走门柱右侧绕行。','弯道宽，不遇封路货柜。'];choice=a.preferLand==='yard'?1:2}
  if(!a.freeBoat&&(dock||sea&&!a.sea)){routes=['潮门内港','外海防波堤'];notes=['有信标优先权或潮窗未关才可走。','稍远，不受潮门限制。'];choice=a.preferSea==='lock'?1:2}
  if(air){
   if(f){
    status='高度 '+Math.round(f.height)+' u · 航向 '+f.degree+'° · '+(a.permit?'潮门放行':'信标 '+a.passes+'/3');
    if(!a.permit&&f.missed)status+=' · 可补过 '+f.missed+' 座';
    const boostMenu=airBoostText(f.boost,key('boost'));if(boostMenu)status+=' · '+boostMenu;
    if(f.wingAdvisory&&!f.wingRisk)status+=' · 进场净空预警 · 避免大滚转';
    if(f.park)hint='已在青框停稳 · '+key('interact')+' 离机换乘';
    else if(f.ground){
     if(runwayOverrun)hint=f.speed>.055?'已驶过青框 · '+key('brake')+' 刹停；'+key('pause')+' 暂停可返回备战':
      '已驶过青框 · 飞机不能倒车；'+key('pause')+' 暂停后返回备战';
     else if(brakeNow)hint='青框在前 · '+key('brake')+' 现在刹停';
     else if(brakePrepare)hint='青框在前 · '+key('brake')+' 先降到 20 km/h，再松开滑行';
     else if(taxiResume)hint='停在青框前 · '+key('gas')+' 慢行入框，'+key('brake')+' 停车';
     else if(!f.runwayAligned)hint='对准青框中心 · '+key('left')+'/'+key('right')+' 轻调，停车后 '+key('interact');
     else hint='按当前速度滑行 · 机身进青框后停车';
    }
    else if(f.room)warning='接近进场空域边缘 · 转回信标或跑道';
    else if(f.wingRisk)warning='机翼接近实际铺面 · 松开滚转、回正后再缓降';
    else if(f.near){
     if(f.onApproach&&f.speed>22.6&&f.runwayDistance<34)hint=key('brake')+' 减速至 81 km/h 以下再触地';
     else if(f.onApproach&&f.vertical < -5.9&&f.height<4.1)hint='接近跑道面 · 松开 '+key('down')+'，放缓下沉';
     else hint='对准跑道中心 · '+key('down')+' 缓降；先留出青框前的制动距离';
    }
    else if(f.reentry)warning='补过信标 '+(f.reentry.index+1)+(Math.abs(f.reentry.look)>.10?(f.reentry.look>0?' 在左':' 在右'):' 在前')+' · 从原方向实际穿过才计一次';
    else hint=(f.index>=0?'信标 '+(f.index+1)+(Math.abs(f.look)>.10?(f.look>0?' 在左':' 在右'):' 在前')+' · ':'')+key('left')+'/'+key('right')+' 转向，'+key('up')+'/'+key('down')+' 升降'+(!a.permit&&f.missed?' · 错过信标可自行调头补过':'');
   }else{
   const next=rings[a.nextRing];
   hint=a.s>-65?'自动着陆':a.permit?'已获取潮门通行权':next?Math.abs(next.lane-a.side)<2.4?'保持航向，穿越信标':next.lane<a.side?'向左穿信标 · '+key('left'):'向右穿信标 · '+key('right'):'准备着陆';
   }
  }else if(apron)hint=atv?'换乘轻型 ATV · 实际驶入外堤或堆场':a.freeTruck?'换乘皮卡 · 接管后自行选路':'换乘皮卡 · 选定陆路';
  else if(land&&(atv||a.freeTruck)&&a.atvDock){
   const d=a.atvDock;
   if(a.manualDock?.ready)warning=hint='已在 B2 青框停稳 · '+key('interact')+' 确认换艇；不确认可继续驾驶';
   else if(a.manualDock&&d.phase==='enter')warning=hint='B2 青框 · '+key('brake')+' 完全停稳，再按 '+key('interact')+' 确认换艇';
   else if(d.phase==='align')hint='B2 码头 · 对准浅青色停车框沿路进入';
   else if(d.phase==='brake')hint='现在减速 · '+key('brake')+' 降到 '+d.safeKmh+' km/h，再驶入停车框';
   else if(d.phase==='enter'){
    hint=a.v<.32?'按 '+key('gas')+' 慢驶入 B2 框，自动换艇':'保持低速驶入 B2 框，自动换艇';
    if(a.v<.32)warning=hint; // win over the generic at-rest throttle prompt here only
   }
   else if(d.phase==='passed')warning=hint=a.v>.04?'已驶过 B2 青框 · '+key('brake')+' 先刹停':
    '已驶过 B2 青框 · 松开 '+key('brake')+'，再按住倒回框前';
   else hint='B2 码头停车框在前，接近后再减速';
  }
  else if(land&&a.groundNav){
   hint=tidalLandText(a.groundNav,key);
   if(!hint&&!a.land)hint=atv?'ATV 可自由转向 · 自己选择堆场捷径或外堤':'皮卡可自由转向 · 窄门右侧绕行，或走外堤';
  }
  else if(land&&a.freeTruck&&!a.land)hint='皮卡可自由转向 · 窄门右侧绕行，或走外堤';
  else if(land&&atv&&!a.land)hint='ATV 可自由转向 · 自己选择堆场捷径或外堤公路';
  else if(land&&a.land==='yard'){
   if(a.s>56&&a.s<103)hint='靠左绕货柜 · '+key('left');
   else if(a.s>=103&&a.s<GATE_S+2){
    const aim=atv?SLOT_X:TRIAL_DETOUR_X;
    hint=(atv?'ATV 左窄门 · 低速微调':'皮卡右侧绕行')+' · '+(Math.abs(a.x-aim)<(atv?.075:.16)?'保持直行':a.x<aim?'向右 '+key('right'):'向左 '+key('left'));
   }else if(a.s>=GATE_S+2&&a.s<157)hint=(atv&&a.passedSlot&&a.s<GATE_S+12?'已通过窄门，':'')+'靠右绕开第二只货柜 · '+key('right');
   else hint='沿堆场追进港区';
  }
  else if(dock)hint='换乘摩托艇 · '+(a.freeBoat?(a.open?'下水后可自主驶向任一开通水路':'潮门已关闭；外海口在下水后的右前方，接管后按艇艏方向调整'):(a.open?'选水路':'潮门关闭后自动转外海'));
  else if(sea&&a.outerMouth&&!a.hit&&!a.handoffSteerHeld)warning=outerMouthText(a.outerMouth,key);
  else if(sea&&a.freeBoat&&a.s<319)hint=key('gas')+' 加速 · '+key('brake')+' 减速 · '+key('left')+'/'+key('right')+' 转艇艏；航标不接管方向';
  else if(sea&&a.tenderGuide&&!a.handoffSteerHeld)hint=tenderText(a.tenderGuide,key);
  else if(sea&&!a.freeBoat&&a.sea==='lock'&&a.s>337&&a.s<379)hint='靠左绕开浮台 · '+key('left');
  else if(sea&&a.freeBoat&&a.s>429)hint=boatTurnHint(a.boatBearing,key)||'减速，面向目标艇航行';
  else if(sea&&a.s>429)hint=Math.abs(a.foeX-a.x)>2.10?(a.foeX<a.x?'向左接近目标 · '+key('left'):'向右接近目标 · '+key('right')):'保持接近 · 截住运送者';
  else if(sea)hint='沿航标航行';
  if(land&&(atv||a.freeTruck)){
   if(realPickup&&a.rearPickupAirframe)warning='车尾接触停放的飞机 · 松开 '+key('brake')+'，停稳后按 '+key('gas')+' 前行脱离';
   else if(realPickup&&a.formalLandStaticContact)warning='车身贴住港区实体 · 停稳，观察前后再选择脱离方向';
   else if(realPickup&&a.hit&&!a.reversing)warning='车体接触障碍 · 刹停后松开，再按住 '+key('brake')+' 主动倒离';
   else if(realPickup&&a.atvEdge)warning=a.formalLandCoverage?'车轮失去真实硬质地面支撑 · 松油，观察能否安全脱离':'车轮失去路面支撑 · 保持在港区道路上';
   else if(a.airframeBlock)warning='后方有停放的飞机 · 松开 '+key('brake')+'，再按 '+key('gas')+' 前进';
   else if(connectedATV&&a.atvRearEdge)warning='车尾已到真实硬地边缘 · 松开 '+key('brake')+'，前方安全时用 '+key('gas')+' 离开';
   else if(connectedATV&&a.atvRearStaticBlocked&&Math.abs(a.physicalGroundSpeed??a.v)<.15)warning='车尾接触真实实体 · 松开 '+key('brake')+'，前方安全时用 '+key('gas')+' 离开';
   else if(connectedATV&&a.atvRealStaticContact&&Math.abs(a.physicalGroundSpeed??a.v)<.15)warning='接触真实场景实体 · 松开当前驱动，判断安全方向后驶离';
   else if(connectedATV&&a.atvEdge)warning='车轮失去真实硬质地面支撑 · 松油，判断安全方向后驶离';
   else if(a.atvEdge)warning='已到路面边缘 · 松开油门，倒车后换个方向';
   else if(a.hit&&!a.reversing)warning=a.freeTruck?'撞停 · 松开 '+key('gas')+'/'+key('brake')+'，再按住 '+key('brake')+' 倒车':
    '撞停 · 松开 '+key('gas')+'，长按 '+key('brake')+' 倒车';
   else if(a.reversing)warning='正在倒车 · 退开后松开 '+key('brake')+'，再绕行';
  }
  if(land&&!a.land&&!warning&&a.landingHeld){
   const held=[a.landingHeld&1?key('left'):'',a.landingHeld&2?key('right'):''].filter(Boolean);
   warning='已接管 · 松开 '+held.join(' / ')+' 再转向';
  }
  const h=a.intercept;
  const live=sea&&h?.kind&&(h.phase==='warning'||h.phase==='live'),feedback=sea&&h?.result;
  if(sea&&a.physicalRecovery?.contact){
   status='目标艇已停机 · 等两艇停稳';warning='已确认实碰 · 目标艇失效，待两艇停稳后回收';
  }else if(sea&&a.contactFinish&&a.pursuit?.ready&&!a.hit){
   warning=(a.pursuit.hp===0?'目标已失力':'已两次减速')+' · 对准目标艇，缓速贴到艇身';
  }else if(live){
   warning=interceptHelmText(h,a.interceptHelm,key);
  }else if(feedback==='hit')warning='受到缓速，可继续加速 '+key('gas');
  else if(feedback==='clear')warning='已避开 · 重新对准目标艇';
  if(realSki&&!a.physicalRecovery?.contact){
   const p=a.physicalSki;
   if(p?.wetCells===0)warning='艇已搁浅 · 离水时油门无推力';
   else if(p?.reverse)warning='正在倒艇 · 松开 '+key('brake')+' 可退出倒艇';
   else if(a.hit)warning='艇身接触障碍 · 停稳后松开再长按 '+key('brake')+' 主动倒离';
  }
  return {status:(a.manualDock&&(land||dock)?'手动换艇 · ':'')+(realSki?'真实物理艇 · ':'')+(realPickup&&(apron||land||dock)?'真实物理皮卡 · ':'')+(connectedATV&&(apron||land||dock)?'ATV 连通硬地 · ':'')+status,routes,notes,choice,hint,warning,critical:Boolean(a.flight?.park||taxiResume||runwayOverrun||brakeNow||brakePrepare||a.rearPickupAirframe||warning&&air||live||feedback||sea&&a.outerMouth||land&&a.atvDock&&['brake','enter','passed'].includes(a.atvDock.phase))||sea&&a.s>429||land&&(a.groundNav?a.groundNav.road:a.land)==='yard'&&a.s>=103&&a.s<140}
 }
})

function practiceCopy(a,key){
 if(a.atvLesson)return atvGateLessonCue(a,key,a.groundNav?tidalLandText(a.groundNav,key):'');
 const parking=a.atvDock;
 let warning='';
 if(a.atvEdge)warning='已到真实路面边缘 · 退开后换个方向';
 else if(a.hit&&!a.reversing)warning='撞停 · 松开 '+key('gas')+'，长按 '+key('brake')+' 倒车';
 else if(a.atvRearStaticBlocked&&Math.abs(a.physicalGroundSpeed??a.v)<.15)warning='车尾接触真实实体 · 松开 '+key('brake')+'，前方安全时用 '+key('gas')+' 离开';
 else if(a.atvRealStaticContact&&Math.abs(a.physicalGroundSpeed??a.v)<.15)warning='接触真实场景实体 · 松开当前驱动，判断安全方向后驶离';
 else if(a.reversing)warning='正在倒车 · 松开 '+key('brake')+' 可结束后退';
 else if(a.parkIntent&&parking?.phase==='enter'&&Math.abs(a.v)<=.04)warning='已在 B2 青框停稳 · 练习不会自动换艇';
 const route=a.groundNav?tidalLandText(a.groundNav,key):'';
 return {status:a.atvLandCoverage?'潮港 ATV 自由练习 · 真实连通硬地 · 不限时':'潮港 ATV 自由练习 · 不限时',figures:'实体碰撞 '+a.strikes+' 次',
  hint:route||key('gas')+' 前进 · '+key('left')+'/'+key('right')+' 转向 · '+key('brake')+' 刹停，松开再长按倒车 · '+key('pause')+' 暂停或退出',
  warning,critical:true};
}

function physicalPickupCopy(a,key){
 const p=a.practicePickup,gas=key('gas'),brake=key('brake');
 const controls=gas+' 前进 · '+key('left')+'/'+key('right')+' 转向 · '+brake+' 刹车，松开再长按倒车';
 let warning='';
 if(p?.fell)warning='已驶离受支撑路面 · 可重新开始本次练习';
 else if(p?.parked)warning='已在 B2 青框停稳 · 本练习不会自动换艇';
 else if(a.hit&&!a.reversing)warning='车体接触障碍 · 刹停后松开，再长按 '+brake+' 主动倒离';
 else if(p?.staticContact)warning='车身贴住港区实体 · 停稳，观察前后再选择脱离方向';
 else if(p?.wheels<4)warning=p.landCoverage?'车轮离地 · 降速回到实际可见承托面':'车轮离地 · 降低速度，保持在原路面内';
 else if(a.atvDock?.phase==='passed')warning='已越过 B2 青框 · '+brake+' 刹停后主动退回';
 else if(a.atvDock?.phase==='align')warning='对准 B2 青框，减速后自行驶入';
 else if(a.atvDock)warning='B2 青框前请提早减速，低速驶入后刹停';
 const where='桩位 '+a.s.toFixed(1)+' u · 支撑 '+(p?.wheels??0)+'/4 · 车头 '+((Math.round((a.practicePickup?.heading??0)*180/Math.PI)%360+360)%360)+'°';
 return {status:'潮港 · 真实物理皮卡练习 · 无积分',figures:where,hint:controls,warning,critical:true};
}

function physicalSkiCopy(a,key){
 if(a.skiLesson)return skiControlLessonCue(a,key);
 const p=a.practiceSki,gas=key('gas'),brake=key('brake');
 const hint=gas+' 加速 · '+key('left')+'/'+key('right')+' 转艇艏 · '+brake+' 刹车，停稳后松开再长按倒艇';
 let warning='';
 if(p?.wet===0)warning='艇已离水 · 当前没有推力，可等艇回水，或按 '+key('pause')+' 暂停退出';
 else if(p?.obstruction==='no-jet')warning='喷水推进暂不可用 · 当前没有推力，可等艇回水，或按 '+key('pause')+' 暂停退出';
 else if(p?.obstruction==='stern')warning='艇尾抵住障碍 · 松开 '+brake+'，停稳后按 '+gas+' 向前脱离';
 else if(p?.obstruction==='unclear')warning='艇身贴近岸边或障碍 · 松开油门，停稳后先看清哪一侧有水路';
 else if(a.reversing)warning='正在倒艇 · 松开 '+brake+' 取消反向推力';
 else if(p?.obstruction==='bow')warning='艇首抵住障碍 · 停稳后松开，再长按 '+brake+' 倒离';
 else if(a.hit)warning='刚碰到障碍 · 松开油门，先稳住艇身';
 else if(p?.stopped)warning='已停稳 · '+gas+' 起步；倒艇须松开再长按 '+brake;
 const figures='实体浮点 '+(p?.wet??0)+'/4 · 艇首 '+((Math.round((p?.heading??0)*180/Math.PI)%360+360)%360)+'° · 桩位 '+a.s.toFixed(2)+' u';
 return {status:'静水浮力 · 海浪只影响画面 · 不计正式成绩',figures,hint,warning,critical:true};
}
