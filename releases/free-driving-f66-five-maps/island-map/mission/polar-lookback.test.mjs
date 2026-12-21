import {checkRecoveryInput} from './maps/pursuit-test-pedal.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {observePolarLookback,polarLookback} from './polar/lookback.mjs'
import {Race,initPhysics} from './polar/sim.mjs'
import {pilot} from './polar/pilot.mjs'
import {target} from './polar/routes.mjs'
await initPhysics()
function route(r,token,mode,observe){
 r.reset();r.tokenSeed=token;r.choose(2)
 const scores=[], opts=mode==='unconfirmed'?{falseAll:true}:mode==='decoy'?{marks:true,falseBoat:true}:{marks:true}
 for(let n=0;n<12500&&!r.done;n++){
  if(r.stage==='dock')r.choose(1)
  const u=checkRecoveryInput(r,pilot(r,opts),'item',{wrong:mode==='decoy'});
  if(mode==='win'&&r.stage==='sea'&&r.pursuit?.real?.chain>=2&&r.rival().s-r.s<18.5&&r.rival().s-r.s>8.1&&n%2===0){u.brake=r.v>8.45;u.gas=!u.brake}
  r.step(u)
  if(!observe)continue
  observePolarLookback(r)
  const a=polarLookback(r),b=polarLookback(r,true)
  assert.equal(b,0)
  assert.equal(a,polarLookback(r),'pause and a redraw do not advance visual time')
  if(a){
   assert.equal(r.stage,'sea');assert.ok(r.confirmed);assert.ok(r.s>377);
   assert.ok(r.rival().s-r.s>=4.5);
   scores.push([r.t,a,r.s])
  }
 }
 return {state:r.snapshot(),scores}
}
test('Polar approach is one obvious optional reaction only for the already-confirmed real craft',()=>{
 for(const token of [0,1]){
  const r=new Race()
  for(const mode of ['win','decoy','unconfirmed','win']){
   const without=route(r,token,mode,false),after=route(r,token,mode,true)
   assert.deepEqual(after.state,without.state)
   if(mode==='win'){
    assert.ok(after.scores.length>40)
    const max=Math.max(...after.scores.map(v=>Math.abs(v[1])));assert.ok(max>.91,max)
    const sign=Math.sign(after.scores[0][1]);assert.ok(after.scores.every(v=>Math.sign(v[1])===sign));
    for(let j=1;j<after.scores.length;j++)assert.ok(after.scores[j][0]-after.scores[j-1][0]<.009)
   }else assert.deepEqual(after.scores,[])
  }
  r.free()
 }
})
test('Never primes at the reveal cutoff, from a far approach, or by following the false boat',()=>{
 const r={ticks:0,stage:'sea',s:377,t:0,sea:'quiet',done:false,confirmed:true,token:0,location:{x:4.82}}
 observePolarLookback(r);r.t=.35;r.ticks++;assert.equal(polarLookback(r),0)
 for(const [time,pos,x] of [[85,384,-4.82],[85,384,4.82],[0,373,4.82]]){
   r.t=time;r.s=pos;r.location.x=x;r.ticks++;observePolarLookback(r);
   r.t+=.30;assert.equal(polarLookback(r),0)
 }
})
