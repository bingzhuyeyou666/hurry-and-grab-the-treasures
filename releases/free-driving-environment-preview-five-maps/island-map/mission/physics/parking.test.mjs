import fs from 'node:fs'
import {strict as A} from 'node:assert'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3 as V} from 'three'
import {Mission} from '../rules.mjs'
import {roads} from '../../routes.js'
import {GAP,MAX_STEP,makeParkingGuard} from './parking.mjs'
const glb=async(file,s)=>{
 const f=fs.readFileSync(new URL('../fleet/'+file,import.meta.url)),o=(await new GLTFLoader().parseAsync(new Uint8Array(f).buffer,'')).scene;o.scale.setScalar(s);return o
}
const guard=await makeParkingGuard({2:await glb('pickup-v04.glb',.394),1:await glb('road-moto.glb',.66)})
const captured=JSON.parse(fs.readFileSync(new URL('./reported.json',import.meta.url)))
const act=a=>({...a,p:new V(a.x,a.y,a.z),heading:a.h})
const badGap=guard.clearance(...captured.centres.map(act));A.ok(badGap<-.09)
const world=(withGuard,opts)=>{
 const m=new Mission(withGuard?{parking:guard}:{})
 const {start=35.1,enemy=41.37466666666698,lat=-.45,other=.5,kind=2,road='AS',reverse=false,otherReverse=false,heading=0}=opts
 m.island='A';m.landPick=kind;m.enterLand()
 const p=m.player,b=m.enemy
 p.road=b.road=road;p.reverse=reverse;b.reverse=otherReverse
 p.cursor=reverse?roads[road].len-start:start;b.cursor=otherReverse?roads[road].len-enemy:enemy
 p.lateral=reverse?-lat:lat;b.lateral=otherReverse?-other:other
 m.roadPose(p);m.roadPose(b);if(heading)b.heading+=heading
 p.speed=kind===1?2.88:2.56;b.speed=0;b.hp=0;m.landStops=true
 return m
}
function trial(opts,protect,tickHz=60){
 const m=world(protect,opts),opened=m.snapshot();let a=m.snapshot(),old=a.player,closest=5,step=0,heard=[],j=0,safeTrace=[]
 for(;m.stage!=='won'&&j<600;j++){
  m.step(1/tickHz,{gas:true})
  a=m.snapshot();const p=a.player
  step=Math.max(step,Math.hypot(p.x-old.x,p.z-old.z))
  heard.push(...m.drain().map(e=>e.type))
  if(a.parking?.closest!==null&&a.parking?.closest!==undefined)closest=Math.min(closest,a.parking.closest)
  if(a.parking?.phase==='held'&&safeTrace.length<8) safeTrace.push({tick:a.tick,p,c:a.parking.closest})
  old=p
 }
 A.equal(m.stage,'won',JSON.stringify(a))
 const x=m.player,y=m.enemy
 return {a,j,before:opened,closest,step,heard,clearance:guard.clearance(x,y),ground:[x.p.y-guard.roadY(x),y.p.y-guard.roadY(y)],safeTrace}
}
const scenarios=[
 ['original-two-pickups',{}],
 ['same-lane',{lat:.5}],
 ['two-pickups-reverse',{start:47.8,reverse:true,otherReverse:true}],
 ['opposite-yaw-parked',{otherReverse:true}],
 ['curved-segment',{start:71,enemy:77.5,lat:-.3,road:'CS'}],
 ['bicycle-clearance',{start:36,kind:1}],
 ['angled-rival',{heading:.26}],
 ['supply-30hz',{},30],
 ['supply-120hz',{},120],
]
const rows={}
for(const [id,opts,tick] of scenarios){
 try{
  const baseline=trial(opts,false,tick),patched=trial(opts,true,tick)
  A.equal(baseline.a.reason,patched.a.reason)
  A.equal(patched.a.tick,baseline.a.tick)
  A.equal(patched.a.player.hp,baseline.a.player.hp);A.equal(patched.a.enemy.x,baseline.a.enemy.x);A.equal(patched.a.enemy.z,baseline.a.enemy.z)
  A.ok(patched.clearance>=GAP-.00015&&patched.closest>=GAP-.00015)
  A.ok(patched.a.parking.maxStep<=MAX_STEP+.004)
  A.ok(patched.ground.every(y=>Math.abs(y)<.006))
  rows[id]={pass:true,baseline:baseline.a,patched,legacyGap:baseline.clearance};console.log(id,baseline.a.tick,baseline.clearance,patched.a.tick,patched.clearance,patched.a.parking.maxStep)
 }catch(e){rows[id]={pass:false,error:e.message};console.log(id,e.message.slice(0,400))}
}
// Rare last-stop/forced overlap: preserve the already accepted outcome and
// move monotonically out to safe clearance at normal display tick speed.
try{
 const m=world(true,{start:40.66,lat:.5})
 m.step(1/60,{gas:true})
 A.equal(m.stage,'won')
 const originalTick=m.tickNo,before=m.snapshot(),steps=[]
 for(let j=0;j<100;j++){
  const prev=m.player.p.clone()
  guard.advanceAfterResult(m,1/60)
  const state=m.snapshot()
  steps.push({gap:state.parking.closest,travel:m.player.p.distanceTo(prev)})
  if(state.parking.phase==='parked')break
 }
 const final=m.snapshot()
 A.equal(final.reason,before.reason);A.equal(final.tick,originalTick)
 A.equal(final.enemy.x,before.enemy.x);A.equal(final.enemy.z,before.enemy.z)
 A.equal(final.parking.phase,'parked')
 A.ok(steps.every((s,i)=>s.travel<.060&&(!i||s.gap>=steps[i-1].gap-.006)))
 A.ok(Math.abs(final.player.y-guard.roadY(m.player))<1e-8)
 rows['already-overlapping-fallback']={pass:true,before,final,steps}
 console.log('already-overlapping-fallback',steps.length,steps.at(-1).gap,Math.max(...steps.map(s=>s.travel)))
}catch(e){rows['already-overlapping-fallback']={pass:false,error:e.message};console.log('FALLBACK FAILED',e.message)}
try{
 const m=world(true,{start:40.66,lat:.5})
 const measured=guard.clearance
 guard.clearance=()=>-.35 // synthetic blocked lane: no verified destination exists
 try{
  m.step(1/60,{gas:true})
  const before=m.snapshot()
  A.equal(before.stage,'won');A.equal(before.parking.phase,'no-clear-parking')
  for(let j=0;j<60;j++)guard.advanceAfterResult(m,1/60)
  const after=m.snapshot()
  A.deepEqual(after.player,before.player);A.equal(after.reason,before.reason);A.equal(after.tick,before.tick)
  rows['no-clearance-do-not-warp']={pass:true,before,after}
  console.log('no-clearance-do-not-warp',after.parking.phase)
 }finally{guard.clearance=measured}
}catch(e){rows['no-clearance-do-not-warp']={pass:false,error:e.message};console.log('NO-PARKING FAILED',e.message)}
fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/stops.json',JSON.stringify({pass:Object.values(rows).every(r=>r.pass),engine:guard.engine,reportedGap:badGap,min:GAP,rows},null,2))
if(Object.values(rows).some(r=>!r.pass))process.exitCode=1
