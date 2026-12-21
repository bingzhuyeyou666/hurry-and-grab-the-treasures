import test from 'node:test'
import A from 'node:assert/strict'
import {Race,initPhysics} from './tidal/sim.mjs'
import {ATV} from './tidal/atv-course.mjs'
await initPhysics()
const tick=(r,n,i)=>{for(let j=0;j<n;j++)r.step(i)}
function run(fn){
 const r=new Race({atvTrial:true});r.setLandVehicle(ATV);
 try{
  while(r.stage!=='land')r.step({gas:true});
  tick(r,177,{gas:true});tick(r,168,{brake:true});
  A.ok(r.v<-2.9);
  return fn(r)
 }finally{r.free()}
}
test('ATV steering handedness does not flip before real backward travel ends on throttle, overlap or plain release',()=>{
 for(const x of ['left','right'])for(const intent of [{},{gas:true},{gas:true,brake:true}]){
  run(r=>{
   tick(r,38,{brake:true,[x]:true});const sign=Math.sign(r.atv.turn);
   A.equal(sign,x==='right'?1:-1);
   let ranBack=0,reachedStop=false;
   for(let i=0;i<36;i++){
    const previous=r.s;r.step({...intent,[x]:true});
    if(r.s<previous-.000012){ranBack++;A.equal(Math.sign(r.atv.turn),sign,i);A.equal(Math.sign(r.location.yaw),sign,i)}
    else reachedStop=true;
   }
   A.ok(ranBack>=20);
   if(intent.gas)A.ok(reachedStop);
  });
 }
})
test('Straight signed momentum and the delayed explicit reverse commands are preserved',()=>{
 for(const [held,n] of [[{gas:true},24],[{gas:true,brake:true},22],[{},41]]){
  run(r=>{
   tick(r,38,{brake:true});
   A.equal(r.atv.drive,-3);
   let back=0;
   for(let i=0;i<40;i++){
    const s=r.s;r.step(held);back+=r.s<s-.000012?1:0;
    A.equal(r.atv.turn,0);A.ok(Math.abs(r.location.x)<.003);
   }
   A.ok(Math.abs(n-back)<=2,`${n},${back}`);
  })
 }
})
test('After true forward propulsion resumes, steering follows the forward side; the original front turn still takes a finite movement',()=>run(r=>{
 tick(r,38,{brake:true,right:true});
 tick(r,52,{gas:true,right:true});
 A.ok(r.v>0);A.ok(r.atv.turn<-.1);A.ok(r.location.yaw<-.10);A.equal(r.strikes,0);
}))
