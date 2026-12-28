import {makePolarTerrainField,makePolarAirTerrainShell} from './actual-air-terrain-contact.mjs';
import {displayedGameNoseSpeed} from '../game-nose-motion.mjs';
import {pursuitCandidate} from '../maps/sea-pursuit.mjs'
import {polarDisplayedGroundSpeed,polarKnownTargetReadout} from './actual-water-readout.mjs'
import {airBoostText} from '../arcade-air-boost.mjs'
import {parkedFlightHandoffCue} from '../game-flight-pointer.mjs';
import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,stageName,label,rings,target,anchor,tunnel,course,clamp} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {unconfirmedSeaCue,quietFirstFloatCue} from './sea-cues.mjs'
import {polarFixtureLookahead,waterFixtureText} from '../maps/water-fixture-lookahead.mjs'
import {polarCanDock,polarTruckReversePending} from './polar-free-pickup.mjs'
import {polarFlightAdvice,polarRunwayCue} from './polar-world-flight.mjs'
const failures={air:'polar-missed',timeout:'polar-timeout',unidentified:'polar-unidentified',decoy:'polar-decoy',overshoot:'polar-missed'};
const pierReverseText=(mode,brake,obstacle='挡板')=>{
 if(mode==='stop')return '艇首贴住'+obstacle+' · 按 '+brake+' 再松开，重按倒离';
 if(mode==='release')return '艇已停稳 · 松开 '+brake+'，再按住倒离';
 if(mode==='ready')return '按住 '+brake+' 低速倒离'+obstacle;
 if(mode==='backing')return '艇正在倒离 · 松开 '+brake+' 停止';
 if(mode==='blocked')return '艇尾无净空 · 已停止倒离';
 if(mode==='clear')return '已倒开 · 松开 '+brake+'，转向绕行';
 return null;
};
const messages={'polar-timeout':'行动时间用完。可走常亮隧道，或通过扫灯锚点加时。','polar-unidentified':'未识别真船。确认两枚实框信标，或在海上减速补扫。','polar-decoy':'跟到假灯，未入藏。核对真船的灯形和刻痕，再靠近。','polar-missed':'驶过真船了。提前按灯号调整位置。'}
export const polar=Object.freeze({
 bindSceneGeometry:(r,models,_world,scene)=>{r.polarTerrainShell=makePolarAirTerrainShell(models.polarAirTerrainModel,makePolarTerrainField(scene));},
 id:'polar-lantern-bay',options:Object.freeze({freeFlight:true,freeLand:true,freeWater:true}),step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'polar-timeout',missed:'polar-missed',label:'极夜灯湾',number:'05',shadows:false,
 ride:{speed:{0:35,5:17.3},bonus:6,freeTransfer:true,purpose:{0:'自行飞过两个真信标才能在降落后提前识别目标艇。',2:'自己开向扫灯近路或常亮隧道，保留实路与扫灯计时。',5:'从浪湾换艇，自行转艇艏与加减速。辨认船灯，横流会改变实际航迹。'}},
 rearCheck:r=>r.stage==='land'&&!!r.polarTruck,
 driverView:r=>(r.stage==='air'&&r.freeFlight===true&&Boolean(r.polarPlane))||(r.stage==='land'&&Boolean(r.polarTruck))||
  (r.stage==='sea'&&r.freeWater===true&&Boolean(r.polarSki)),
 pace:{air:35,truck:16.05,ski:19},inputs:['gas','brake','left','right','up','down','interact','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,interact,climb=up,descend=down}={})=>({jam,action,gas,brake,left,right,climb,descend,interact}),
 prepare:(race,key,settings={},visualShell)=>{
  race.tokenSeed=Array.from(key).reduce((n,c)=>n+c.charCodeAt(0),0)%2;
  if(race.setPhysicalFinish(settings.physicalFinish===true)&&race.physicalFinish&&typeof visualShell==='function')
   race.setPolarRecoveryShell(visualShell)
 },
 allowedLimit:r=>LIMIT+r.bonus,
 failure:r=>failures[r.reason]||'polar-missed',
 failureText:(r,scene)=>scene?.flightFailure==='wing-touch'?'机翼碰到极夜跑道。进场先回正，缓降并在青框内停稳；重试仍是同一件实物。':r.flightFailure?'未能安全停稳。在跑道上缓降、青框内停稳再离机；重试仍是同一件实物。':(messages[r.reason]||messages['polar-missed'])+' 重试仍是同一件实物。',
 sceneMode:(toggle,reduce)=>toggle||reduce,
 atmosphereLabel:(toggle,reduce)=>'灯光：'+(toggle||reduce?'常亮':'扫灯')+(reduce?' · 低动效':''),
 locate:r=>r.sea==='quiet'?'sea:polar-quiet':r.sea==='rapid'||!r.freeWater?'sea:polar-rapid':'sea:polar-open',
 project:r=>{
  const f=r.rival(),ph=r.stage,activeRoad=r.polarTruck?r.activeRoad:r.land;
  const k=r.polarSki;
  const identified=ph==='sea'&&r.confirmed===true&&r.pursuit;
  const nearby=identified?pursuitCandidate(r.pursuit,r.location.x):null;
  const pursuitIdentity=nearby?{different:nearby!==f,nearby:nearby.symbol+' '+nearby.code,verified:f.symbol+' '+f.code}:null;
  // Keep the longitudinal objective for the existing scan/route logic.
  // The HUD's target distance is the known real carrier's world gap,
  // even if the player steered through open water without choosing a lane.
  const physicalRecovery=r.collisionRecoveryRead();
  const readout=polarKnownTargetReadout({identified,own:r.location,visibleTarget:physicalRecovery??f});
  const ground=polarDisplayedGroundSpeed(r);
  const craft=k?{heading:(Math.round(-k.yaw*180/Math.PI)+360)%360,ground,depth:null,pierBack:k.pierBack?.mode??null,...(k.pierBack?.obstacle==='bank'?{escapeObstacle:'bank'}:{}),
   bearing:readout.bearing}:null;
  const plane=ph==='air'?r.polarPlane:null;
  return {craft,physicalGroundSpeed:ph==='sea'&&k?ground:undefined,activeRoad,contactFinish:r.physicalFinish,physicalRecovery,fixtureAhead:k?polarFixtureLookahead(r):null,truck:r.polarTruck?{park:polarCanDock(r),contact:r.polarTruck.contact,backing:r.v<-.04,reversePending:polarTruckReversePending(r),rearAirframe:r.hit?.id==='parked-player-airframe'&&r.hit.sign<0}:null,flight:plane?{...polarFlightAdvice(plane),speed:displayedGameNoseSpeed(plane,plane?.v),vertical:plane.dy,boost:r.boostRead()}:null,
   cockpitPose:plane?{pitch:plane.pitch,bank:plane.bank,routeText:'真信标 '+r.passes+'/3'}:null,flightFailure:r.flightFailure,d:r.d,branch:r.branch,nextRing:r.marks.length,side:r.offset,height:r.height,timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),pursuitIdentity,objectiveDistance:readout.objectiveDistance,recoveryPath:r.recoveryPath,x:r.location.x,objective:r.sea?f.s-r.s:null,
   name:ph==='land'&&activeRoad?label[activeRoad]:ph==='sea'&&r.sea?label[r.sea]:ph==='sea'&&r.polarSki?'开阔水面':stageName[ph],
   token:r.token,confirmed:r.confirmed,decodeProgress:r.decodeProgress,decoySeen:r.decoySeen,mark:f.mark,symbol:f.symbol,code:f.code,
   caution:r.caution,bonus:r.bonus,anchorLit:r.anchorLit,anchorPassed:r.anchorPassed,wind:r.wind,altitude:r.location.y,
   fraction:clamp(r.d/course[r.branch][1])}
 },
 describe:(a,key,{flightControl}={})=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  const code=a.confirmed?'真目标 '+a.symbol+' '+a.code:'未锁定 · 海上可补扫';
  let statusNote=null;
  let status=air?'高度 '+Math.round(a.altitude)+' u'+(a.flight?' · 航向 '+String(a.flight.heading).padStart(3,'0')+'°':'')+' · 真信标 '+a.passes+'/3':land?(a.bonus?'锚点时间 +'+a.bonus+' 秒':a.truck?.backing?'倒车 · 观察后方':'灯塔陆线'):code;
  const boostMenu=airBoostText(a.flight?.boost,key('boost'));if(boostMenu)status+=' · '+boostMenu;
  let routes=null,notes=null,choice=1,hint='',warning='';
  if(sea&&a.physicalRecovery?.contact)return {status:'目标艇已停机 · 等两艇停稳',warning:'已确认实碰 · 目标艇失效，待两艇停稳后回收',routes,notes,choice,critical:true};
  if(sea&&a.contactFinish&&a.pursuit?.ready&&!a.hit&&a.confirmed&&!a.pursuitIdentity?.different&&a.craft?.escapeObstacle!=='bank')return {status,warning:(a.pursuit.hp===0?'目标已失力':'已两次减速')+' · 对准目标艇，在可通航水面缓速贴到艇身',routes,notes,choice,critical:true};
  if(air&&a.flight){
   const f=a.flight;
   hint=f.park?parkedFlightHandoffCue(key,flightControl):f.ground?'青框内 '+key('brake')+' 刹停':f.near?polarRunwayCue(f,key):
    f.i>=0?rings[f.i].name+' · '+key('left')+'/'+key('right')+' 转向 · 目标高度 '+Math.round(f.aimHeight)+' u · 忽略断线 × 标':'自行对正跑道';
  }else if(air){
   const mark=rings[a.nextRing];
   if(mark){
    const dx=mark.lane-a.side,dy=mark.h-a.height;
    const cue=Math.abs(dx)>1.7?(dx<0?key('left')+' 左移':key('right')+' 右移'):Math.abs(dy)>1.6?(dy>0?key('up')+' 爬升':key('down')+' 下降'):'沿实框穿过';
    hint=mark.name+' · '+cue+' · 忽略断线 × 标';
   }else hint='已确认 '+a.passes+'/3 · 准备降落';
   if(a.d>course.air[1]-75)hint='自动对准跑道 · 换乘不扣时';
  }else if(apron||land&&!a.land){
   routes=['扫灯近路','常亮隧道'];notes=['扫灯照到锚点时走对车道，可获额外 6 秒。','全程稳定照明，无需依赖扫灯。'];choice=a.preferLand==='switchback'?1:2;
   hint=apron?'降落换乘不扣时 · 看陆路提示':a.truck?key('left')+'/'+key('right')+' 转方向 · 看牌自行驶入岔路':'过岔口前选陆路';
  }else if(land){
   if(a.truck&&a.s>125)hint=a.truck.park?'B2 青框就位 · 松开 '+key('gas')+'，按 '+key('interact')+' 下车登艇':a.truck.reversePending?'松开 '+key('brake')+'，让车停稳后再确认':'驶入 B2 青框 · '+key('brake')+' 刹停';
   else if(a.hit&&a.truck){warning='撞停 · '+key('brake')+' 倒车退出';hint=warning;}
   else if(a.activeRoad==='switchback'&&a.d>anchor.s-23&&!a.anchorPassed){
    const side=Math.abs(anchor.lane-a.side)<=1.06?'保持左线':anchor.lane<a.side?key('left')+' 靠左':key('right')+' 稍向右';
    hint=(a.anchorLit?'□ 锚点开放 +6 秒':'□ 等待扫灯照锚点')+' · '+side+'，不必停车';
   }else if(a.activeRoad==='scenic'&&a.d>tunnel.from-14&&a.d<tunnel.to)hint='▰ 常亮隧道 · 保持车道';
   else if(a.activeRoad&&a.d>=course[a.branch][1]-18)hint='前方下水点 · 转乘不扣时';
   else if(a.d<anchor.s&&a.activeRoad==='switchback'&&a.caution<12.2)hint=key('brake')+' 弯前减速至 '+Math.round(a.caution*3.6)+' km/h';
  }else if(dock||sea&&!a.sea){
   routes=['○ 防波稳线','△ 外水快线'];notes=['方浮台附近注意横流，留出艇身空间。','较快；修正侧流，绕过两组浮台。'];choice=a.preferSea==='quiet'?1:2;
   hint=dock?'换艇不扣时 · '+code:a.craft?'选水路仅提示 · '+key('left')+'/'+key('right')+' 转艇艏':'任选水路 · '+code;
  }else if(sea){
   if(a.sea==='quiet'&&a.craft)hint=quietFirstFloatCue(a,key);
   else if(a.sea==='quiet'&&a.s>258&&a.s<297)hint=a.side>-2.2?key('left')+' 向左绕浮台':'保持左线绕行';
   if(a.sea==='rapid'&&a.s>261&&a.s<306)hint=a.side<2.75?key('right')+' 向右绕第一组':'保持右线';
   if(a.sea==='rapid'&&a.s>329&&a.s<373)hint=a.side>-2.56?key('left')+' 向左绕第二组':'保持左线';
   const cue=unconfirmedSeaCue(a,key);
   if(cue){hint=cue.text;if(cue.kind==='float'&&!a.hit)warning=hint;}
   if(a.confirmed&&a.s>377){
    const x=a.foeX-a.x;
    if(a.craft&&a.craft.bearing!==null){
     const z=a.craft.bearing,where=Math.abs(z)>2.22?'后方':Math.abs(z)<.23?'前方':z<0?'右侧':'左侧';
     hint='已认出真目标在'+where+' · '+code;
    }else hint=(a.decoySeen?'假灯已排除 · ':'')+(Math.abs(x)>1.62?(x<0?key('left')+' 靠左':key('right')+' 靠右'):'保持航向拦截')+' · '+code;
   }
  }
  // The actual parked airframe blocks reverse before a route is chosen.
  // A confirmed reverse impact needs a forward escape, not generic auto recoil.
  if(land&&a.truck?.rearAirframe)warning=hint='倒车撞到停放的飞机 · 松开 '+key('brake')+'，按 '+key('gas')+' 前进离开';
  const figures=sea?'真信标 '+a.passes+'/3　'+(a.confirmed?'已识别 '+a.mark+'／'+a.code:'等待辨别'):'真信标 '+a.passes+'/3　碰撞 '+a.strikes+' 次';
  if(sea&&a.craft){
   const openScan=!a.sea?unconfirmedSeaCue(a,key):null;
   if(a.hit)warning='触到实体 · 等艇退开后重新转向';
   else if(a.craft.pierBack)warning=pierReverseText(a.craft.pierBack,key('brake'),a.craft.escapeObstacle==='bank'?'浅岸':'挡板');
   else if(a.fixtureAhead&&!a.handoffSteerHeld)warning=waterFixtureText(a.fixtureAhead,key);
   else if(openScan)hint=openScan.text;
   else if(!a.confirmed&&a.s>345&&a.decodeProgress>0)warning='保持当前低速 · 识别尚未完成';
   if(!a.hit&&!a.confirmed&&a.s<=345&&!hint)hint=key('left')+'/'+key('right')+' 转艇艏 · '+key('brake')+' 收油减速';
   if(!a.hit&&!a.confirmed&&a.s>223&&a.s<342)statusNote=a.craft.ground>=0?('航向 '+String(a.craft.heading).padStart(3,'0')+'° · '+code):null;
  }
  return {status:statusNote||status,routes,notes,choice,hint,warning,figures,critical:sea&&(!!a.craft?.pierBack||a.s>343||a.decoySeen||a.fixtureAhead&&!a.handoffSteerHeld)||air}
 }
})
