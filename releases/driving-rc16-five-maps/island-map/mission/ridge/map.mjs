import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,stageName,label,rings,course,target,clamp} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {brakePreview} from './brake-preview.mjs'
export const ridge=Object.freeze({
 id:'ridge-reservoir',step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'ridge-timeout',missed:'ridge-missed',
 label:'云脊水库',number:'03',ride:{speed:{0:35,5:17.3},purpose:{0:'用升降和横移对准山谷信标。',2:'下坡车速随坡度与路线变化；回头弯看建议速度。',5:'从水库坡道换艇；顺流／逆流会改变推进距离。'}},
 pace:{air:35,truck:16.05,ski:19},inputs:['gas','brake','left','right','up','down','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,climb=up,descend=down}={})=>({jam,action,gas,brake,left,right,climb,descend}),
 locate:r=>r.sea==='quiet'?'sea:ridge-quiet':'sea:ridge-rapid',
 project:r=>{
  const f=r.rival(),phase=r.stage;
  return {d:r.d,height:r.height,targetHeight:r.location.y,caution:r.caution,skid:r.skid,wind:r.wind,objective:r.sea?f.s-r.s:null,
   nextRing:r.marks.length,x:r.location.x,side:r.offset,
   timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),recoveryPath:r.recoveryPath,name:r.land&&phase==='land'?label[r.land]:r.sea&&phase==='sea'?label[r.sea]:stageName[phase],
   fraction:clamp(r.d/course[r.branch][1])}
 },
 describe:(a,key,{guide=true}={})=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  let status=air?'高度 '+Math.round(a.targetHeight)+' · 信标 '+a.passes+'/3':land?'下行高度 '+Math.round(a.targetHeight):
   sea&&a.sea==='rapid'?'顺流 '+(Math.abs(a.wind.across)<.55?'趋稳':a.wind.across>0?'向右推':'向左推'):sea&&a.sea?'逆流稳线':'坡道衔接';
  let routes=null,notes=null,choice=1,hint='';
  if(apron||land&&!a.land){routes=['回头弯','观景长路'];notes=['路线短，但需提前降到提示速度。','宽阔下坡，速度更稳。'];choice=a.preferLand==='switchback'?1:2}
  if(dock||sea&&!a.sea){routes=['逆流稳线','顺流远线'];notes=['近；左绕浮台。','水流更强，先右后左绕两组浮台。'];choice=a.preferSea==='quiet'?1:2}
  if(air){
   const mark=rings[a.nextRing];
   if(mark){
    const dx=mark.lane-a.side,dy=mark.h-a.height;
    hint=Math.abs(dx)>2.4?(dx<0?'向左对准信标 · '+key('left'):'向右对准信标 · '+key('right')):
     Math.abs(dy)>2.5?(dy>0?'爬升穿标 · '+key('up'):'下降穿标 · '+key('down')):'保持航向通过信标';
   }
   if(a.d>course.air[1]-106)hint='自动对准山口跑道';
  }else if(apron)hint='换乘皮卡 · 选下山路';
  else if(land&&a.land){
   if(a.land==='switchback'){
    const bend=guide&&brakePreview(a.d,a.v);
    if(bend){
     const corner=(bend.ahead?'前方':'')+bend.turn+'回头弯';
     hint=corner+' · '+(bend.over?key('brake')+' 减至 '+bend.kph+' km/h':'保持低速');
    }else if(a.caution<12.2)hint=key('brake')+' 弯前减速至 '+Math.round(a.caution*3.6)+' km/h';
   }
   if(a.d>=course[a.land][1]-18)hint='前方 B2 下水点';
  }else if(dock)hint='坡道换艇 · 选择水路';
  else if(sea){
   if(a.sea==='quiet'&&a.s>211&&a.s<251)hint='向左绕浮台 · '+key('left');
   if(a.sea==='rapid'&&a.s>228&&a.s<268)hint='向右绕第一组浮台 · '+key('right');
   if(a.sea==='rapid'&&a.s>289&&a.s<327)hint='向左绕第二组浮台 · '+key('left');
   if(a.s>393)hint=Math.abs(a.foeX-a.x)>2.05?(a.foeX<a.x?'从左靠近目标 · '+key('left'):'从右靠近目标 · '+key('right')):'向前截住运送艇';
  }
  return {status,routes,notes,choice,hint,critical:(land&&a.land==='switchback'&&a.caution<12.2)||(sea&&a.s>393)}
 }
})
