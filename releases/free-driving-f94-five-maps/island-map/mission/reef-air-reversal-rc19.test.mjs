import test from 'node:test'
import A from 'node:assert/strict'
import {Race,initPhysics} from './reef/sim.mjs'
import {DT,flightAttitude,margin,point,SWITCH_A} from './reef/routes.mjs'
await initPhysics()
function run(r,fn){r.reset();return fn(r)}
const t=(r,n,input={})=>{for(let i=0;i<n;i++)r.step(input)}
const seek=(r,s,input)=>{while(r.stage==='air'&&r.s<s)r.step(input)}
const sample=r=>({t:r.t,s:r.s,x:r.location.x,h:r.location.y,v:r.v,offset:r.offset,sway:r.steer,bank:flightAttitude(r.s,r.steer,r.location.pitch).bank})
test('Only a held opposite changes White Reef lateral response; left and right cross neutral symmetrically in six actual steps',()=>{
 const r=new Race();
 try{
  for(const course of [1,2])for(const sign of [-1,1]){
   run(r,r=>{
    r.choose(course);const held=sign>0?'right':'left',opposite=sign>0?'left':'right'
    seek(r,-253,{gas:true});t(r,112,{gas:true,[held]:true})
    const start=sample(r);A.ok(sign*start.sway>9.7);
    let switchStep=0,overshoot=0;
    for(let i=1;i<=18;i++){r.step({gas:true,[opposite]:true});const a=sample(r)
     A.ok(Math.abs(a.v-start.v)<1e-10)
     if(!switchStep&&sign*a.sway<0)switchStep=i;
     overshoot=Math.max(overshoot,(a.offset-start.offset)*sign);
    }
    A.ok(switchStep>=4&&switchStep<=6,switchStep);
    A.ok(overshoot>.095&&overshoot<.2,overshoot);
   })
  }
 }finally{r.free()}
})
test('A fresh steering press, same-side effort, release and simultaneous opposites all retain the original factor',()=>{
 const r=new Race();
 try{
  run(r,r=>{
   seek(r,-260,{gas:true});let expected=0;
   for(const dir of [1,1,1,1,1,0,0,0,0,1,0]){
    expected+=(dir*9.8-expected)*DT*7;
    r.step({gas:true,right:!!dir});
    A.equal(r.steer,expected);
   }
   expected+=-expected*DT*7;
   r.step({gas:true,left:true,right:true});A.equal(r.steer,expected)
  })
 }finally{r.free()}
})
test('Both flight routes and fixed altitude still land on the original runway; three signals are still separately awarded',()=>{
 const r=new Race();
 try{
  const marks=run(r,r=>{
   while(r.stage==='air'){
    r.step({gas:true,climb:true,descend:true})
    if(r.stage==='air')A.ok(Math.abs(r.offset)<=margin(r.branch,r.s)+1e-12)
   }
   A.equal(r.s,-10);A.equal(r.stage,'apron');const after=r.t;while(r.stage==='apron')r.step();
   A.ok(Math.abs(r.t-after-SWITCH_A)<DT*1.1)
   return r.marks
  })
  A.deepEqual(marks,[true,true,true]);
  run(r,r=>{
   r.choose(2);while(r.stage==='air')r.step({gas:true,right:true,climb:true});
   A.equal(r.airline,'airCape');A.equal(r.s,-10);A.equal(r.stage,'apron');
   A.ok(r.passes<3);A.equal(r.location.y,point('airCape',-10).y);
  })
 }finally{r.free()}
})
