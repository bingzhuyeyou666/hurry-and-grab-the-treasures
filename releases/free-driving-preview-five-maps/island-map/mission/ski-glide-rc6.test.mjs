import test from 'node:test'
import assert from 'node:assert/strict'
import {Mission,SEA_LIMIT} from './rules.mjs'
const drive=(r,n,input={})=>{for(let i=0;i<n;i++)r.step(1/60,input);return r.snapshot()}
const water=({terrain=()=>-1}={})=>{
 const r=new Mission({terrain});r.initSea(754,446,0,749,444,0);return r
}
const speed=(r,input)=>drive(r,72,input)
const tol=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,[a,b]);
test('original Three Islands: throttle release coasts; explicit brake has unchanged trim, priority and stop',()=>{
 const craft=[water(),water(),water()]
 const start=craft.map(r=>speed(r,{gas:true}).player);for(const p of start)assert.equal(p.speed,3.55)
 const [coast,brake,both]=[drive(craft[0],48),drive(craft[1],48,{brake:true}),drive(craft[2],48,{gas:true,brake:true})]
 assert.deepEqual(brake.player,both.player)
 tol(brake.player.z-start[1].z,1.370833333333394);assert.equal(brake.player.speed,0)
 assert.ok(coast.player.z>brake.player.z+.7)
 assert.ok(coast.player.speed>1.8&&coast.player.speed<2.2);
 assert.equal(coast.seaTicks,120);assert.equal(brake.seaTicks,120)
 const rest=drive(craft[0],230);assert.equal(rest.player.speed,0);assert.equal(rest.player.h,0);assert.equal(rest.shore,null)
 assert.equal(drive(craft[0],48,{gas:true}).player.speed,3.55)
})
test('original Three Islands: glide still respects water boundaries and never advances pause, retries or fuel',()=>{
 const r=water({terrain:(x,z)=>z<446?-1:1})
 const before=drive(r,64,{gas:true});assert.ok(before.player.z>445.5)
 const stop=drive(r,36);assert.ok(stop.player.z<446);assert.equal(stop.player.speed,0)
 assert.equal(stop.shore?.cause,'shoal')
 r.pause();const froze=r.snapshot().seaTicks;drive(r,240,{gas:true});assert.equal(r.snapshot().seaTicks,froze)
 r.pause();r.seaTicks=SEA_LIMIT-1;drive(r,1,{gas:true});assert.equal(r.stage,'lost')
 r.retry();const s=r.snapshot();assert.equal(s.seaTicks,0);assert.equal(s.player.speed,0);assert.equal(s.player.z,444)
})
