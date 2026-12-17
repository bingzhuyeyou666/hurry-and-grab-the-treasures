import {DT,rings,arc,advisory,current,target,decoy,anchor,lantern} from './routes.mjs'
export function pilot(r,o={}){
 let gas=!o.keepStill,brake=false,left=false,right=false,climb=false,descend=false,x=0,y=0
 const {d,s}=r
 if(r.stage==='air'){
  const mark=rings[r.marks.length]
  if(mark&&(o.falseAll||o.falseGate&&r.marks.length===0)){x=mark.decoy;y=mark.h}
  else if(mark&&o.marks){x=mark.lane;y=mark.h}
  climb=y-r.height-r.vertical*.18>.13;descend=y-r.height-r.vertical*.18<-.13;
 }
 if(r.stage==='land'&&r.land==='switchback'){
  if(o.brake!==false){const v=Math.min(advisory(r.branch,d),advisory(r.branch,d+2.1));brake=r.v>v-.22}
  if(d>anchor.s-13&&d<anchor.s+2&&!o.skipAnchor){x=anchor.lane;const nearing=anchor.s-d
   if(o.waitForAnchor&&nearing>1&&nearing<5.2&&!r.anchorLit&&r.timeInStage<40)brake=r.v>5.6
  }
 }
 if(r.stage==='sea'){
  if(o.keepStillSea)gas=false;
  if(o.secondary&&!r.confirmed&&s>351)brake=r.v>6.85
  if(r.sea==='quiet'&&o.avoid!==false&&s>258&&s<297)x=-2.55
  if(r.sea==='rapid'&&o.avoid!==false){
   if(s>261&&s<306)x=3.20;
   if(s>329&&s<373)x=-2.92
   if(o.compensate!==false)x-=r.wind.across*.21
  }
  if(s>378&&o.capture!==false){
   const f=o.falseBoat?decoy(r.t,r.token):target(r.t,r.token)
   const center=r.location.x-r.offset*Math.cos(r.location.yaw)
   x=f.x-center
  }
 }
 const e=x-r.offset-r.steer*(r.stage==='air'?.145:.086)
 left=e<-.155;right=e>.155
 return {gas,brake,left,right,climb,descend}
}
export function play(r,o={}){
 r.reset();r.tokenSeed=o.token??0;r.choose(o.land??2)
 let worstStep=0,stageTransitions=[],tickStamps=[],beforeStage=r.stage,last,near=0
 for(let i=0;i<120*135&&!r.done;i++){
  const stageWas=r.stage,t=r.t;
  if(r.stage==='dock')r.choose(o.sea??1)
  r.step(pilot(r,o))
  if(['apron','dock'].includes(stageWas))near=Math.max(near,Math.abs(r.t-t))
  if(r.stage!==beforeStage){stageTransitions.push(r.stage);tickStamps.push([r.stage,r.t,r.s]);beforeStage=r.stage;last=null}
  const x=r.location
  if(last&&['land','sea'].includes(r.stage))worstStep=Math.max(worstStep,Math.hypot(x.x-last.x,x.y-last.y,x.z-last.z))
  last=x
 }
 return {...r.snapshot(),worstStep,stageTransitions,tickStamps,transferClockJitter:near}
}
