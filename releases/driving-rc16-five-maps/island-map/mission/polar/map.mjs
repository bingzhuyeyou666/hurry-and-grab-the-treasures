import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,stageName,label,rings,target,anchor,tunnel,course,clamp} from './routes.mjs'
import {pilot} from './pilot.mjs'
import {unconfirmedSeaCue} from './sea-cues.mjs'
const failures={timeout:'polar-timeout',unidentified:'polar-unidentified',decoy:'polar-decoy',overshoot:'polar-missed'};
const messages={'polar-timeout':'行动时间用完。可走常亮隧道，或通过扫灯锚点加时。','polar-unidentified':'未识别真船。确认两枚实框信标，或在海上减速补扫。','polar-decoy':'跟到假灯，未入藏。核对真船的灯形和刻痕，再靠近。','polar-missed':'驶过真船了。提前按灯号调整位置。'}
export const polar=Object.freeze({
 id:'polar-lantern-bay',step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'polar-timeout',missed:'polar-missed',label:'极夜灯湾',number:'05',shadows:false,
 ride:{speed:{0:35,5:17.3},bonus:6,freeTransfer:true,purpose:{0:'两个真信标可提前识别目标艇。',2:'可走扫灯近路或常亮隧道；车速随路线变化。',5:'从浪湾换艇；看船灯形状与刻痕，水流会改变推进距离。'}},
 pace:{air:35,truck:16.05,ski:19},inputs:['gas','brake','left','right','up','down','jam','action'],
 controls:({jam,action,gas,brake,left,right,up,down,climb=up,descend=down}={})=>({jam,action,gas,brake,left,right,climb,descend}),
 prepare:(race,key)=>{race.tokenSeed=Array.from(key).reduce((n,c)=>n+c.charCodeAt(0),0)%2},
 allowedLimit:r=>LIMIT+r.bonus,
 failure:r=>failures[r.reason]||'polar-missed',
 failureText:r=>(messages[r.reason]||messages['polar-missed'])+' 重试仍是同一件实物。',
 sceneMode:(toggle,reduce)=>toggle||reduce,
 atmosphereLabel:(toggle,reduce)=>'灯光：'+(toggle||reduce?'常亮':'扫灯')+(reduce?' · 低动效':''),
 locate:r=>r.sea==='quiet'?'sea:polar-quiet':'sea:polar-rapid',
 project:r=>{
  const f=r.rival(),ph=r.stage;
  return {d:r.d,branch:r.branch,nextRing:r.marks.length,side:r.offset,height:r.height,timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),recoveryPath:r.recoveryPath,x:r.location.x,objective:r.sea?f.s-r.s:null,
   name:ph==='land'&&r.land?label[r.land]:ph==='sea'&&r.sea?label[r.sea]:stageName[ph],
   token:r.token,confirmed:r.confirmed,decodeProgress:r.decodeProgress,decoySeen:r.decoySeen,mark:f.mark,symbol:f.symbol,code:f.code,
   caution:r.caution,bonus:r.bonus,anchorLit:r.anchorLit,anchorPassed:r.anchorPassed,wind:r.wind,altitude:r.location.y,
   fraction:clamp(r.d/course[r.branch][1])}
 },
 describe:(a,key)=>{
  const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
  const code=a.confirmed?'真目标 '+a.symbol+' '+a.code:'未锁定 · 海上可补扫';
  const status=air?'高度 '+Math.round(a.altitude)+' · 真信标 '+a.passes+'/3':land?(a.bonus?'锚点时间 +'+a.bonus+' 秒':'灯塔陆线'):code;
  let routes=null,notes=null,choice=1,hint='',warning='';
  if(air){
   const mark=rings[a.nextRing];
   if(mark){
    const dx=mark.lane-a.side,dy=mark.h-a.height;
    const cue=Math.abs(dx)>1.7?(dx<0?key('left')+' 左移':key('right')+' 右移'):Math.abs(dy)>1.6?(dy>0?key('up')+' 爬升':key('down')+' 下降'):'沿实框穿过';
    hint=mark.name+' · '+cue+' · 忽略断线 × 标';
   }else hint='已确认 '+a.passes+'/3 · 准备降落';
   if(a.d>course.air[1]-75)hint='自动对准跑道 · 换乘不扣时';
  }else if(apron||land&&!a.land){
   routes=['扫灯近路','常亮隧道'];notes=['扫灯照到锚点时走对车道，可获额外 6 秒。','全程稳定照明，无需依赖扫灯。'];choice=a.preferLand==='switchback'?1:2;
   hint=apron?'降落换乘不扣时 · 选陆路':'过岔口前选陆路';
  }else if(land){
   if(a.land==='switchback'&&a.d>anchor.s-23&&!a.anchorPassed){
    const side=Math.abs(anchor.lane-a.side)<=1.06?'保持左线':anchor.lane<a.side?key('left')+' 靠左':key('right')+' 稍向右';
    hint=(a.anchorLit?'□ 锚点开放 +6 秒':'□ 等待扫灯照锚点')+' · '+side+'，不必停车';
   }else if(a.land==='scenic'&&a.d>tunnel.from-14&&a.d<tunnel.to)hint='▰ 常亮隧道 · 保持车道';
   else if(a.d>=course[a.branch][1]-18)hint='前方下水点 · 转乘不扣时';
   else if(a.d<anchor.s&&a.land==='switchback'&&a.caution<12.2)hint=key('brake')+' 弯前减速至 '+Math.round(a.caution*3.6)+' km/h';
  }else if(dock||sea&&!a.sea){
   routes=['○ 防波稳线','△ 外水快线'];notes=['方浮台向左绕过；靠防波侧稳。','较快；修正侧流，绕过两组浮台。'];choice=a.preferSea==='quiet'?1:2;
   hint=dock?'换艇不扣时 · '+code:'任选水路 · '+code;
  }else if(sea){
   if(a.sea==='quiet'&&a.s>258&&a.s<297)hint=a.side>-2.2?key('left')+' 向左绕浮台':'保持左线绕行';
   if(a.sea==='rapid'&&a.s>261&&a.s<306)hint=a.side<2.75?key('right')+' 向右绕第一组':'保持右线';
   if(a.sea==='rapid'&&a.s>329&&a.s<373)hint=a.side>-2.56?key('left')+' 向左绕第二组':'保持左线';
   const cue=unconfirmedSeaCue(a,key);
   if(cue){hint=cue.text;if(cue.kind==='float'&&!a.hit)warning=hint;}
   if(a.confirmed&&a.s>377){
    const x=a.foeX-a.x;
    hint=(a.decoySeen?'假灯已排除 · ':'')+(Math.abs(x)>1.62?(x<0?key('left')+' 靠左':key('right')+' 靠右'):'保持航向拦截')+' · '+code;
   }
  }
  const figures=sea?'真信标 '+a.passes+'/3　'+(a.confirmed?'已识别 '+a.mark+'／'+a.code:'等待辨别'):'真信标 '+a.passes+'/3　碰撞 '+a.strikes+' 次';
  return {status,routes,notes,choice,hint,warning,figures,critical:sea&&(a.s>343||a.decoySeen)||air}
 }
})
