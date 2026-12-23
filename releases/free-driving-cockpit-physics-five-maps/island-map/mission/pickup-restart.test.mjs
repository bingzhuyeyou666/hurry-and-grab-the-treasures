import test from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from './rules.mjs';
import {roads} from '../routes.js';
import {arc,closedLane,OBSTACLES,side} from './course.mjs';

const step=(r,n,input)=>{for(let i=0;i<n;i++)r.step(1/60,input)};
function crash({kind=2,road='AS',incoming=1,reverse=false}={}){
 const m=new Mission(),o=OBSTACLES.find(o=>o.road===road),p=m.player,b=m.enemy;
 m.island='A';m.landPick=kind;m.enterLand();
 p.road=road;p.reverse=reverse;
 const start=o.s-incoming*8;
 p.cursor=reverse?roads[road].len-start:start;p.lateral=(reverse?-1:1)*o.lane;
 b.road=road;b.cursor=o.s+40;b.lateral=-.7;
 m.roadPose(p);m.roadPose(b);
 const travel=incoming*(reverse?-1:1)>0?'gas':'brake';
 for(let i=0;i<1200&&!m.stalled;i++)step(m,1,{[travel]:true});
 assert.equal(m.stalled,o.id);assert.equal(p.speed,0);assert.equal(p.hp,69);
 return {m,p,o,travel,opposite:travel==='gas'?'brake':'gas',at:arc(p)};
}
test('restart prevents repeating one hard contact under held gas without allowing lane penetration',()=>{
 const {m,p,o,travel,at}=crash();
 step(m,1,{interact:true,[travel]:true});
 for(let i=0;i<140;i++){step(m,1,{[travel]:true});assert.equal(closedLane(p,arc(p),arc(p),p.lateral),undefined);}
 assert.equal(p.hp,69);assert.equal(p.speed,0);assert.equal(m.counts.hard,1);assert.equal(m.counts.restarted,1);
 assert.equal(m.restartBlocked,'brake');assert.ok(arc(p)>=at&&arc(p)<o.s-2.154);
 const current=m.tickNo;m.pause();step(m,180,{gas:true});assert.equal(m.tickNo,current);m.pause();
 step(m,40,{gas:true});assert.equal(m.counts.hard,1);
});
test('reverse needs released throttle and the original hold; a later real re-impact still costs 31',()=>{
 const {m,p,at}=crash();
 step(m,1,{interact:true,gas:true});step(m,45,{gas:true});
 step(m,115,{brake:true,gas:true});
 assert.equal(p.speed,0);assert.ok(arc(p)>at-.025);assert.ok(m.escapeAfterRestart);
 step(m,20,{brake:true});assert.equal(p.speed,0);
 step(m,95,{brake:true});assert.ok(p.speed<-.80);assert.ok(arc(p)<at-.42);assert.equal(m.escapeAfterRestart,null);
 step(m,180,{gas:true});assert.ok(m.stalled);assert.equal(m.counts.hard,2);assert.equal(p.hp,38);
});
test('steer at the boundary, then advance around the same box; no phase through or forced steering',()=>{
 const {m,p,o,at}=crash();
 const originalSide=side(p);
 step(m,1,{interact:true,gas:true});step(m,45,{gas:true});
 assert.equal(side(p),originalSide);assert.ok(arc(p)-at<.025);
 for(let i=0;i<115;i++){
  step(m,1,{left:true,gas:true});
  assert.equal(closedLane(p,arc(p),arc(p),p.lateral),undefined);
 }
 assert.ok(side(p)<0);assert.equal(m.escapeAfterRestart,null);step(m,275,{gas:true});
 assert.ok(arc(p)>o.s+3);assert.equal(m.counts.hard,1);assert.equal(p.hp,69);
});
test('a barricade hit in actual reverse holds backward torque, but forward can leave',()=>{
 const {m,p,o,at}=crash({road:'HF',incoming:-1});
 step(m,1,{interact:true,brake:true});step(m,100,{brake:true});
 assert.equal(m.restartBlocked,'gas');assert.equal(p.hp,69);
 assert.ok(arc(p)>o.s+2.54);assert.ok(at-arc(p)<.025);
 step(m,62,{gas:true});assert.ok(p.speed>0);assert.ok(arc(p)>at+.42);assert.equal(m.escapeAfterRestart,null);
});
test('logical turnaround does not permit driving back into original obstruction; a new road gets original contact',()=>{
 const {m,p,o}=crash({road:'AS',incoming:-1,reverse:true});
 step(m,1,{interact:true,gas:true});step(m,64,{gas:true});
 assert.equal(m.restartBlocked,'brake');
 step(m,1,{reverse:true,brake:true});step(m,95,{brake:true});assert.equal(m.restartBlocked,'gas');
 assert.equal(m.counts.hard,1);assert.ok(arc(p)>o.s+2.154);
 p.road='HF';p.cursor=68;p.lateral=.92;p.speed=0;m.roadPose(p);
 step(m,440,{gas:true});assert.equal(m.stalled,'freight-barrier');assert.equal(m.counts.hard,2);assert.equal(p.hp,38);
});
test('ordinary motorcycle restart is untouched, a fresh pickup crash still follows original durability floor',()=>{
 const {m,p,travel}=crash({kind:1});
 step(m,1,{interact:true,[travel]:true});step(m,80,{[travel]:true});
 assert.equal(m.counts.hard,2);assert.equal(p.hp,38);assert.equal(m.escapeAfterRestart,null);
 const x=crash();x.p.hp=4;step(x.m,1,{interact:true});step(x.m,140,{brake:true});step(x.m,195,{gas:true});
 assert.equal(x.m.counts.hard,2);assert.equal(x.p.hp,1);assert.equal(x.p.speed,0);
});

