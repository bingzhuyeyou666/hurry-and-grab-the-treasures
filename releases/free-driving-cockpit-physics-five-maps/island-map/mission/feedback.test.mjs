import test from 'node:test'
import A from 'node:assert/strict'
import {driveSignal,engineBadge,bumpPose,createVehicleFeedback,feedbackEvent} from './feedback.mjs'
test('four engine types normalize real top speed and skip unknown/visual modes',()=>{
 for(const [state,kind,speed,type] of [['air',0,12.8,'air'],['land',1,2.88,'bike'],['land',2,2.56,'truck'],['sea',5,3.55,'ski']]){
   A.deepEqual(driveSignal(state,{kind,speed},{gas:true}),{type,speed:1,throttle:1,reverse:false})
 }
 for(const stage of ['paused','dock','landing','ready','won','lost'])A.equal(driveSignal(stage,{kind:0,speed:12.8}).type,null)
});
test('stall and starter grace stop flow while reverse remains a separate real input',()=>{
 A.equal(driveSignal('land',{kind:2,speed:9},{gas:true},true).type,null)
 A.equal(driveSignal('land',{kind:2,speed:0},{gas:true},false,12).type,null)
 const r=driveSignal('land',{kind:2,speed:-.92},{brake:true})
 A.ok(r.reverse&&r.speed>.35&&r.speed<.37)
 A.equal(r.throttle,.54)
});
test('stalled semantic label stays visible even when audio and animation off',()=>{
 A.match(engineBadge('land',{speed:0},{stalled:true}).name,/熄火.*E/)
 A.match(engineBadge('sea',{speed:0},{handoff:true}).name,/上艇就绪/)
 A.equal(engineBadge('ready',{speed:0}),null)
});
test('hard impact generates one voice, re-start resets feedback windows',()=>{
 const f=createVehicleFeedback()
 A.equal(f.accept('hard-hit',1,'停机'),'stalled')
 A.equal(f.read(1.11,false).cue.message,'停机');
 A.ok(f.read(1.11,false).motion.eye>0)
 A.equal(f.accept('restarted',2,'已重启'),'restart')
 A.equal(f.read(2.3,false).restart,true);A.equal(f.read(4.5,false).restart,false)
 f.reset();A.equal(f.read(2.1,false).cue,null)
});
test('camera feedback is bounded and reduced mode is always still',()=>{
 for(let n=0;n<40;n++){
  const t=n*.016, x=bumpPose(t,'hard',false)
  A.ok(x.eye>=0&&x.eye<=.12&&x.pitch<=.08&&x.border<=.18)
  A.deepEqual(bumpPose(t,'hard',true),{eye:0,pitch:0,border:0});
 }
});
test('lasting hard warning has priority over a low-value transient',()=>{
 const f=createVehicleFeedback()
 f.accept('hard-hit',2,'硬撞');f.accept('hit',2.13,'目标命中');
 A.equal(f.read(2.14,true).cue.message,'硬撞');
 f.accept('item-use',3,'已使用');
 A.equal(f.read(3.1,true).cue.message,'已使用')
});

test('presentation restores legacy flattened item names without mutating rules or payload',()=>{
 const scan={type:'scan',id:'valley-scan'};
 const repair={type:'repair',gain:12};
 A.deepEqual(feedbackEvent(scan),{type:'item-pick',item:'scan',id:'valley-scan'});
 A.deepEqual(feedbackEvent(repair),{type:'item-use',item:'repair',gain:12});
 A.equal(scan.type,'scan');A.equal(repair.type,'repair')
 A.equal(feedbackEvent({type:'hard-hit',id:'x'}).type,'hard-hit')
})
