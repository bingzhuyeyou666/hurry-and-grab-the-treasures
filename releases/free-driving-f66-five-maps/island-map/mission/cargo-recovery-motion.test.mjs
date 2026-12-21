import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryWire,cargoAftRoute,disabledSkiRoll,realRepairCue,dockRiderLoad,RECOVERY_TIME,RECOVERY_TOUCH} from './cargo-recovery-motion.mjs';
test('same original world anchors, smooth pickup and seat landing; duration is presentation only',()=>{
 const a=[1,.65,2],b=[2.42,.30,2.32];
 assert.deepEqual(recoveryWire(a,b,0).point,a);
 assert.deepEqual(recoveryWire(a,b,RECOVERY_TOUCH).point,b);
 assert.deepEqual(recoveryWire(a,b,RECOVERY_TIME).point,b);
 assert.deepEqual(recoveryWire(a,b,.47,true).point,b);
 assert.deepEqual(recoveryWire(a,b,.47,false,true).point,b);
 let x=0;
 for(let i=1;i<=148;i++){const f=recoveryWire(a,b,i/100);assert.ok(f.point[1]>=.3);assert.ok(f.progress>=x);x=f.progress;}
});
test('boat presentation bounded, reduced motion no lean; kit visual must come from actual gain',()=>{
 assert.equal(disabledSkiRoll(2,true),0);assert.equal(disabledSkiRoll(0,false),0);
 assert.ok(Math.abs(disabledSkiRoll(.14,false))<.12);
 assert.ok(Math.abs(disabledSkiRoll(3,false)-.075)<1e-6);
 assert.equal(realRepairCue('scan',36,100),null);assert.equal(realRepairCue('repair',0,100),null);
 assert.deepEqual(realRepairCue('repair',31,100),{gain:31,to:100,from:69});
});

test('rider loading changes only mounted hull pose and is back to neutral on handover',()=>{
 for(const [u,reduced] of [[0,false],[.70,true],[1,false],[1.01,false]])assert.deepEqual(dockRiderLoad(u,reduced),{y:0,pitch:0,roll:0});
 const load=dockRiderLoad(.74);
 assert.ok(load.y<-.018&&load.y>-.045);assert.ok(load.roll>0&&load.roll<.051);assert.ok(load.pitch>0&&load.pitch<=.024);
});

test('cargo is routed around original seated rider footprints or stays static',()=>{
 const a=[0,.45,0],b=[1.5,.55,0],back=[0,1],box={ux:1,uz:0,vx:0,vz:1,slabs:[[0,1.34,.34,1.05,-.2,.2]]},shape=[.18,.08,.22];
 const path=cargoAftRoute(a,b,back,back,[box],shape);
 assert.ok(path?.margin>=.027);
 assert.ok(recoveryWire(a,b,.65,false,false,path).point[2]>.3);
 assert.equal(cargoAftRoute(a,b,back,back,[{...box,slabs:[[0,1,-.5,.5,-.5,.5]]}],shape),null);
});
