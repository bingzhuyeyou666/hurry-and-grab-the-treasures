import {buildWorld} from './art.mjs'
import {assemble} from './fleet.mjs'
import {initPhysics,Race} from './sim.mjs'
import {DT,LIMIT,stageName,label,pockets,rings,target,clamp} from './routes.mjs'
import {pilot} from './pilot.mjs'
export const reef=Object.freeze({
 id:'white-reef-lagoon',step:DT,limit:LIMIT,initPhysics,Race,assemble,buildWorld,pilot,
 timeout:'reef-timeout',missed:'reef-missed',label:'白礁泻湖',number:'04',
 ride:{speed:{0:32,2:[16,14.4],5:[17.4,18.3]},purpose:{0:'在进场初段选择圆圈内礁或菱形外沙洲。',2:'潮滩湿沙须减速，可从蓝标坡道上高架。',5:'从泻湖栈桥换艇；外圈更深，窄礁口低水深会托底。'}},
 pace:{air:32,truck:16,ski:18.3},inputs:['gas','brake','left','right','jam','action'],
 controls:({jam,action,gas,brake,left,right}={})=>({jam,action,gas,brake,left,right}),
 locate:r=>r.sea==='reef'?'sea:reef-channel':'sea:reef-outer',
 project:r=>{
  const f=r.rival(),phase=r.stage,choice=phase==='air'&&!r.airline?'air':phase==='apron'||phase==='land'&&!r.land?'land':phase==='land'&&r.branch==='sand'?'escape':phase==='dock'||phase==='sea'&&!r.sea?'sea':null;
  return {d:r.d,branch:r.branch,nextRing:r.marks.length,side:r.offset,timeInStage:r.timeInStage,foeX:f.x,pursuit:r.pursuitRead(),recoveryPath:r.recoveryPath,x:r.location.x,objective:r.sea?f.s-r.s:null,
   name:phase==='land'&&r.land?r.branch.startsWith('ramp')?'蓝标坡道':label[r.branch]:phase==='sea'&&r.sea?label[r.sea]:stageName[phase],
   choice,preferAir:r.preferAir,airline:r.airline,depth:r.depth,wet:r.wetness,groundings:r.groundings,queued:r.esc,divert:r.divert,hitType:r.hit?.type||null,caution:r.caution,
   fraction:phase==='air'?clamp((r.s+278)/268):phase==='land'?clamp(r.s/215):phase==='sea'?clamp((r.s-226)/(f.s-226)):1}
 },
 describe:(a,key)=>{
  const ph=a.phase,sea=ph==='sea';
  let status=ph==='air'?(a.airline?(a.airline==='airReef'?'○ ':'◇ ')+label[a.airline]:'选择进场线')+' · 信标 '+a.passes+'/3':sea?'水深 '+a.depth.toFixed(2)+' · 托底 '+a.groundings+' 次':a.branch==='sand'?(a.wet>.06?'湿沙 · 提前减速':'潮滩 · 蓝标可上高架'):'可用航线';
  let routes=null,notes=null,choice=1,hint='',warning='';
  if(a.choice==='air'){
   routes=['○ 内礁进场','◇ 外沙洲进场'];notes=['跟 1 号圆圈，从左线低空越内湾。','跟 2 号菱形，从右线沿外沙洲。'];choice=a.preferAir==='airReef'?1:2;hint='低空进场 · 前段选航线';
  }else if(a.choice==='land'){
   routes=['潮滩短线','高架稳线'];notes=['较短；暗湿沙先减速，也可改走蓝标坡道。','避开湿沙，沿高架连续前进。'];choice=a.preferLand==='sand'?1:2;hint='选陆路 · 换乘皮卡';
  }else if(a.choice==='escape'){
   routes=['沿潮滩',a.queued!==null?'已预约上高架':'上高架'];notes=['留在潮滩；也可以取消上桥预约。','沿下一处蓝标坡道上高架，晚了走末段合流。'];choice=a.queued!==null?2:1;
   hint=a.queued!==null?(a.queued===3?'已预约 · 走末段合流':'已预约 · 下一处蓝标坡道'):a.s>44&&a.s<183?key('brake')+' 湿沙减速至 '+Math.round(a.caution*3.6)+' km/h':'';
  }else if(a.choice==='sea'){
   routes=['◇ 窄礁口','○ 外圈深渠'];notes=['绕红菱形标和三道浅脊，出礁更近。','路更长，水更深；沿圆环指示走。'];choice=a.preferSea==='reef'?1:2;hint='按航标选择水道';
  }else if(ph==='air'){
   const mark=rings[a.nextRing],dx=(mark?.lane??0)-a.side;
   hint=a.s>-66?'自动对准降落跑道':Math.abs(dx)>2.4?(dx<0?'向左对准信标 · '+key('left'):'向右对准信标 · '+key('right')):'贴着航标飞';
  }else if(a.branch.startsWith('ramp'))hint='跨蓝标坡道 · 转到高架';
  else if(ph==='land'&&a.s>201)hint='前方 B2 换艇';
  else if(sea){
   const p=pockets.find(v=>a.s>=v.a-14&&a.s<v.d+2);
   if(a.sea==='reef'&&p)hint=p.side<0?'红菱形在左 · 绕右 / '+key('right'):'红菱形在右 · 绕左 / '+key('left');
   if(a.depth<.46)warning='水深接近艇底 · 离开红菱形';
   if(a.s>453)hint=Math.abs(a.foeX-a.x)>2.04?(a.foeX<a.x?'向左靠近目标 · '+key('left'):'向右靠近目标 · '+key('right')):'已对准 · 贴近截获';
  }
  if(a.hit)warning=a.hitType==='shoal'?'浅礁托底 · 退后绕开红菱形':a.hitType==='bog'?'湿沙打滑 · 减速再起步':'撞停 · 等待重新起步';
  return {status,routes,notes,choice,hint,warning,critical:!!warning||sea&&a.s>453||a.choice==='air'}
 }
})
