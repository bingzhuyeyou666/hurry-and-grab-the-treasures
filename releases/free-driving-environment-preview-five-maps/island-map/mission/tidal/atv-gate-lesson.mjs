// Optional unscored lesson, observing the existing seven actual ATV
// Rapier shapes and the original painted guide, gate and B2 parking box.
// No vehicle control, coordinates, collision geometry or rewards written.
import {ATV_GATE_GUIDE,trialSolids,SLOT_X} from './atv-course.mjs';
import {ATV_DOCK} from './atv-dock-feedback.mjs';
const lintel=trialSolids.find(x=>x.id==='atv-gate-lintel');
const OPEN={near:-lintel.center.z-lintel.half.z,far:-lintel.center.z+lintel.half.z,
 left:lintel.center.x-lintel.half.x,right:lintel.center.x+lintel.half.x,top:lintel.center.y-lintel.half.y};
const guideStart=ATV_GATE_GUIDE.s-ATV_GATE_GUIDE.length/2,guideEnd=ATV_GATE_GUIDE.s+ATV_GATE_GUIDE.length/2;
export const ATV_TRAIN_GATE_KMH=12;
const maxSpeed=ATV_TRAIN_GATE_KMH/3.6,STOP_HOLD=36,EPS=.001;
const matrix=({x,y,z,w})=>[
 [1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],
 [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],
 [2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]
];
// Exact support extent along the three world axes of the existing cuboids
// and cylinders (including the current physical front-wheel steering).
// A bounded seven-shape query, not a scene-wide scan or new collider.
export function measureATVTrainingBounds(cols){
 if(cols?.length!==7)return null;
 const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
 for(const {c} of cols){
  const shape=c.shape,p=c.translation(),q=matrix(c.rotation());
  const axes=q.map(row=>{
   if(shape.halfExtents){const h=shape.halfExtents;return Math.abs(row[0])*h.x+Math.abs(row[1])*h.y+Math.abs(row[2])*h.z}
   if(Number.isFinite(shape.radius)&&Number.isFinite(shape.halfHeight)){
    const n=Math.min(1,Math.abs(row[1]));
    return n*shape.halfHeight+shape.radius*Math.sqrt(1-n*n)
   }
   return NaN;
  });
  for(const [i,v]of [p.x,p.y,p.z].entries()){
   if(!Number.isFinite(v)||!Number.isFinite(axes[i]))return null;
   low[i]=Math.min(low[i],v-axes[i]);high[i]=Math.max(high[i],v+axes[i]);
  }
 }
 return {left:low[0],right:high[0],bottom:low[1],top:high[1],tail:-high[2],nose:-low[2]};
}
export function sampleATVGateLesson(r){
 const a=r.atv;
 return {s:r.s,x:r.location.x,yaw:a.yaw,v:r.v,speed:a.planarSpeed,
  bounds:measureATVTrainingBounds(a.cols),support:a.support.filter(w=>Number.isFinite(w.ground)&&Math.abs(w.gap)<=.035).length,
  edge:!!a.edge,hit:r.hit?.id??null,strikes:r.strikes,passedSlot:a.through===true,
  touchingGate:!!a.clearance?.id?.startsWith('atv-gate-'),park:r.parkIntent===true};
}
function apertureFits(b){return b&&b.left>=OPEN.left-EPS&&b.right<=OPEN.right+EPS&&b.top<=OPEN.top+EPS}
function b2Fits(b){const d=ATV_DOCK;return b&&b.left>=-d.half&&b.right<=d.half&&b.tail>=d.first&&b.nose<=d.last}
function readPosition(q){
 const b=q.bounds;
 return {fit:!!apertureFits(b),guide:q.s>=guideStart&&q.s<=guideEnd&&!!b&&b.nose<OPEN.near,
  dock:!!b2Fits(b)&&q.park,speed:q.speed,support:q.support,bounds:b,edge:q.edge};
}
const safeStop=(q,u)=>!q.edge&&q.support===4&&q.speed<=.06&&Math.abs(q.v)<=.06&&u.brake&&!u.gas;
export function createATVGateLesson(initial){
 let step=0,stable=0,outcome=null,active=false,issue=null,samples=0,maxGateSpeed=0,passed=false,prev=initial,where=readPosition(initial);
 const read=()=>({step,stable,outcome,active,issue,samples,maxGateSpeed,passed,...where});
 function observe(q,u={}){
  if(outcome)return read();
  const prior=prev;prev=q;where=readPosition(q);
  if(q.strikes>0){outcome='collision';return read()}
  if(!q.bounds){outcome='geometry';return read()}
  const b=q.bounds;
  if(step===0){
   const lined=where.guide&&where.fit&&Math.cos(q.yaw)>.98;
   stable=lined&&safeStop(q,u)?stable+1:0;
   if(stable>=STOP_HOLD){step=1;stable=0}
  }else if(step===1){
   if(b.nose<OPEN.near){active=false;issue=null;samples=0;maxGateSpeed=0}
   // A genuine continuous forward crossing starts before the near beam.
   // Being beside the gate or crossing the far station after a bypass
   // does not count. The original physics passage event is required too.
   if(!active&&prior.bounds&&prior.bounds.nose<OPEN.near&&b.nose>=OPEN.near){
    active=true;issue=null;samples=0;maxGateSpeed=0;
   }
   if(active&&b.nose>=OPEN.near&&b.tail<=OPEN.far){
    samples++;maxGateSpeed=Math.max(maxGateSpeed,q.speed);
    if(!where.fit||Math.cos(q.yaw)<.85||q.touchingGate)issue??='alignment';
    else if(q.speed>maxSpeed+.001)issue??='speed';
    else if(q.support!==4||q.edge)issue??='support';
    else if(q.v<-.06)issue??='backwards';
   }
   if(active&&b.tail>OPEN.far){
    // The stock event is issued after the last physical part clears;
    // allow that original event to arrive on its own next fixed step.
    if(!issue&&samples>0&&q.passedSlot){passed=true;active=false;step=2;stable=0}
    else if(issue||b.tail>OPEN.far+.20){issue??='alignment';active=false}
   }
  }else if(step===2){
   stable=where.dock&&safeStop(q,u)?stable+1:0;
   if(stable>=STOP_HOLD){step=3;outcome='complete'}
  }
  return read();
 }
 return {observe,read};
}
export function atvGateLessonCue(a,key,route=''){
 const l=a.atvLesson;if(!l)return null;
 const gas=key('gas'),brake=key('brake'),left=key('left'),right=key('right');
 const speed=Math.max(0,l.speed)*3.6,d=Math.max(0,OPEN.near-a.s);
 const titles=['标线前停车','低速穿窄门','B2 全车停靠'];
 let hint='',warning='';
 if(l.step===0){
  hint=a.s<guideStart-15?(route?'寻找左侧 ATV 窄道 · '+route:'自行驶入穿柜捷径，找到实景左侧 ATV 窄道，按 '+gas+' 前进。'):
   '对准左窄道原标线，按 '+left+'/'+right+' 微调，松 '+gas+' 按 '+brake+' 完全停稳。';
  if(a.groundNav?.road==='bank')hint='这是外堤公路，本课要找穿柜捷径左侧 ATV 窄道；可自主返回或暂停再练。';
  else if(a.s>guideEnd+8)hint='已越过窄门区；可自主掉头返回堆场，或暂停再练。';
  else if(a.s>guideEnd)hint='已过窄门前标线；先停稳，松开再按 '+brake+' 倒回实景导向线。';
  else if(l.guide&&l.fit)hint='已对准真实标线 · 松 '+gas+' 按住 '+brake+'，低速停稳 0.3 秒。';
 }else if(l.step===1){
  hint='松 '+brake+'，按 '+gas+' 低速通过左窄门；地速不超过 '+ATV_TRAIN_GATE_KMH+' km/h，'+left+'/'+right+' 微调。';
  if(l.issue)warning='这次未符合'+(l.issue==='speed'?'低速':'完整车体通行')+'条件；停稳后可倒回门前重新尝试，或暂停再练。';
  else if(speed>ATV_TRAIN_GATE_KMH)warning='窄门训练已超建议地速 · 松油门，提前按 '+brake+' 减速。';
 }else if(l.step===2){
  hint=a.groundNav?.where==='gate'?'已完整通过窄门 · 继续沿真实路面驶向 B2 青框。':route?route+' · 驶向 B2 青框':'沿真实可驾驶路面驶向 B2 青框，提前松 '+gas+' 按 '+brake+' 减速。';
  if(l.dock)hint='全车已入原 B2 青框 · 松 '+gas+' 按住 '+brake+' 停稳 0.3 秒。';
  else if(a.parkIntent&&l.bounds&&l.bounds.tail<ATV_DOCK.first&&l.bounds.nose<=ATV_DOCK.last&&l.bounds.left>=-ATV_DOCK.half&&l.bounds.right<=ATV_DOCK.half)hint='车尾尚未入 B2 青框 · 松 '+brake+'，轻按 '+gas+' 滑入后再刹停。';
  else if(a.s>ATV_DOCK.last||a.parkIntent&&l.bounds?.nose>ATV_DOCK.last)hint='已越过 B2 青框 · 按 '+brake+' 停稳，松开再长按倒回，重新入框。';
  else if(a.atvDock?.phase==='align')hint='对齐 B2 青框与车头，低速驶入；全车轮廓须在原框内。';
 }else hint='三项真实 ATV 操作已完成。';
 if(a.atvEdge)warning='已到真实路面边缘 · 松油，停稳后松开再长按 '+brake+' 倒离。';
 const extra=l.step===0?'门前 '+d.toFixed(1)+' u':l.step===1?'窄门最高地速 '+(l.maxGateSpeed*3.6).toFixed(1)+' km/h':l.step===2?'B2 '+(l.dock?'全车入框':'未全车入框'):'已达标';
 return {status:'完成 '+l.step+'/3 · '+(titles[l.step]??'训练完成')+' · 无积分',
  figures:extra+' · 四轮支撑 '+l.support+'/4 · 地速 '+speed.toFixed(1)+' km/h',hint,warning,critical:true};
}
