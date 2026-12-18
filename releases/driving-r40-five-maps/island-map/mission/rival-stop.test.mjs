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
 for(let t=.33;t<2.4;t+=.09)x.read(state(t));
 const done=x.read(state(2.4));A.ok(done.age>SMOKE_AGE);A.equal(done.smoke,false);A.equal(done.chips,false);
 x.reset();A.equal(x.read(state(4,100)).state,'none');
});
test('pure view-space geometry stays tight and dissolves without a physics interface',()=>{
 for(let i=0;i<8;i++){
  for(let t=0;t<=1;t+=.05){const q=emberlessChip(i,t);A.ok(q.y>=1.12&&q.y<1.5&&Math.abs(q.x)<.95);}
  const haze=hazePuff(i,1.42);A.ok(haze.radius>0&&haze.fade<.03&&haze.y<2.62);
 }
});
