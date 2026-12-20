import {interceptState,HAZARD} from './intercept.mjs'
import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,TIDE,stageName,label,target,clamp,rings} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {ATV,PICKUP,TRAITS,GATE_S,SLOT_X,TRIAL_DETOUR_X} from './atv-course.mjs'
export const tidal=Object.freeze({
 id:'tidal-port',options:Object.freeze({atvTrial:true}),prepare:(r,key,settings)=>{r.setLandVehicle(settings.landVehicle===ATV?ATV:PICKUP);r.setIntercept(settings.intercept===true,key)},step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'tidal-timeout',missed:'tidal-missed',
 label:'潮汐货港',number:'02',ride:{speed:{0:30,2:[14.6,14],5:[19,18]},purpose:{0:'穿过两个信标可保留潮门通行权。',2:'外堤公路较宽；穿柜捷径必须绕过右侧的窄门立柱。',5:'从 B2 码头换艇，潮门限制内港通行。'}},
 driverView:r=>r.stage==='land'&&r.landVehicle===ATV&&Boolean(r.atv),
 pace:{air:30,truck:14.6,ski:19,bike:TRAITS[ATV].max},inputs:['gas','brake','left','right','jam','action'],
 controls:({jam,action,gas,brake,left,right}={})=>({jam,action,gas,brake,left,right}),
 locate:r=>r.sea==='lock'?'sea:tidal-inner':'sea:tidal-outer',
 project:r=>{
  const f=r.rival(),phase=r.stage;
  return {intercept:interceptState(r),permit:r.permit,open:r.open,divert:r.divert,objective:r.sea?f.s-r.s:null,nextRing:r.marks.length,x:r.location.x,side:r.offset,steer:r.steer,timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),recoveryPath:r.recoveryPath,
   landVehicle:r.landVehicle,reversing:!!r.atv?.reversing,passedSlot:r.atv?.through===true,
   name:phase==='apron'&&r.landVehicle===ATV?'转乘 ATV':r.land&&phase==='land'?label[r.land]:r.sea&&phase==='sea'?label[r.sea]:stageName[phase],
   fraction:phase==='air'?clamp((r.s+277)/267):phase==='land'?clamp(r.s/239):phase==='sea'?clamp((r.s-250)/(f.s-250)):1}
 },
 describe:(a,key)=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  let status=a.permit?'信标优先通航':a.sea?a.sea==='lock'?'已获潮门放行':'外海航线':a.open?'潮窗 '+Math.max(0,TIDE-a.t).toFixed(1)+' 秒':'潮门已关闭';
  let routes=null,notes=null,choice=1,hint='',warning='';const atv=a.landVehicle===ATV;
  if(apron||land&&!a.land){routes=['穿柜捷径','外堤公路'];notes=[atv?'更短；绕第一只货柜后，走左侧 ATV 窄门。':'更短；先绕开货柜，再走门柱右侧绕行。','弯道宽，不遇封路货柜。'];choice=a.preferLand==='yard'?1:2}
  if(dock||sea&&!a.sea){routes=['潮门内港','外海防波堤'];notes=['有信标优先权或潮窗未关才可走。','稍远，不受潮门限制。'];choice=a.preferSea==='lock'?1:2}
  if(air){
   const next=rings[a.nextRing];
   hint=a.s>-65?'自动着陆':a.permit?'已获取潮门通行权':next?Math.abs(next.lane-a.side)<2.4?'保持航向，穿越信标':next.lane<a.side?'向左穿信标 · '+key('left'):'向右穿信标 · '+key('right'):'准备着陆';
  }else if(apron)hint='换乘'+(atv?'轻型 ATV':'皮卡')+' · 选定陆路';
  else if(land&&a.land==='yard'){
   if(a.s>56&&a.s<103)hint='靠左绕货柜 · '+key('left');
   else if(a.s>=103&&a.s<GATE_S+2){
    const aim=atv?SLOT_X:TRIAL_DETOUR_X;
    hint=(atv?'ATV 左窄门 · 低速微调':'皮卡右侧绕行')+' · '+(Math.abs(a.x-aim)<(atv?.075:.16)?'保持直行':a.x<aim?'向右 '+key('right'):'向左 '+key('left'));
   }else if(a.s>=GATE_S+2&&a.s<157)hint=(atv&&a.passedSlot&&a.s<GATE_S+12?'已通过窄门，':'')+'靠右绕开第二只货柜 · '+key('right');
   else hint='沿堆场追进港区';
  }
  else if(dock)hint='换乘摩托艇 · '+(a.open?'选水路':'潮门关闭后自动转外海');
  else if(sea&&a.divert&&a.s<326)hint='潮窗已过 · 改走外海';
  else if(sea&&a.sea==='lock'&&a.s>337&&a.s<379)hint='靠左绕开浮台 · '+key('left');
  else if(sea&&a.s>429)hint=Math.abs(a.foeX-a.x)>2.10?(a.foeX<a.x?'向左接近目标 · '+key('left'):'向右接近目标 · '+key('right')):'保持接近 · 截住运送者';
  else if(sea)hint='沿航标航行';
  if(land&&atv){
   if(a.hit&&!a.reversing)warning='撞停 · 松开 '+key('gas')+'，长按 '+key('brake')+' 倒车';
   else if(a.reversing)warning='正在倒车 · 退开后松开 '+key('brake')+'，再绕行';
  }
  const h=a.intercept;
  const live=sea&&h?.kind&&(h.phase==='warning'||h.phase==='live'),feedback=sea&&h?.result;
  if(live){
   const info=HAZARD[h.kind],safe=h.clear<0?'左':'右',button=key(h.clear<0?'left':'right');
   warning=(h.phase==='warning'?'对手回身投放':'前方')+' '+info.glyph+info.name+' · 从'+safe+'侧绕过 '+button;
  }else if(feedback==='hit')warning='受到缓速，可继续加速 '+key('gas');
  else if(feedback==='clear')warning='已避开 · 重新对准目标艇';
  return {status,routes,notes,choice,hint,warning,critical:Boolean(live||feedback)||sea&&a.s>429||land&&a.land==='yard'&&a.s>=103&&a.s<140}
 }
})
