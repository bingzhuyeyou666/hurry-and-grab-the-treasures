import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mission} from './rules.mjs'
import {newSkiHelm,skiHelm,skiStartPrompt} from './ski-helm-rc3.mjs'
const dt=1/60
test('original ski needs real motion in open water; speed, not holding steering, confers smooth authority',()=>{
 const h=newSkiHelm();
 for(const v of [0,.01,.025,0])for(let i=0;i<54;i++)assert.deepEqual(skiHelm(h,{steer:1,speed:v,dt}),{yaw:0,load:0});
 const slow=newSkiHelm(),fast=newSkiHelm();
 let slowAnswer,fastAnswer;
 for(let i=0;i<18;i++){
  slowAnswer=skiHelm(slow,{steer:1,speed:.38,dt});
  fastAnswer=skiHelm(fast,{steer:1,speed:3.55,dt});
 }
 assert.ok(slowAnswer.yaw>0&&slowAnswer.yaw<.7);
 assert.equal(fastAnswer.yaw,1.83);
 assert.deepEqual(skiHelm(fast,{steer:1,speed:0,escaping:true,dt}),{yaw:1.83,load:.105});
})
test('brake priority prevents pivot at rest; real forward propulsion and residual glide turn without touching the clock',()=>{
 const r=new Mission({terrain:()=>-.4});r.initSea(760,444,0,749,444,0);
 const step=(n,input)=>{for(let i=0;i<n;i++)r.step(dt,input);}
 step(54,{gas:true,brake:true,right:true});
 assert.equal(r.player.speed,0);assert.equal(r.player.heading,0);assert.equal(r.player.roll,0);assert.equal(r.seaTicks,54);
 step(24,{gas:true,right:true});assert.ok(r.player.speed>1.7&&r.player.speed<1.9);assert.ok(r.player.heading<-.24&&r.player.heading>-.45);
 const current=r.player.heading,preSpeed=r.player.speed;step(14,{left:true});
 assert.ok(r.player.speed<preSpeed&&r.player.speed>1.25);assert.ok(r.player.heading>current+.16);
 assert.equal(r.seaTicks,92);assert.equal(r.shore,null)
})

test('standstill cue uses real bindings, acknowledges brake priority and does not override shore exits',()=>{
 const a={speed:0,gas:'I',brake:'B'};
 assert.equal(skiStartPrompt(a),'按 I 带速转向。');
 assert.equal(skiStartPrompt({...a,braking:true}),'松 B，按 I 起步后转向。');
 assert.equal(skiStartPrompt({...a,shore:{cause:'edge'}}),'');
 assert.equal(skiStartPrompt({...a,shore:{cause:'shoal'}}),'');
 assert.equal(skiStartPrompt({...a,speed:.75}),'');
});
