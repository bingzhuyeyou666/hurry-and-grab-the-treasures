import test from 'node:test';
import A from 'node:assert/strict';
import {createSkiControlLesson,skiControlLessonCue} from './tidal/ski-control-lesson.mjs';
// Pure observer boundary tests. Actual game/Rapier trajectories and HUD
// are separately reproduced from the production practice entry.
const q=(z=0,over={})=>({pos:{x:0,z},yaw:0,wetCells:4,jetWater:1,speed:0,signed:0,thrust:0,
 reverse:false,reverseReady:true,angular:{y:0},...over});
const move=over=>({speed:3,signed:3,thrust:2,reverseReady:false,...over});
const hold=(l,n,p,u)=>{for(let i=0;i<n;i++)l.observe(p,u);return l.read()};
const forward=l=>l.observe(q(-3.1,move()),{gas:true});
const brake=l=>hold(l,36,q(-4),{brake:true});
test('Ski teaching observer does not promote stationary controls, unpowered drifting, pedal overlap or incomplete braking',()=>{
 const l=createSkiControlLesson(q());
 A.equal(hold(l,240,q(),{gas:true,left:true,right:true}).step,0);
 A.equal(l.observe(q(-3.1,move({thrust:0})),{}).step,0);
 A.equal(l.observe(q(-6.2,move()),{gas:true,brake:true}).step,0);
 A.equal(l.observe(q(-9.4,move()),{gas:true}).step,1);
 A.equal(hold(l,60,q(-10),{}).step,1);
 A.equal(hold(l,60,q(-10),{brake:true,gas:true}).step,1);
 A.equal(hold(l,60,q(-10,{angular:{y:.30}}),{brake:true}).step,1);
 A.equal(hold(l,35,q(-10),{brake:true}).step,1);
 A.equal(l.observe(q(-10),{brake:true}).step,2);
 // A held service brake, even if a pose were to move astern, cannot count
 // as the independent new press. This is the observer gate, not a motor.
 A.equal(l.observe(q(-8.6,{signed:-1.5,speed:1.5,reverse:true,reverseReady:false,thrust:-2}),{brake:true}).step,2);
 A.equal(l.read().released,false);
 A.equal(l.observe(q(-8.6),{}).released,true);
 A.equal(l.observe(q(-7.3,{signed:-1.5,speed:1.5,reverse:true,reverseReady:false,thrust:-2}),{brake:true}).step,3);
});
test('Ski teaching requires forward powered steering; a real completed turn permits release and continued physical travel',()=>{
 for(const [direction,sgn]of [['left',1],['right',-1]]){
  const l=createSkiControlLesson(q());forward(l);brake(l);l.observe(q(-4),{});
  l.observe(q(-2.7,{signed:-1.5,speed:1.5,reverse:true,reverseReady:false,thrust:-2}),{brake:true});
  A.equal(l.read().step,3);
  l.observe(q(-2.5,{yaw:.5*sgn,signed:-1,reverse:true,speed:1,thrust:-1,reverseReady:false}),{brake:true,[direction]:true});
  A.equal(l.read().turnAngle,0);
  l.observe(q(-2.8,move({yaw:0})),{gas:true,left:true,right:true});A.equal(l.read().turnAngle,0);
  const x=l.observe(q(-3.1,move({yaw:.36*sgn})),{gas:true,[direction]:true});
  A.equal(x.step,3);A.ok(x.turnAngle>=.35);A.equal(x.turnDirection,sgn);
  const y=l.observe(q(-4.5,move({yaw:.1*sgn})),{gas:true});A.equal(y.step,4);
  A.ok(y.turnAngle>=.35);A.ok(y.turnDistance>=1.2);
  A.equal(hold(l,35,q(-5),{brake:true}).step,4);
  A.equal(l.observe(q(-5),{brake:true}).outcome,'complete');A.equal(l.read().stable,36);
  A.equal(l.observe(q(-6,move()),{gas:true},1).outcome,'complete');
 }
});
test('Only genuine impact classification or 180 unsupported fixed steps terminates this lesson; readout uses current bound keys',()=>{
 const impact=createSkiControlLesson(q());
 A.equal(impact.observe(q(),{},1).outcome,'collision');A.equal(impact.read().step,0);
 const dry=createSkiControlLesson(q());
 A.equal(hold(dry,179,q(0,{wetCells:0,jetWater:0}),{}).outcome,null);
 A.equal(dry.observe(q(0,{wetCells:0,jetWater:0}),{}).outcome,'dry');
 const keys=a=>({gas:'I',brake:'L',left:'U',right:'O'}[a]??'P');
 const state=(step,released=false)=>({v:0,practiceSki:{wet:4},skiLesson:{step,released,distance:0,stable:0,turnAngle:0,turnDistance:0}});
 A.match(skiControlLessonCue(state(0),keys).hint,/按 I/);
 A.match(skiControlLessonCue(state(2),keys).hint,/松开 L/);
 A.match(skiControlLessonCue(state(2,true),keys).hint,/再长按 L/);
 A.match(skiControlLessonCue(state(3),keys).hint,/U 或 O/);
 A.equal(skiControlLessonCue({},keys),null);
});
