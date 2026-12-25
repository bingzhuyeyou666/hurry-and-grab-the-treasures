import test from 'node:test';
import A from 'node:assert/strict';
import {createFlightControlLesson,flightControlLessonCopy} from './islands-flight-control-lesson.mjs';
const pose=(h=0,x=0,boundary=null)=>({h,x,z:0,boundary});
const energy=(over={})=>({mode:'ready',activations:0,extra:0,available:true,...over});
const observe=(r,h,delta,input,{boundary=null,move=1,boost=energy()}={})=>r.observe(pose(h),pose(h+delta,move,boundary),input,boost);
function advance(r){observe(r,0,.40,{left:true});observe(r,.40,-.40,{right:true,lessonView:'chase'});A.equal(r.read().step,1);}
function views(r,boost=energy()){observe(r,0,0,{lessonView:'cockpit'},{boost});observe(r,0,0,{lessonView:'chase'},{boost});A.equal(r.read().step,2);}
test('game lesson requires actual signed heading change and actual movement; wrong/blocked/both/short inputs do not pass',()=>{
 const r=createFlightControlLesson();
 observe(r,0,.40,{left:true,right:true});
 observe(r,0,.40,{left:true},{move:0});
 observe(r,0,.40,{left:true},{boundary:'edge'});
 observe(r,0,-.40,{left:true});
 observe(r,0,.12,{left:true});observe(r,.12,0,{});A.equal(r.read().turnDegrees,0);A.equal(r.read().side,'left');
 advance(r);
});
test('two actual view transitions and fresh game bonus are required; held exhaustion / interrupted old activation cannot complete',()=>{
 const r=createFlightControlLesson();advance(r);
 observe(r,0,0,{lessonView:'chase'});A.equal(r.read().switched,0);
 observe(r,0,0,{lessonView:'cockpit'});observe(r,0,0,{lessonView:'cockpit'});A.equal(r.read().switched,1);
 observe(r,0,0,{lessonView:'chase'},{boost:energy({activations:2,extra:1,mode:'active'})});
 observe(r,0,0,{lessonBoostHeld:false},{boost:energy({activations:2})});A.equal(r.read().step,2);
 const b=energy({activations:3,extra:1,mode:'active'});
 observe(r,0,0,{lessonBoostHeld:true},{boost:b,move:0});A.equal(r.read().bonus,false);
 observe(r,0,0,{lessonBoostHeld:true},{boost:b});A.equal(r.read().bonus,true);
 observe(r,0,0,{lessonBoostHeld:true},{boost:energy({activations:3})});A.equal(r.read().step,2);
 r.restartPartial(b);observe(r,0,0,{lessonBoostHeld:false},{boost:energy({activations:3})});A.equal(r.read().step,2);
 observe(r,0,0,{lessonBoostHeld:true},{boost:energy({activations:4,extra:.9,mode:'active'})});
 observe(r,0,0,{lessonBoostHeld:false},{boost:energy({activations:4,extra:.2,mode:'cooldown'})});
 A.equal(r.read().step,2);observe(r,0,0,{lessonBoostHeld:false},{boost:energy({activations:4,mode:'cooldown'})});
 A.equal(r.read().done,true);
});
test('visible lesson copy uses current bindings and distinguishes legacy tap/held boost',()=>{
 const r=createFlightControlLesson(),keys={left:'U',right:'O',view:'M',boost:'N',pause:'P'};
 A.match(flightControlLessonCopy(r.read(),energy(),keys,true).info,/按住 U/);
 observe(r,0,.40,{left:true});A.match(flightControlLessonCopy(r.read(),energy(),keys,true).info,/按住 O/);
 observe(r,.40,-.40,{right:true,lessonView:'chase'});A.match(flightControlLessonCopy(r.read(),energy(),keys,true).info,/按 M/);
 views(r);A.match(flightControlLessonCopy(r.read(),energy(),keys,true).info,/按住 N/);A.match(flightControlLessonCopy(r.read(),energy(),keys,false).info,/按一次 N/);
 A.match(flightControlLessonCopy(r.read(),energy({available:false,cooldown:0}),keys,false).info,/不可用/);
 A.match(flightControlLessonCopy(r.read(),energy({kind:'held',allowed:true,available:false,cooldown:0}),keys,true).info,/等加力重新可用/);
});
