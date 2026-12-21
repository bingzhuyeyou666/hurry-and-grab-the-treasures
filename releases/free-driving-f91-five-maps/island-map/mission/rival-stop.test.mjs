import {test} from 'node:test';import A from 'node:assert/strict';
import {createRivalStop,SMOKE_AGE,emberlessChip,hazePuff} from './rival-stop.mjs';
const state=(time,hp=0,extra={})=>({enabled:true,targetHp:hp,stopped:hp===0,reduced:false,paused:false,now:time,...extra});
test('real enemy health and stopped result, never self collision, mark exact presentation states',()=>{
 const x=createRivalStop();A.equal(x.read(state(0,69)).state,'none');A.equal(x.read(state(.05,25)).state,'warning');
 A.equal(x.read(state(.1,1)).state,'warning');
 A.equal(x.read(state(.2,0,{stopped:false})).state,'none');
 A.equal(x.read(state(.3,0,{enabled:false})).state,'none');
 const result=x.read(state(.4));A.ok(result.smoke&&result.chips&&result.age===0&&result.state==='stopped');
});
test('pause freezes rather than replays; reducing motion removes every moving effect but keeps the truthful stop',()=>{
 const x=createRivalStop();
 x.read(state(0));const initial=x.read(state(.07)),pause=x.read(state(.17,0,{paused:true}));
 A.equal(initial.age,pause.age);
 const quiet=x.read(state(.24,0,{reduced:true}));A.ok(quiet.age>pause.age&&quiet.state==='stopped');
 A.equal(quiet.smoke,false);A.equal(quiet.chips,false);
 for(let t=.33;t<2.57;t+=.09)x.read(state(t));
 const done=x.read(state(2.6));A.equal(done.age,SMOKE_AGE);A.equal(done.smoke,false);A.equal(done.chips,false);
 x.reset();A.equal(x.read(state(4,100)).state,'none');
});
test('pure view-space geometry stays tight and dissolves without a physics interface',()=>{
 for(let i=0;i<8;i++){
  for(let t=0;t<=1;t+=.05){const q=emberlessChip(i,t);A.ok(q.y>=.78&&q.y<1.5&&Math.abs(q.x)<.98);}
  const haze=hazePuff(i,SMOKE_AGE);A.ok(haze.radius>0&&haze.fade<.03&&haze.y<2.62);
 }
});

test('authored stop beats follow exact zero-health tick even when draws are skipped',()=>{
 const x=createRivalStop(),run=(dt,tick,ext={})=>x.read(state(dt,0,{tick,hitTick:100,...ext}));
 const caught=run(5,105);
 A.equal(caught.beat,'power-cut');A.equal(caught.age,5/60);
 const buckle=run(5.2,128);
 A.equal(buckle.beat,'buckling');A.ok(buckle.dent>.37&&buckle.lamp===1);
 const still=run(33,128,{paused:true});
 A.equal(still.age,buckle.age);A.equal(still.dent,buckle.dent);
 const done=run(34,270);
 A.equal(done.beat,'settled');A.equal(done.dent,1);A.ok(!done.smoke&&!done.chips);
 x.reset();const staticOnly=run(35,100,{reduced:true});
 A.equal(staticOnly.dent,1);A.equal(staticOnly.beat,'settled');
 A.ok(!staticOnly.chips&&!staticOnly.smoke);
});
