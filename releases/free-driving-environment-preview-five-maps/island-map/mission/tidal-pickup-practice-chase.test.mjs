import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import {createPickupPracticeChase,measuredPickupChaseOwner} from './tidal/pickup-practice-chase.mjs';
const pose=(time,yaw=0,speed=0)=>({time,yaw,speed,planar:Math.abs(speed),velocity:{x:-Math.sin(yaw)*speed,y:0,z:-Math.cos(yaw)*speed},forward:{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)}});
test('True pickup presentation uses real forward motion and fixed-step time, not render count or reverse speed',()=>{
 const c=createPickupPracticeChase(),owner={};
 A.equal(c.sample(pose(0),owner).focus,0);
 let v;for(let t=1;t<=120;t++)v=c.sample(pose(t/120,t/120*.8,12),owner);
 A(v.focus>.98);A(Math.abs(v.headingError)<.185);A(Math.abs(v.headingError)>.005);
 const paused=c.sample(pose(1,.8,12),owner);for(let t=0;t<20;t++)A.deepEqual(c.sample(pose(1,.8,12),owner),paused);
 for(let t=121;t<=240;t++)v=c.sample(pose(t/120,.8,-3.5),owner);
 A(v.focus<.02);
 c.reset();A.equal(c.sample(pose(30,.2,-3.5),owner).focus,0);
 A.equal(c.sample(pose(0,1.0,0),{}).headingError,0);
});
test('Camera volume cannot penetrate the same registered static wall, and restores only with elapsed game time',async()=>{
 await R.init();
 const world=new R.World({x:0,y:-9.81,z:0});
 try{
  const floor=world.createCollider(R.ColliderDesc.cuboid(20,.1,20).setTranslation(0,-.1,0));
  const wall=world.createCollider(R.ColliderDesc.cuboid(4,2.5,.12).setTranslation(0,2.5,3.7));
  const r={world,floor,refs:new Map([[wall.handle,{id:'fixture-wall'}]]),physicalPickup:{},pickupPose:pose(0,0,0)};
  world.step();
  const c=createPickupPracticeChase(),player=new T.Vector3(0,0,0),camera={fov:55},eye=new T.Vector3(),aim=new T.Vector3();
  const draw=()=>{c.draw(r,player,camera,eye,aim);A.equal(world.intersectionWithShape(eye,{x:0,y:0,z:0,w:1},new R.Ball(.15),undefined,undefined,undefined,undefined,x=>x.handle===wall.handle||x.handle===floor.handle),null);return eye.distanceTo(player)};
  const blocked=draw();A(blocked<4.9);A(eye.z<3.55);
  player.z=-4;r.pickupPose=pose(.1);
  const eased=draw();A(eased>blocked&&eased<4.9);
  A.equal(draw(),eased);for(let t=2;t<18;t++){r.pickupPose=pose(t*.1);draw();}
  A(eye.distanceTo(player)>4.94);
  const old=JSON.stringify(r.pickupPose);c.reset();draw();A.equal(JSON.stringify(r.pickupPose),old);
 }finally{world.free();}
});

test('Reduced motion preserves exact original unobstructed lens and heading but still has real collision protection',async()=>{
 await R.init();const world=new R.World({x:0,y:-9.81,z:0});
 try{
  const floor=world.createCollider(R.ColliderDesc.cuboid(20,.1,20).setTranslation(0,-.1,0));
  const wall=world.createCollider(R.ColliderDesc.cuboid(4,2.5,.12).setTranslation(0,2.5,3.7));
  const r={world,floor,refs:new Map([[wall.handle,{id:'fixture-wall'}]]),physicalPickup:{},pickupPose:pose(0,0,12)};
  world.step();const c=createPickupPracticeChase(),player=new T.Vector3(0,0,-6),camera={fov:55},eye=new T.Vector3(),aim=new T.Vector3();
  const draw=()=>{c.draw(r,player,camera,eye,aim,true);A.equal(camera.fov,55);A.equal(world.intersectionWithShape(eye,{x:0,y:0,z:0,w:1},new R.Ball(.15),undefined,undefined,undefined,undefined,x=>x.handle===wall.handle||x.handle===floor.handle),null);return eye.distanceTo(player)};
  draw();A.deepEqual(eye.toArray(),[0,2.01,-6+4.16]);A.deepEqual(aim.toArray(),[0,.44,-12]);
  player.z=0;r.pickupPose=pose(1,0,-3.8);const short=draw();A(short<4.6&&eye.z<3.55);
  player.z=-6;r.pickupPose=pose(1.1,0,12);const returning=draw();A(returning>short&&returning<Math.hypot(4.16,2.01));A.equal(draw(),returning);
  for(let k=12;k<45;k++){r.pickupPose=pose(k*.1,0,12);draw();}
  A.deepEqual(eye.toArray(),[0,2.01,-6+4.16]);A.deepEqual(aim.toArray(),[0,.44,-12]);
 }finally{world.free()}
});

test('The optional formal camera owns only the actual occupied rigid pickup, not default vehicles, B2 handoff, rear/cockpit or outcome',()=>{
 const formal={},practice={},q={pickupPose:pose(0),formalRapierPickup:true,formalRigidTruck:formal};
 const who=(r=q,mode='land',view='run',rear=false,eye=false)=>measuredPickupChaseOwner(r,mode,view,rear,eye);
 A.equal(who(),formal);A.equal(who(q,'land','paused'),formal);
 for(const mode of ['air','apron','dock','sea'])A.equal(who(q,mode),null);
 for(const view of ['ready','lost','won'])A.equal(who(q,'land',view),null);
 A.equal(who(q,'land','run',true),null);A.equal(who(q,'land','run',false,true),null);
 A.equal(who({...q,done:true}),null);A.equal(who({...q,formalRigidTruck:null}),null);A.equal(who({...q,formalRapierPickup:false}),null);
 A.equal(who({...q,practiceMode:'atv'}),null);A.equal(who({...q,practiceMode:'physical-pickup',physicalPickup:practice}),practice);
 const c=createPickupPracticeChase();for(let t=0;t<=120;t++)c.sample(pose(t/120,t/120,12),formal);
 A.equal(c.sample(pose(0,.2,0),{}).focus,0);A.equal(c.sample(pose(0,.2,0),{}).headingError,0);
});