test('an escape steer clipped by real R15 truck clearance does not falsely rearm the crate',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {makeParkingGuard}=await import('./physics/parking.mjs');
 const buf=await readFile(new URL('./fleet/pickup-v04.glb',import.meta.url));
 const chassis=(await new GLTFLoader().parseAsync(Uint8Array.from(buf).buffer,'')).scene;
 chassis.scale.setScalar(.394);
 const bikeBytes=await readFile(new URL('./fleet/road-moto.glb',import.meta.url));
 const bike=(await new GLTFLoader().parseAsync(Uint8Array.from(bikeBytes).buffer,'')).scene;
 bike.scale.setScalar(.66);
 const guard=await makeParkingGuard({1:bike,2:chassis});
 const {m,p,o}=crash();
 step(m,1,{interact:true,gas:true});m.startGrace=0;
 p.cursor=o.s-o.halfLength-1.115-.00008;p.lateral=o.lane-.97+.005;p.speed=.11;m.roadPose(p);
 const b=m.enemy;b.cursor=p.cursor;b.lateral=-1.21;m.roadPose(b);
 let lo=-1.24,hi=p.lateral;
 for(let i=0;i<24;i++){
  b.lateral=(lo+hi)/2;m.roadPose(b);
  if(guard.clearance(p,b)>.0465)lo=b.lateral;else hi=b.lateral;
 }
 b.lateral=lo;m.roadPose(b);m.parking=guard;
 const start=p.cursor,lat=p.lateral;
 assert.ok(m.parking.clearance(p,b)>.045);
 m.driveLand({left:true,gas:true},()=>false);
 assert.equal(p.cursor,start);assert.equal(p.speed,0);assert.equal(m.restartBlocked,'brake');
 assert.ok(p.lateral>lat-.005 && m.escapeAfterRestart);
 assert.ok(!closedLane(p,start,p.cursor,p.lateral));
 // Once the real car is out of the way, following that exact same requested
 // steer opens the outer edge and re-enables normal gas with no ghost hit.
 b.cursor=start+29;m.roadPose(b);
 m.driveLand({left:true,gas:true},()=>false);assert.equal(m.escapeAfterRestart,null);
 m.driveLand({left:true,gas:true},()=>false);assert.ok(p.cursor>start);
 assert.ok(!closedLane(p,start,p.cursor,p.lateral)&&p.hp===69&&m.counts.hard===1);
});
