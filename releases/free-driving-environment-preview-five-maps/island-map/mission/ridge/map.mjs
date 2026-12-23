import {airBoostText} from '../arcade-air-boost.mjs'
import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,stageName,label,rings,course,target,clamp} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {brakePreview} from './brake-preview.mjs'
import {meshHeight} from './terrain-data.mjs'
export const ridge=Object.freeze({
 id:'ridge-reservoir',prepare:(r,_key,settings)=>r.setPhysicalFinish(settings.physicalFinish===true),options:Object.freeze({freeFlight:true,freeWater:true,freeTruck:true}),step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'ridge-timeout',missed:'ridge-missed',
 failure:r=>r.airFailure?'ridge-missed':null,
 failureText:(r,scene)=>scene?.airFailure?'未能在山口跑道安全停稳。越过真实山体，沿找得到的跑道降落，停进青框后可换乘。同一目标可重试。':null,
 label:'云脊水库',number:'03',ride:{speed:{0:35,5:17.3},purpose:{0:'转头和升降通过真实山谷信标，降落停稳后换车。',2:'下坡车速随坡度与路线变化；回头弯看建议速度。',5:'从水库坡道换艇；顺流／逆流会改变推进距离。'}},
 driverView:r=>(r.stage==='air'&&r.freeFlight===true&&Boolean(r.ridgePlane))||(r.stage==='land'&&Boolean(r.ridgeTruck))||(r.stage==='sea'&&Boolean(r.ridgeSki)&&!r.physicalRecovery?.contact),
 pace:{air:35,truck:16.05,ski:19},inputs:['gas','brake','left','right','up','down','interact','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,interact,climb=up,descend=down}={})=>({jam,action,gas,brake,left,right,climb,descend,interact}),
 locate:r=>r.sea==='quiet'?'sea:ridge-quiet':r.sea==='rapid'?'sea:ridge-rapid':'sea:ridge-main',
 project:r=>{
  const f=r.rival(),phase=r.stage;
  const p=r.pursuitRead();
  if(p&&r.ridgeSki&&phase==='sea'){
   const steer=Math.atan2(-(f.x-r.location.x),f.s-r.s)-r.location.yaw;
   p.approachBearing=-Math.atan2(Math.sin(steer),Math.cos(steer));
  }
  const driving=r.truckRead(),activeRoad=driving?r.activeRoad:r.land;
  if(driving&&r.hit?.sign===-1)driving.rearContact=r.hit.id;
  const craft=phase==='air'?r.ridgePlane:null,air=r.flightRead();
  const worldFloor=craft?meshHeight(craft.x,-craft.z):null;
  return {driving,contactFinish:r.physicalFinish,physicalRecovery:r.collisionRecoveryRead(),reversing:!!driving?.reversing,flight:air?{...air,speed:craft?.v,boost:r.boostRead()}:null,
   cockpitPose:craft?{pitch:craft.pitch,bank:craft.bank,below:Number.isFinite(worldFloor)?craft.y-worldFloor:null}:null,airFailure:r.airFailure,d:r.d,height:r.height,targetHeight:r.location.y,caution:r.caution,skid:r.skid,wind:r.wind,objective:phase==='sea'&&r.ridgeSki?Math.hypot(f.s-r.s,f.x-r.location.x):r.sea?f.s-r.s:null,
   nextRing:r.marks.length,x:r.location.x,side:r.offset,
   timeInStage:r.timeInStage,foeX:f.x,pursuit:p,recoveryPath:r.recoveryPath,activeRoad,name:activeRoad&&phase==='land'?label[activeRoad]:r.sea&&phase==='sea'?label[r.sea]:stageName[phase],
   waterSteering:r.ridgeSki&&phase==='sea'?{yaw:r.location.yaw,groundSpeed:r.ridgeSki.groundSpeed,flow:r.wind.zone,hit:r.hit?.id??null}:null,
   fraction:clamp(r.d/course[r.branch][1])}
 },
 describe:(a,key,{guide=true}={})=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  let status=air?'高度 '+Math.round(a.targetHeight)+(a.flight?' u · 航向 '+String(a.flight.heading).padStart(3,'0')+'°':'')+' · 信标 '+a.passes+'/3':land?'下行高度 '+Math.round(a.targetHeight):
   sea&&a.waterSteering?(a.waterSteering.flow==='rapid'?'顺流 · '+(Math.abs(a.wind.across)<.55?'横流较弱':'注意横流'):a.waterSteering.flow==='quiet'?'逆流 · 注意艇速':'开阔水面'):sea&&a.sea==='rapid'?'顺流':'坡道衔接';
  const boostMenu=airBoostText(a.flight?.boost,key('boost'));if(boostMenu)status+=' · '+boostMenu;
  let routes=null,notes=null,choice=1,hint='';
  if(sea&&a.physicalRecovery?.contact)return {status:'目标艇已停机 · 等两艇停稳',warning:'已确认实碰 · 目标艇失效，待两艇停稳后回收',routes,notes,choice,critical:true};
  if(sea&&a.contactFinish&&a.pursuit?.ready&&!a.hit)return {status,warning:(a.pursuit.hp===0?'目标已失力':'已两次减速')+' · 对准目标艇，在可通航水面缓速贴到艇身',routes,notes,choice,critical:true};
  if(apron||land&&!a.land){routes=['回头弯','观景长路'];notes=['左侧回头弯较短，自己转向驶入，需提前刹车。','右侧观景长路更宽，自行转向，不会自动带路。'];choice=a.preferLand==='switchback'?1:2}
  if(dock||sea&&!a.sea&&(!a.waterSteering||a.s<195)){routes=['逆流稳线','顺流远线'];notes=['左侧青浮标，逆流较慢。此项只提示航线，不会替你转向。','右侧黄浮标，水流更强。自行驶入，可随时转向。'];choice=a.preferSea==='quiet'?1:2}
  if(air&&a.flight){
   const f=a.flight;
   if(f.park)hint='已停稳 · '+key('interact')+' 离机换乘';
   else if(f.ground)hint=f.brakeSpace>f.remaining-.15?'青框在前 · '+key('brake')+' 刹停':'低速对正青框 · '+key('left')+'/'+key('right')+' 调头，随后停车';
   else if(f.near){
    if(f.runway==='behind')hint='山口跑道在机尾方向 · 保持高度，转回后再缓降';
    else if(f.runway==='ahead')hint='山口跑道在前 · '+key('down')+' 缓降、'+key('brake')+' 减速';
    else hint='已接近山口跑道 · 先确认位置与进场方向';
   }
   else if(f.i>=0)hint='信标 '+(f.i+1)+(Math.abs(f.look)>.10?(f.look>0?' 在左':' 在右'):' 在前')+' · '+key('left')+'/'+key('right')+' 转向，'+key('up')+'/'+key('down')+' 升降';
   else hint=key('left')+'/'+key('right')+' 转向 · '+key('up')+'/'+key('down')+' 控制高度';
  }else if(air){
   const mark=rings[a.nextRing];
   if(mark){
    const dx=mark.lane-a.side,dy=mark.h-a.height;
    hint=Math.abs(dx)>2.4?(dx<0?'向左对准信标 · '+key('left'):'向右对准信标 · '+key('right')):
     Math.abs(dy)>2.5?(dy>0?'爬升穿标 · '+key('up'):'下降穿标 · '+key('down')):'保持航向通过信标';
   }
   if(a.d>course.air[1]-106)hint='自动对准山口跑道';
  }else if(apron)hint='换乘皮卡 · 选下山路';
  else if(land&&a.driving?.park)hint='已停在 B2 · '+key('interact')+' 下车换艇';
  else if(land&&a.driving?.rearContact)hint=(a.driving.rearContact==='parked-player-airframe'?'倒车撞到停放的飞机':'车尾撞停')+' · 松开 '+key('brake')+'，按 '+key('gas')+' 前进离开';
  else if(land&&a.driving?.blocked)hint='车辆碰撞 · '+key('brake')+' 按住倒开，避开挡路处';
  else if(land&&a.driving?.reversing)hint='倒车中 · '+key('left')+'/'+key('right')+' 调整车头';
  else if(land&&a.activeRoad){
   if(a.activeRoad==='switchback'){
    const bend=guide&&brakePreview(a.d,a.v);
    if(bend){
     const corner=(bend.ahead?'前方':'')+bend.turn+'回头弯';
     hint=corner+' · '+(bend.over?key('brake')+' 减至 '+bend.kph+' km/h':'保持低速');
    }else if(a.caution<12.2)hint=key('brake')+' 弯前减速至 '+Math.round(a.caution*3.6)+' km/h';
   }
   if(a.d>=course[a.activeRoad][1]-18)hint='前方 B2 · '+key('brake')+' 在青框内刹停后换艇';
  }else if(dock)hint='坡道换艇 · 选择水路提示';
  else if(sea&&a.waterSteering){
   if(a.waterSteering.hit)hint=a.waterSteering.hit==='lake-bank'?'艇底已碰到岸坡 · 等退开后再转离浅处':'碰到浮标或构筑物 · 退开后选择实际绕行方向';
   else if(a.s>393)hint='面向目标艇航行 · '+key('brake')+' 可减速调整角度';
   else if(a.waterSteering.flow)hint=key('left')+'/'+key('right')+' 转动艇艏 · 水流会另外推移航迹';
   else hint=key('gas')+' 推进 · '+key('left')+'/'+key('right')+' 转向 · '+(a.preferSea==='quiet'?'青色浮标指引逆流线':'黄色浮标指引顺流线');
  }else if(sea){
   if(a.sea==='quiet'&&a.s>211&&a.s<251)hint='向左绕浮台 · '+key('left');
   if(a.sea==='rapid'&&a.s>228&&a.s<268)hint='向右绕第一组浮台 · '+key('right');
   if(a.sea==='rapid'&&a.s>289&&a.s<327)hint='向左绕第二组浮台 · '+key('left');
   if(a.s>393)hint=Math.abs(a.foeX-a.x)>2.05?(a.foeX<a.x?'从左靠近目标 · '+key('left'):'从右靠近目标 · '+key('right')):'向前截住运送艇';
  }
  return {status,routes,notes,choice,hint,warning:a.waterSteering?.hit||a.driving?.park||a.driving?.blocked||a.driving?.reversing?hint:null,critical:Boolean(a.flight?.park||a.flight?.ground)||(land&&a.activeRoad==='switchback'&&a.caution<12.2)||(sea&&a.s>393)}
 }
})
