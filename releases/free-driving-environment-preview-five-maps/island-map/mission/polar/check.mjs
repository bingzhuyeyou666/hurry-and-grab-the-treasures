import R from '@dimforge/rapier3d-compat'
import {Quaternion,Vector3,Euler} from 'three'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {initPhysics,Race} from './sim.mjs'
import {play,pilot} from './pilot.mjs'
import {DT,LIMIT,point,deck,tunnel,solids,landCommit,course,target,anchor} from './routes.mjs'
const engine=await initPhysics(),r=new Race(),cases={},rows={}
const check=(id,f)=>{
 try{cases[id]={pass:true,...f()};console.log(id,'PASS')}
 catch(e){cases[id]={pass:false,error:e.message};console.log(id,'FAIL',e.message)}
}
const key=[['tunnel-defended',{}],['beacon-bonus',{land:1}],['triangle-and-outer',{land:2,sea:2,token:1}],
 ['short-outer',{land:1,sea:2}],['fake-sky-recovery',{falseGate:true}],['fake-sea',{falseBoat:true}],['idle-expired',{keepStillSea:true}]]
for(const [name,opts] of key)check(name,()=>{
 const state=play(r,opts);rows[name]=state
 const loss=['fake-sea','idle-expired'].includes(name)
 assert.deepEqual(state.stageTransitions,['apron','land','dock','sea',loss?'lost':'won'])
 assert.equal(state.stage,loss?'lost':'won')
 assert.equal(state.tagged,!loss)
 assert.equal(state.transferClockJitter,0)
 assert.ok(state.depth<=.0063)
 if(name==='beacon-bonus'||name==='short-outer')assert.equal(state.bonus,6)
 else assert.equal(state.bonus,0)
 if(name==='fake-sky-recovery'){assert.equal(state.decoys,1);assert.deepEqual(state.signals,[false,true,true])}
 if(name==='fake-sea'){assert.equal(state.reason,'decoy');assert.ok(state.events.some(e=>e.id==='decoy'))}
 if(!loss){const f=target(state.t,state.token);assert.ok(Math.abs(f.s-state.s)>2.7)}
 if(name==='idle-expired'){assert.equal(state.reason,'timeout');assert.equal(state.t,LIMIT)}
 return {t:state.t,stage:state.stage,depth:state.depth,clockDelta:state.transferClockJitter,strikes:state.strikes,marks:state.signals,bonus:state.bonus}
})
check('two-failed-gates-need-real-secondary-read',()=>{
 const a=play(r,{falseAll:true}),b=play(r,{falseAll:true,secondary:true})
 assert.ok(a.passes<2&&b.passes<2)
 assert.equal(a.reason,'unidentified');assert.equal(a.stage,'lost')
 assert.equal(b.stage,'won');assert.ok(b.confirmed&&b.events.some(e=>e.id==='secondary-scan'))
 return {lost:a.t,won:b.t,secondary:b.events.find(e=>e.id==='secondary-scan')}
})
check('hits-float-then-recovers',()=>{
 r.reset();let hit=false,next=false
 for(let i=0;i<120*95&&!r.done;i++){
  const a=r.events.filter(e=>e.id==='impact')
  hit=hit||a.length>0;
  next=next||(hit&&r.events.some(e=>e.id==='restart'))
  r.step(pilot(r,{avoid:next}))
 }
 const end=r.snapshot()
 assert.ok(hit&&next)
 assert.equal(end.stage,'won')
 assert.equal(end.strikes,1)
 assert.ok(end.depth<=.0063)
 return {stage:end.stage,depth:end.depth,strikes:end.strikes,events:end.events.filter(e=>['impact','restart','verified'].includes(e.id))}
})
check('fixed-triangle-surface-across-merge-seams',()=>{
 let surfaceDelta=0,ride={};
 for(const route of ['scenic','switchback']){
  const land=route==='switchback'?1:2;r.reset();r.choose(land)
  let largest=0,lowest=1e3,maxTap=0,prev=null,touched=0
  for(let i=0;i<120*48&&!r.done;i++){
   r.step(pilot(r))
   if(r.stage!=='land')continue
   const p=r.location,q=new R.Ray({x:p.x,y:p.y+4,z:p.z},{x:0,y:-1,z:0});
   const toi=r.floor.castRay(q,7,true);if(toi<0)continue
   touched++;const dy=p.y-(p.y+4-toi);largest=Math.max(largest,dy);lowest=Math.min(lowest,dy)
   if(prev&&r.d>landCommit+24&&r.d<course[route][1]-1&&Math.abs(r.d-prev.d)<.4)maxTap=Math.max(maxTap,Math.abs(dy-prev.dy))
   prev={d:r.d,dy}
  }
  assert.ok(touched>500&&lowest>-.061&&largest<.082&&maxTap<.025,JSON.stringify({route,lowest,largest,maxTap,touched}))
  assert.ok(r.maxPenetration<=.0063)
  ride[route]={minRenderAnchorError:lowest,peakRenderAnchorError:largest,maximumStepDifference:maxTap,rayHits:touched,penetration:r.maxPenetration}
 }
 const arr=deck()
 assert.ok(arr.position.length/3>500&&arr.index.length/3>500)
 for(const n of arr.index)assert.ok(n>=0&&n<arr.position.length/3)
 return {ride,vertices:arr.position.length/3,triangles:arr.index.length/3}
})
check('CCD-strip-real-world-path',()=>{
 const slat=solids.find(x=>x.id==='harbor-thin'),o=slat.center
 const axis=new Vector3(Math.sin(slat.yaw),0,Math.cos(slat.yaw))
 assert.equal(slat.half.z*2,.04)
 let across=[];
 for(const v of [42,84,138])for(const fps of [12,30,60,144]){
  const w=new R.World({x:0,y:0,z:0});w.timestep=DT*.5;w.maxCcdSubsteps=4;w.numSolverIterations=10
  const rotation=new Quaternion().setFromEuler(new Euler(0,slat.yaw,0,'YXZ'))
  const barrier=w.createCollider(R.ColliderDesc.cuboid(slat.half.x,slat.half.y,slat.half.z).setTranslation(o.x,o.y,o.z).setRotation(rotation).setContactSkin(.002))
  const p=new Vector3(o.x,o.y,o.z).addScaledVector(axis,-5.4)
  const body=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(rotation).lockRotations().setCanSleep(false).setCcdEnabled(true).setSoftCcdPrediction(.54));
  const car=w.createCollider(R.ColliderDesc.cuboid(.539,.49,1.175).setContactSkin(.0017).setRestitution(0),body)
  body.setLinvel({x:axis.x*v,y:0,z:axis.z*v},true)
  let t=0,ran=0,depth=0,near=1e6,saw=false
  for(let k=0;k<fps*2;k++){
   t+=1/fps;while(t+1e-9>=DT*.5){w.step();ran++;t-=DT*.5;const pos=body.translation()
    const d=(pos.x-o.x)*axis.x+(pos.z-o.z)*axis.z
    assert.ok(d < -1.15)
    near=Math.min(near,-d);
    const c=car.contactCollider(barrier,.016)
    if(c){depth=Math.max(depth,Math.max(0,-c.distance));saw=true}
   }
  }
  assert.ok(ran===480&&saw&&depth<=.0063)
  across.push({speed:v,fps,ticks:ran,depth,minCenterGap:near})
  w.free()
 }
 return {barrier:'harbor-thin',thickness:.04,across}
})
check('air-clearance-fake-mark-safe-band',()=>{
 let min=1e9,samples=0;
 for(let d=5;d<course.air[1]-30;d+=2.8){
  for(const side of [-7,0,7]){
   const a=point('air',d,side,-2.2)
   assert.ok(Number.isFinite(a.x)&&a.y>=26.6-2.2);samples++
   min=Math.min(min,a.y)
  }
 }
 assert.ok(min>24)
 return {samples,minRootAltitude:min,scope:'rail-guided flight altitude finite; not an aircraft rigid-body collision certification'}
})
fs.mkdirSync('evidence',{recursive:true})
fs.writeFileSync('evidence/polar-simulation.json',JSON.stringify({pass:Object.values(cases).every(v=>v.pass),engine,simulationHz:120,physicsHz:240,cases,rows},null,2))
if(Object.values(cases).some(v=>!v.pass))process.exitCode=1
r.free()
