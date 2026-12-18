// Local stop clearance, not a full road dynamics layer. Rapier narrow-phase
// on conservative boxes covering complete GLBs (including the rolling tyre sweep).
import R from '@dimforge/rapier3d-compat'
import {Vector3,Box3,Quaternion,Euler} from 'three'
import {lanePoint,widthLimit,closedLane} from '../course.mjs'
import {roads} from '../../routes.js'
const V=Vector3, Q=Quaternion, E=Euler
export const GAP=.032, ARM=5.2, MAX_STEP=.058
const clamp=(v,lo,hi)=>Math.min(Math.max(v,lo),hi)
const mix=(a,b,t)=>a+(b-a)*t
const spins=['FrontWheel','RearWheel','frontL','frontR','rearL','rearR']
const q=(h,r)=>new Q().setFromEuler(new E(0,h+Math.PI,r,'YXZ'))
const range=(a,b)=>Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)
const grip=v=>v*v*(3-2*v)
export function profile(model){
 model.updateMatrixWorld(true)
 const inverse=model.matrixWorld.clone().invert(),v=new V(),base=new Box3(),axles=new Map(),verts=[]
 // The model's root only contributes the actual runtime scale, no currently sampled external transform.
 const scale=model.scale.clone()
 model.traverse(m=>{
  if(!m.isMesh)return
  const p=m.geometry.getAttribute('position')
  let wh=null
  for(let n=m;n&&n!==model;n=n.parent)if(spins.includes(n.name)){wh=n;break}
  let wheel
  if(wh){
   if(!axles.has(wh))axles.set(wh,{c:wh.getWorldPosition(new V()).applyMatrix4(inverse).multiply(scale),r:0,x:0})
   wheel=axles.get(wh)
  }
  const mx=inverse.clone().multiply(m.matrixWorld)
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(mx).multiply(scale)
   if(wheel){
    wheel.r=Math.max(wheel.r,Math.hypot(v.y-wheel.c.y,v.z-wheel.c.z));wheel.x=Math.max(wheel.x,Math.abs(v.x-wheel.c.x))
   }else{base.expandByPoint(v);verts.push(v.clone())}
  }
 })
 const wheels=[...axles.values()]
 for(const {c,r,x} of wheels)for(const sign of [-1,1])base.expandByPoint(c.clone().add(new V(x*sign,r*sign,r*sign)))
 if(wheels.length<2||base.isEmpty())throw Error('Grounded fleet model is missing wheel anchors')
 const half=base.getSize(new V()).multiplyScalar(.5)
 return {bounds:base,mid:base.getCenter(new V()),wheels,verts,shape:new R.Cuboid(half.x,half.y,half.z)}
}
export async function makeParkingGuard(models){
 await R.init()
 return new ParkingGuard({1:profile(models[1]),2:profile(models[2])},R.version())
}
function snap(p){return {...p,p:p.p.clone()}}
function poseOn(a,cursor,lat,roll){
 const road=roads[a.road],s=clamp(a.reverse?road.len-cursor:cursor,0,road.len),v=lanePoint(a.road,s,a.reverse?-lat:lat)
 return {...a,cursor,lateral:lat,roll,heading:Math.atan2(v.t.x,v.t.z)+(a.reverse?Math.PI:0),p:v.p.clone().setY(3.052)}
}
export class ParkingGuard {
 constructor(profiles,engine){
  this.profiles=profiles;this.engine=engine;this.reset()
 }
 reset(){
  this.intent=null;this.closest=null;this.affected=0;this.pending=0;this.worst=null;this.maxStep=0;this.spread=[];this.phase='clear';this.lastTick=null;this.move=null;this.accum=0;this.settleTicks=0
 }
 status(){
  return {engine:this.engine,phase:this.phase,affected:this.affected,closest:this.closest,pending:this.pending,worst:this.worst,maxStep:this.maxStep,settleTicks:this.settleTicks}
 }
 clearance(a,b){
  const A=this.profiles[a.kind],B=this.profiles[b.kind],qa=q(a.heading,a.roll||0),qb=q(b.heading,b.roll||0)
  if(!A||!B)return Infinity
  const ap=A.mid.clone().applyQuaternion(qa).add(a.p).sub(b.p),bp=B.mid.clone().applyQuaternion(qb)
  return A.shape.contactShape(ap,qa,B.shape,bp,qb,5)?.distance??5
 }
 roadY(a){
  const P=this.profiles[a.kind],rot=q(a.heading,a.roll||0)
  if(!P)return a.p.y
  // Under rotation about a wheel's axle, the minimum supports at the axial cap
  // plus the vertical projection of the circular tyre cross-section.
  const ux=new V(1,0,0).applyQuaternion(rot).y
  return 3-Math.min(...P.wheels.map(w=>w.c.clone().applyQuaternion(rot).y-Math.abs(ux)*w.x-w.r*Math.sqrt(Math.max(0,1-ux*ux))))
 }
 before(m){
  const p=m.player,b=m.enemy
  const actual=snap(p)
  if(this.intent?.road===p.road&&this.intent.reverse===p.reverse&&b.hp===0){
    const i=this.intent;p.cursor=i.cursor;p.lateral=i.lateral;p.speed=i.speed;p.roll=i.roll;p.heading=i.heading;p.p.copy(i.p)
  }else this.intent=null
  return actual
 }
 after(m,actual){
  const p=m.player,b=m.enemy
  // Approach an already disabled target, or guard the last-hit approach one shot early.
  if(!p.road||actual.road!==p.road||actual.reverse!==p.reverse||p.road!==b.road||!this.profiles[p.kind]||!this.profiles[b.kind]||(b.hp>25)||(!this.intent&&range(actual,b)>ARM)){
   this.intent=null;return
  }
  const nominal=snap(p),dist=range(actual,b),amount=grip(clamp((ARM-dist)/1.8,0,1))
  if(m.landStops)b.p.y+=clamp(this.roadY(b)-b.p.y,-.006,.006)
  const cand=(c,l,r)=>{
   const a=poseOn(nominal,c,l,r)
   a.p.y=mix(3.052,this.roadY(a),amount)
   return a
  }
  const norm=(a,clampAhead=MAX_STEP)=>{
    const n=Math.hypot(a.cursor-actual.cursor,a.lateral-actual.lateral)
    return n<=clampAhead?a:cand(mix(actual.cursor,a.cursor,clampAhead/n),mix(actual.lateral,a.lateral,clampAhead/n),mix(actual.roll||0,a.roll||0,clampAhead/n))
  }
  const gap=a=>this.clearance(a,b)
  let goal=norm(cand(nominal.cursor,nominal.lateral,nominal.roll||0))
  const endGap=gap(goal)
  const ok=a=>gap(a)>=GAP
  if(endGap<GAP||dist<3){
   const a=actual
   const start=cand(a.cursor,a.lateral,a.roll||0)
   const originGap=gap(start)
   if(originGap>=GAP){
    let prior=0,cap=1
    for(let i=1;i<=4;i++){
     const t=i/4,r=cand(mix(a.cursor,goal.cursor,t),mix(a.lateral,goal.lateral,t),mix(a.roll||0,goal.roll||0,t))
     if(!ok(r)){cap=t;break}
     prior=t
    }
    if(prior<1){
     for(let i=0;i<12;i++){
      const t=(prior+cap)/2,r=cand(mix(a.cursor,goal.cursor,t),mix(a.lateral,goal.lateral,t),mix(a.roll||0,goal.roll||0,t))
      if(ok(r))prior=t;else cap=t
     }
     goal=cand(mix(a.cursor,goal.cursor,prior),mix(a.lateral,goal.lateral,prior),mix(a.roll||0,goal.roll||0,prior))
     this.phase='held'
    }else this.phase='clear'
   }else{
    // An already non-clear start (e.g. a moving rival's last frame) cannot
    // honestly be called fixed immediately. Seek a bounded outward step on
    // the same lane. Never warp; the trace records degraded ticks.
    let best=goal,bg=endGap
    for(const ds of [0,-.04,.04,-MAX_STEP,MAX_STEP])for(const dl of [0,-.03,.03,-MAX_STEP,MAX_STEP]){
     if(Math.hypot(ds,dl)>MAX_STEP+1e-8||!ds&&!dl)continue
     const s=clamp(a.cursor+ds,0,roads[a.road].len)
     const f=a.reverse?roads[a.road].len-s:s,wide=widthLimit(a.road,f,a.kind)
     const lat=clamp(a.lateral+dl,-wide,wide),k=cand(s,lat,a.roll||0)
     if(closedLane(k,f,f,lat,.09))continue
     const g=gap(k)
     if(g>bg){best=k;bg=g}
    }
    goal=best;this.pending++;this.phase=bg>=GAP?'separated':'separating'
   }
  }
  const cleared=gap(goal)
  const correction=Math.hypot(goal.cursor-nominal.cursor,goal.lateral-nominal.lateral)
  if(correction>.00015||this.intent){
   this.affected++
   this.intent=correction>.00015&&b.hp===0?nominal:null
  }
  if(correction>.00015)p.speed=(goal.cursor-actual.cursor)*60
  p.cursor=goal.cursor;p.lateral=goal.lateral;p.p.copy(goal.p);p.heading=goal.heading;p.roll=goal.roll;
  this.closest=cleared;this.worst=this.worst===null?cleared:Math.min(this.worst,cleared)
  this.maxStep=Math.max(this.maxStep,range(goal,actual));this.lastTick=m.tickNo
 }
 complete(m){
  const p=m.player,b=m.enemy
  this.intent=null
  if(this.lastTick!==m.tickNo)return
  p.speed=0
  this.closest=this.clearance(p,b)
  if(this.closest>=GAP-.0002){this.phase='parked';return}
  // A pose inserted already overlapping (a late stop/forced pose) receives a
  // strictly bounded visible exit, without changing the already decided result.
  const initial=snap(p),sign=Math.sign(p.speed||1),road=roads[p.road]
  let selected=null
  for(const d of [.12,.25,.45,.7,.95,1.25,1.55,1.85,2.2,2.65,3.15]){
   for(const ds of [-sign*d,sign*d,0])for(const dl of [0,-.25,.25,-.50,.50,-.75,.75]){
    const c=clamp(p.cursor+ds,0,road.len),s=p.reverse?road.len-c:c
    const w=widthLimit(p.road,s,p.kind),l=clamp(p.lateral+dl,-w,w)
    const distance=Math.hypot(c-p.cursor,l-p.lateral)
    if(!distance||distance>3.25||selected?.distance<=distance)continue
    const goal=poseOn(p,c,l,0);goal.p.y=this.roadY(goal)
    if(this.clearance(goal,b)<GAP)continue
    let last=this.closest,valid=true
    const steps=Math.ceil(distance/.042)
    for(let i=1;i<=steps;i++){
     const f=i/steps,a=poseOn(p,mix(p.cursor,c,f),mix(p.lateral,l,f),mix(p.roll,0,f))
     const s=p.reverse?road.len-a.cursor:a.cursor
     a.p.y=mix(p.p.y,this.roadY(a),f)
     const g=this.clearance(a,b)
     if(g<last-.006||closedLane(a,s,s,a.lateral,.10)){valid=false;break}
     last=g
    }
    if(valid)selected={initial,c,l,distance,steps,ix:0}
   }
   if(selected&&selected.distance<=d-.3)break
  }
  this.move=selected;this.phase=selected?'parking-recovery':'no-clear-parking'
 }
 advanceAfterResult(m,seconds){
  if(this.phase!=='parking-recovery'||m.stage!=='won'||!this.move||!Number.isFinite(seconds)||seconds<=0)return
  this.accum+=Math.min(.1,seconds)
  const p=m.player,b=m.enemy,t=this.move,i=t.initial
  for(let n=0;this.accum+1e-9>=1/60&&n<6&&t.ix<t.steps;n++){
   this.accum-=1/60
   const f=++t.ix/t.steps,a=poseOn(p,mix(i.cursor,t.c,f),mix(i.lateral,t.l,f),mix(i.roll,0,f))
   a.p.y=mix(i.p.y,this.roadY(a),f)
   this.closest=this.clearance(a,b);this.maxStep=Math.max(this.maxStep,range(a,p));this.settleTicks++
   p.cursor=a.cursor;p.lateral=a.lateral;p.heading=a.heading;p.roll=a.roll;p.p.copy(a.p)
  }
  if(t.ix===t.steps){this.phase=this.closest>=GAP-.0002?'parked':'no-clear-parking';this.move=null}
 }
}
