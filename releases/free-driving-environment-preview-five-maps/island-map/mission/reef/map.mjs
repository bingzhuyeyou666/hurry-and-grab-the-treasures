import {reefWaterHud} from './reef-water-hud.mjs';
import {displayedGameNoseSpeed} from '../game-nose-motion.mjs';
import {airBoostText} from '../arcade-air-boost.mjs'
import {parkedFlightHandoffCue} from '../game-flight-pointer.mjs';
import {buildWorld} from './art.mjs'
import {assemble,reefDisplayedGroundSpeed} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,stageName,label,pockets,rings,target,clamp} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {canReefDock,reefDockCue} from './reef-world-pickup.mjs'
import {reefShoalGuide} from './shoal-guide.mjs'
import {reefFixtureLookahead,waterFixtureText} from '../maps/water-fixture-lookahead.mjs'
// The air route is only selectable while its own two cards are shown.
const hasAirRouteChoice=r=>r.stage==='air'&&!r.airline&&(!r.reefPlane||r.s< -229);
function reefDockText(cue,key){
 const brake=key('brake');
 if(cue==='past-brake')return '已驶过 B2 青框 · '+brake+' 先刹停';
 if(cue==='past-stopped')return '已驶过 B2 青框 · 停稳后松开 '+brake+'，再长按倒回框内';
 if(cue==='past-returning')return '正在倒回 B2 · 入框后松开 '+brake+'，等车停稳';
 if(cue==='in-frame-returning')return '已倒入 B2 青框 · 松开 '+brake+'，等车停稳';
 if(cue==='past-realign')return '已驶过 B2 青框 · 先停稳，看清空间后低速重新对准';
 if(cue==='beside')return '车在 B2 青框旁 · 低速对准框内再停车';
 if(cue==='in-frame-heading')return '车头未对正 B2 · 停稳后松开 '+brake+'，再长按倒出，沿码头方向重新驶入';
 if(cue==='in-frame-backing-out')return '正倒出 B2 · 退到有空间处，再低速对准驶入';
 if(cue==='in-frame-realign')return '车头未对正 B2 · 看清周围空间，低速重新对准';
 return '';
}
export const reef=Object.freeze({
 availableRouteChoice:r=>r.stage!=='air'||hasAirRouteChoice(r),
 id:'white-reef-lagoon',prepare:(r,_key,settings,visualShell)=>{
  if(r.setPhysicalFinish(settings.physicalFinish===true)&&r.physicalFinish&&typeof visualShell==='function')
   r.setReefRecoveryShell(visualShell)
 },options:Object.freeze({freeFlight:true,freeLand:true,freeWater:true}),step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'reef-timeout',missed:'reef-missed',
 failure:r=>r.airFailure?'reef-missed':null,
 failureText:(r,scene)=>scene?.airFailure==='wing-touch'?'机翼碰到白礁跑道。进场先回正、缓降并刹停青框内；可用同一藏品重试。':scene?.airFailure?'未在白礁长跑道安全停稳。对正跑道、缓降并刹停在青框内后下机，可用同一藏品重试。':null,
 label:'白礁泻湖',number:'04',
 ride:{speed:{0:32,2:[16,14.4],5:[17.4,18.3]},purpose:{0:'自己转向和升降，实际穿标，进入跑道停稳后换乘。',2:'按自己的方向行驶，湿沙减速，蓝标坡道可驶上高架。',5:'从泻湖栈桥自行转艇艏；低水深会托底，标柱有实体底座，外圈更深。'}},
 rearHold:true,rearCheck:r=>r.stage==='land'&&!!r.reefTruck&&r.freeLand,
 driverView:r=>(r.stage==='air'&&r.freeFlight===true&&Boolean(r.reefPlane))||(r.stage==='land'&&!!r.reefTruck&&r.freeLand)||(r.stage==='sea'&&!!r.reefSki),
 pace:{air:32,truck:16,ski:18.3},inputs:['gas','brake','left','right','up','down','interact','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,interact,climb=up,descend=down}={})=>({jam,action,gas,brake,left,right,climb,descend,interact}),
 locate:r=>r.sea==='reef'?'sea:reef-channel':r.sea==='outer'||!r.freeWater?'sea:reef-outer':'sea:reef-open',
 project:r=>{
  const f=r.rival(),phase=r.stage,choice=hasAirRouteChoice(r)?'air':phase==='apron'||phase==='land'&&!r.land?'land':phase==='land'&&r.branch==='sand'?'escape':phase==='dock'||phase==='sea'&&!r.sea&&(!r.reefSki||r.s<269)?'sea':null;
  const h=r.reefSki,yaw=h?.yaw??0;
  const craft=h?{ground:reefDisplayedGroundSpeed(r),fixtureEscape:h.fixtureEscape,recoveryCoast:!!r.physicalRecovery?.contact,heading:(Math.round(-yaw*180/Math.PI)+360)%360,
   offset:Math.atan2(Math.sin(Math.atan2(-(f.x-r.location.x),f.s-r.s)-yaw),Math.cos(Math.atan2(-(f.x-r.location.x),f.s-r.s)-yaw))}:null;
  const physicalRecovery=r.collisionRecoveryRead();
  // The route-axis objective remains the original mission data. The
  // existing player HUD needs the two actual world centres and ground
  // travel, even before a route choice or after a bump. The prepared
  // physical hull is already rendered before its first contact.
  const readout=reefWaterHud({phase,player:r.location,rival:physicalRecovery??f,
   hasPursuit:!!r.pursuit,hasWaterSeat:!!h,groundSpeed:craft?.ground});
  const plane=phase==='air'?r.reefPlane:null,air=r.flightRead();
  const gate=air?.group==='airReef'?'○ 内礁':air?.group==='airCape'?'◇ 外沙洲':'';
  return {craft,...readout,contactFinish:r.physicalFinish,physicalRecovery,shoalGuide:h?reefShoalGuide(r):null,fixtureAhead:h?reefFixtureLookahead(r):null,flight:air?{...air,speed:displayedGameNoseSpeed(plane,plane?.v),vertical:plane?.dy,boost:r.boostRead()}:null,
   cockpitPose:plane?{pitch:plane.pitch,bank:plane.bank,routeText:gate?(plane.confirmed?'已穿 ':'导向 ')+gate:''}:null,truck:r.reefTruck?{park:canReefDock(r),dockNav:reefDockCue(r),surface:r.reefTruck.surface,contact:r.reefTruck.contact,rearContact:r.hit?.sign===-1?r.hit.id:null}:null,airFailure:r.airFailure,d:r.d,branch:r.branch,nextRing:r.marks.length,side:r.offset,timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),recoveryPath:r.recoveryPath,x:r.location.x,objective:r.sea?f.s-r.s:null,
   name:phase==='land'&&r.land?r.branch.startsWith('ramp')?'蓝标坡道':label[r.branch]:phase==='sea'&&r.sea?label[r.sea]:phase==='sea'&&r.reefSki?'开阔水面':stageName[phase],
   choice,preferAir:r.preferAir,airline:r.airline,depth:r.depth,wet:r.wetness,groundings:r.groundings,queued:r.esc,divert:r.divert,hitType:r.hit?.type||null,caution:r.caution,
   fraction:phase==='air'?clamp((r.s+278)/268):phase==='land'?clamp(r.s/215):phase==='sea'?clamp((r.s-226)/(f.s-226)):1}
 },
 describe:(a,key,{flightControl}={})=>{
  const ph=a.phase,sea=ph==='sea';
  let status=ph==='air'&&a.flight?'高度 '+Math.round(a.flight.height)+' u · 航向 '+String(a.flight.heading).padStart(3,'0')+'° · 信标 '+a.passes+'/3':ph==='air'?(a.airline?(a.airline==='airReef'?'○ ':'◇ ')+label[a.airline]:'选择进场线')+' · 信标 '+a.passes+'/3':sea?'水深 '+a.depth.toFixed(2)+' · 托底 '+a.groundings+' 次':a.truck&&a.v<-.04?'倒车 · 观察后方':a.branch==='sand'?(a.wet>.06?'湿沙 · 提前减速':'潮滩 · 蓝标可上高架'):'可用航线';
  const boostMenu=airBoostText(a.flight?.boost,key('boost'));if(boostMenu)status+=' · '+boostMenu;
  let routes=null,notes=null,choice=1,hint='',warning='';
  if(sea&&a.physicalRecovery?.contact)return {status:'目标艇已停机 · 等两艇停稳',warning:'已确认实碰 · 目标艇失效，待两艇停稳后回收',routes,notes,choice,critical:true};
  if(sea&&a.contactFinish&&a.pursuit?.ready&&!a.hit&&!a.craft?.fixtureEscape)return {status,warning:(a.pursuit.hp===0?'目标已失力':'已两次减速')+' · 对准目标艇，在可通航水面缓速贴到艇身',routes,notes,choice,critical:true};
  if(a.choice==='air'){
   routes=['○ 内礁进场','◇ 外沙洲进场'];notes=['左侧圆形；选择只改提示，不转向。','右侧菱形；选择只改提示，不转向。'];choice=a.preferAir==='airReef'?1:2;
   hint=a.flight?key('left')+'/'+key('right')+' 转向 · '+key('up')+'/'+key('down')+' 升降 · 飞进真正航标':'低空进场 · 前段选航线';
  }else if(a.truck&&a.s>201){
   if(a.truck.park)hint='B2 青框就位 · 松开 '+key('gas')+'，按 '+key('interact')+' 下车登艇';
   else{
    // This is actionable recovery, not the optional driving tutorial:
    // avoid falling through to generic throttle on a stopped truck.
    warning=reefDockText(a.truck.dockNav,key);
    hint=warning||'驶入 B2 青框 · '+key('brake')+' 刹停';
   }
  }else if(a.choice==='land'){
   routes=['潮滩短线','高架稳线'];notes=['较短；暗湿沙先减速，也可改走蓝标坡道。','避开湿沙，沿高架连续前进。'];choice=a.preferLand==='sand'?1:2;hint=a.truck?key('left')+'/'+key('right')+' 转方向 · 沿路标自行驶入分岔':'选陆路 · 换乘皮卡';
  }else if(a.choice==='escape'){
   routes=['沿潮滩',a.truck?'看蓝标坡道':a.queued!==null?'已预约上高架':'上高架'];notes=['留在潮滩；暗湿沙应提前减速。','从真实蓝标坡道自己向右驶上高架。'];choice=a.queued!==null?2:1;
   hint=a.truck&&a.queued!==null?'蓝标坡道在右 · 自己转进去':a.queued!==null?(a.queued===3?'已预约 · 走末段合流':'已预约 · 下一处蓝标坡道'):a.s>44&&a.s<183?key('brake')+' 湿沙减速至 '+Math.round(a.caution*3.6)+' km/h':'';
  }else if(a.choice==='sea'){
   routes=['◇ 窄礁口','○ 外圈深渠'];notes=['绕红菱形标和三道浅脊，出礁更近。','路更长，水更深；沿圆环指示走。'];choice=a.preferSea==='reef'?1:2;hint=a.craft?'选水道仅导航 · '+key('left')+'/'+key('right')+' 转艇艏':'按航标选择水道';
  }else if(ph==='air'&&a.flight){
   const f=a.flight;
   hint=f.park?parkedFlightHandoffCue(key,flightControl):f.ground?'青框在前 · '+key('brake')+' 刹停':f.near?'跑道在前 · '+key('down')+' 缓降 · '+key('brake')+' 减速':
    f.index>=0?'按 '+key('left')+'/'+key('right')+' 对准第 '+(f.index+1)+' 标 · 参考高度 '+Math.round(f.desiredY)+' u':'转向寻找跑道';
  }else if(ph==='air'){
   const mark=rings[a.nextRing],dx=(mark?.lane??0)-a.side;
   hint=a.s>-66?'自动对准降落跑道':Math.abs(dx)>2.4?(dx<0?'向左对准信标 · '+key('left'):'向右对准信标 · '+key('right')):'贴着航标飞';
  }else if(a.branch.startsWith('ramp'))hint='跨蓝标坡道 · 转到高架';
  else if(ph==='land'&&a.s>201)hint='前方 B2 换艇';
  else if(sea){
   const p=pockets.find(v=>a.s>=v.a-14&&a.s<v.d+2);
   if(a.craft&&a.sea==='reef'&&p)hint='沿水深较稳的一侧绕红菱形 · 标柱有实体';
   else if(a.sea==='reef'&&p)hint=p.side<0?'红菱形在左 · 绕右 / '+key('right'):'红菱形在右 · 绕左 / '+key('left');
   if(a.depth<.46)warning=a.craft?'水深接近艇底 · '+key('brake')+' 减速，寻找较深水面':'水深接近艇底 · 离开红菱形';
   if(a.craft&&a.s>453){
    const z=a.craft.offset;hint='目标在'+(Math.abs(z)>2.27?'后方':Math.abs(z)<.24?'前方':z<0?'右侧':'左侧')+' · 减速靠近';
   }else if(a.s>453)hint=Math.abs(a.foeX-a.x)>2.04?(a.foeX<a.x?'向左靠近目标 · '+key('left'):'向右靠近目标 · '+key('right')):'已对准 · 贴近截获';
  }
  // Keep this grounded in the actual heading even while the optional
  // route-choice tips are still on screen. They don't steer the craft.
  if(sea&&a.shoalGuide){
   const q=a.shoalGuide,prep=a.depth<.46?'水深接近艇底':'航迹前方水浅';
   warning=prep+' · '+key('brake')+' 减速';
   if(q.side)warning+='，'+(q.side==='left'?'左前':'右前')+'较深（'+key(q.side)+' 转向）';
   else if(q.nearbyRed)warning+='，注意邻近红菱形标柱';
  }
  if(sea&&!warning&&!a.handoffSteerHeld&&a.fixtureAhead)warning=waterFixtureText(a.fixtureAhead,key);
  if(sea&&a.craft?.fixtureEscape){
   const e=a.craft.fixtureEscape,b=key('brake'),g=key('gas');
   warning=e.rearBlocked?'艇尾退路受阻 · 松开 '+b+'，观察周围或重试':e.finished?'已退开 · 松开 '+b+'，再 '+g+' 配合转向绕开':e.active?'正在低速退离 · 松开 '+b+' 即停':e.distance>.04?'已退离一段 · 可长按 '+b+' 继续，或 '+g+' 配合转向绕开':'艇艏被实体卡住 · 松开 '+g+'，重新长按 '+b+' 退离';
  }
  if(a.truck?.rearContact)warning=(a.truck.rearContact==='parked-player-airframe'?'倒车撞到停放的飞机':'车尾撞停')+' · 松开 '+key('brake')+'，按 '+key('gas')+' 前进离开';
  else if(a.hit)warning=a.hitType==='shoal'?'浅礁托底 · 等艇退开再绕行':a.hitType==='bog'?'湿沙打滑 · '+key('brake')+' 倒车脱困，再低速走':a.truck?'撞停 · '+key('brake')+' 倒车退离':'撞停 · 等待重新起步';
  return {status,routes,notes,choice,hint,warning,critical:!!warning||Boolean(a.flight?.ground||a.flight?.park)||sea&&a.s>453||a.choice==='air'}
 }
})
