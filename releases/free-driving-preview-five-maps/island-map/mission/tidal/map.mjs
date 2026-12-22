import {airBoostText} from '../arcade-air-boost.mjs'
import {boatBearingFromBow,boatTurnHint} from '../hub/handling-guide.mjs'
import {atvDockAdvice} from './atv-dock-feedback.mjs'
import {tidalLandNavigation,tidalLandText} from './land-navigation.mjs'
import {tenderGuide,tenderText} from './tender-guidance.mjs'
import {outerMouthCue,outerMouthText} from './outer-mouth-guidance.mjs'
import {interceptState} from './intercept.mjs'
import {interceptHelm,interceptHelmText} from './intercept-helm.mjs'
import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,TIDE,stageName,label,target,clamp,rings} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {ATV,PICKUP,TRAITS,GATE_S,SLOT_X,TRIAL_DETOUR_X} from './atv-course.mjs'
export const tidal=Object.freeze({
 id:'tidal-port',atvPractice:()=>({...tidal,practiceMode:'atv',describe:practiceCopy}),options:Object.freeze({atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true}),prepare:(r,key,settings)=>{r.setLandVehicle(settings.landVehicle===ATV?ATV:PICKUP);r.setIntercept(settings.intercept===true,key);r.setClockAssist(settings.tidalAssisted===true);r.setPhysicalFinish(settings.physicalFinish===true)},step:DT,limit:LIMIT,allowedLimit:r=>r.deadline,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'tidal-timeout',missed:'tidal-missed',
 failure:r=>r.airFailure?'tidal-missed':null,
 failureText:(r,scene)=>scene?.airFailure?'未能安全进入跑道。留在进场空域，沿跑道减速着陆后开进青框。同一目标可以重试。':null,
 label:'潮汐货港',number:'02',ride:{speed:{0:30,2:[14.6,14],5:[19,18]},purpose:{0:'穿过两个信标可保留潮门通行权。',2:'外堤公路较宽；穿柜捷径必须绕过右侧的窄门立柱。',5:'从 B2 码头换艇，潮门限制内港通行。'}},
 driverView:r=>r.stage==='land'&&r.landVehicle===ATV&&Boolean(r.atv),
 pace:{air:30,truck:14.6,ski:19,atv:TRAITS[ATV].max},inputs:['gas','brake','left','right','up','down','interact','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,climb,descend,interact}={})=>({jam,action,gas,brake,left,right,climb:up??climb,descend:down??descend,interact}),
 locate:r=>r.sea==='lock'?'sea:tidal-inner':'sea:tidal-outer',
 project:r=>{
  const f=r.rival(),phase=r.stage,h=interceptState(r),vehicle=r.atv||r.truck;
  const groundNav=phase==='land'&&vehicle?tidalLandNavigation(r.location,r.v,Boolean(r.atv),vehicle.edge,r.atv?.through===true):null;
  const roadNow=groundNav?groundNav.road:r.land,waterNow=r.activeWaterway??r.sea;
  return {assistedClock:r.assistedClock,contactFinish:r.physicalFinish,physicalRecovery:r.collisionRecoveryRead(),groundNav,activeWaterway:r.activeWaterway,waterNow,tenderGuide:phase==='sea'?tenderGuide(r):null,freeBoat:r.options.freeBoat===true,outerMouth:phase==='sea'&&r.boat&&!r.open?outerMouthCue({x:r.location.x,z:r.location.z,yaw:r.boat.yaw}):null,boatBearing:r.boat?boatBearingFromBow(r.location.x,r.location.z,r.boat.yaw,f.x,-f.s):null,flight:r.flightRead(),airFailure:r.airFailure,intercept:h,interceptHelm:phase==='sea'&&r.boat?interceptHelm(h,r.boat):null,permit:r.permit,open:r.open,divert:r.divert,objective:r.boat?Math.hypot(f.s-r.s,f.x-r.location.x):r.sea?f.s-r.s:null,nextRing:r.marks.length,x:r.location.x,side:r.offset,steer:r.steer,timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),recoveryPath:r.recoveryPath,
   landingHeld:r.landingHeld,landVehicle:r.landVehicle,freeTruck:r.landVehicle===PICKUP&&r.options.freeTruck===true,reversing:!!(r.atv||r.truck)&&r.v<-.04,atvEdge:r.atv?.edge===true||r.truck?.edge===true,airframeBlock:r.atv?.reversing===true&&r.atv?.clearance?.id==='parked-player-airframe',parkIntent:r.parkIntent,atvDock:(r.atv||r.truck)&&phase==='land'?atvDockAdvice({s:-r.location.z,x:r.location.x,heading:(r.atv||r.truck).yaw,v:r.v,edge:(r.atv||r.truck).edge,hit:r.hit,pickup:Boolean(r.truck)}):null,passedSlot:r.atv?.through===true,
   name:phase==='apron'&&r.landVehicle===ATV?'转乘 ATV':roadNow&&phase==='land'?label[roadNow]:waterNow&&phase==='sea'?label[waterNow]:stageName[phase],
   fraction:phase==='air'?clamp((r.s+277)/267):phase==='land'?clamp(r.s/239):phase==='sea'?clamp((r.s-250)/(f.s-250)):1}
 },
 describe:(a,key)=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  let status=a.permit?'信标优先通航':a.waterNow?a.waterNow==='lock'?'已获潮门放行':'外海航线':a.open?'潮窗 '+Math.max(0,TIDE-a.t).toFixed(1)+' 秒':'潮门已关闭';
  let routes=null,notes=null,choice=1,hint='',warning='';const atv=a.landVehicle===ATV;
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
    const boostMenu=airBoostText(f.boost,key('boost'));if(boostMenu)status+=' · '+boostMenu;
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
    else if(f.near){
     if(f.onApproach&&f.speed>22.6&&f.runwayDistance<34)hint=key('brake')+' 减速至 81 km/h 以下再触地';
     else if(f.onApproach&&f.vertical < -5.9&&f.height<4.1)hint='接近跑道面 · 松开 '+key('down')+'，放缓下沉';
     else hint='对准跑道中心 · '+key('down')+' 缓降；先留出青框前的制动距离';
    }
    else hint=(f.index>=0?'信标 '+(f.index+1)+(Math.abs(f.look)>.10?(f.look>0?' 在左':' 在右'):' 在前')+' · ':'')+key('left')+'/'+key('right')+' 转向，'+key('up')+'/'+key('down')+' 升降';
   }else{
   const next=rings[a.nextRing];
   hint=a.s>-65?'自动着陆':a.permit?'已获取潮门通行权':next?Math.abs(next.lane-a.side)<2.4?'保持航向，穿越信标':next.lane<a.side?'向左穿信标 · '+key('left'):'向右穿信标 · '+key('right'):'准备着陆';
   }
  }else if(apron)hint=atv?'换乘轻型 ATV · 实际驶入外堤或堆场':a.freeTruck?'换乘皮卡 · 接管后自行选路':'换乘皮卡 · 选定陆路';
  else if(land&&(atv||a.freeTruck)&&a.atvDock){
   const d=a.atvDock;
   if(d.phase==='align')hint='B2 码头 · 对准浅青色停车框沿路进入';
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
   if(a.airframeBlock)warning='后方有停放的飞机 · 松开 '+key('brake')+'，再按 '+key('gas')+' 前进';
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
   status='目标艇已停机 · 等两艇停稳';warning='确认实碰 · 目标艇失效，停稳后回收藏品';
  }else if(sea&&a.contactFinish&&a.pursuit?.ready&&!a.hit){
   warning=(a.pursuit.hp===0?'目标已失力':'已两次减速')+' · 对准目标艇，缓速贴到艇身';
  }else if(live){
   warning=interceptHelmText(h,a.interceptHelm,key);
  }else if(feedback==='hit')warning='受到缓速，可继续加速 '+key('gas');
  else if(feedback==='clear')warning='已避开 · 重新对准目标艇';
  return {status,routes,notes,choice,hint,warning,critical:Boolean(a.flight?.park||taxiResume||runwayOverrun||brakeNow||brakePrepare||warning&&air||live||feedback||sea&&a.outerMouth||land&&a.atvDock&&['brake','enter','passed'].includes(a.atvDock.phase))||sea&&a.s>429||land&&(a.groundNav?a.groundNav.road:a.land)==='yard'&&a.s>=103&&a.s<140}
 }
})

function practiceCopy(a,key){
 const parking=a.atvDock;
 let warning='';
 if(a.atvEdge)warning='已到真实路面边缘 · 退开后换个方向';
 else if(a.hit&&!a.reversing)warning='撞停 · 松开 '+key('gas')+'，长按 '+key('brake')+' 倒车';
 else if(a.reversing)warning='正在倒车 · 松开 '+key('brake')+' 可结束后退';
 else if(a.parkIntent&&parking?.phase==='enter'&&Math.abs(a.v)<=.04)warning='已在 B2 青框停稳 · 练习不会自动换艇';
 const route=a.groundNav?tidalLandText(a.groundNav,key):'';
 return {status:'潮港 ATV 自由练习 · 不限时',figures:'实体碰撞 '+a.strikes+' 次',
  hint:route||key('gas')+' 前进 · '+key('left')+'/'+key('right')+' 转向 · '+key('brake')+' 刹停，松开再长按倒车 · '+key('pause')+' 暂停或退出',
  warning,critical:true};
}
