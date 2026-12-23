import test from 'node:test';
import A from 'node:assert/strict';
import {createWorldAirControl,gameAirSpace,signedAngle,AIR_AREA} from './islands-free-air-controls.mjs';
import {createFlightPointerRoute,bindFlightPointer,observeFlightChase} from './game-flight-pointer.mjs';
import {airViewAim} from './air-view.mjs';

const start={x:280,y:112,z:430,h:.29,speed:9},dt=1/60,space=gameAirSpace(()=>-3);
const newPlane=(p=start)=>createWorldAirControl(p,space);
const still={mouseSteer:0,mouseLift:0},neutral={yaw:0,pitch:0};
const vec=(x=0,y=0,z=0)=>({x,y,z,set(a,b,c){this.x=a;this.y=b;this.z=c;return this;}});
const copy=o=>[o.x,o.y,o.z];
function run(sign=1,observe=false){
 const position=newPlane(),base=newPlane(),mouse=createFlightPointerRoute();
 mouse.setCapture(true);mouse.observe(observe);
 let loaded=0,p,q;
 for(let i=0;i<96;i++){
  if(i%3===0)mouse.motion({dx:8*sign,dy:-10*sign,trusted:true});
  p=position.step({gas:true,readFlightPointer:()=>{loaded++;return mouse.tick();}},dt);
  q=base.step({gas:true},dt);
 }
 return {p,q,look:mouse.view(),loaded};
}
test('original motion is unchanged with a neutral adapter and keyboard axis wins over mouse',()=>{
 const a=newPlane(),b=newPlane(),c=newPlane(),d=newPlane();
 let calls=0;
 for(let i=0;i<240;i++){
  const k={gas:i%91<50,brake:i%79<21,left:i%28<12,right:i%49<7,up:i%17<7,down:i%67<13};
  A.deepEqual(a.step(k,dt),b.step({...k,readFlightPointer:()=>{calls++;return still;}},dt));
  const edge={gas:true,left:true,down:true};
  A.deepEqual(c.step(edge,dt),d.step({...edge,readFlightPointer:()=>({mouseSteer:-1,mouseLift:1})},dt));
 }
 A.equal(calls,240);
 A.throws(()=>b.step({readFlightPointer:()=>{calls++;return still;}},.09),RangeError);
 A.equal(calls,240);
});
test('normal mouse produces real world displacement, signed heading and pitch in both directions',()=>{
 for(const k of [1,-1]){
  const {p,q,look,loaded}=run(k);
  A.equal(loaded,96);
  A.ok(signedAngle(p.h,q.h)*k<-.3);
  A.ok((p.y-q.y)*k>2&&p.pitch*k>.025);
  A.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>3);
  A.deepEqual(look,neutral);
 }
 const near=newPlane({...start,y:180.99});
 for(let i=0;i<60;i++)near.step({gas:true,readFlightPointer:()=>({mouseSteer:0,mouseLift:1})},dt);
 A.equal(near.read().y,AIR_AREA.ceiling);A.equal(near.read().boundary,'ceiling');
});
test('observe moves both camera presenters but no game position/yaw/pitch, release dumps old input',()=>{
 const observed=run(1,true);A.deepEqual(observed.p,observed.q);
 A.ok(observed.look.yaw<-.5&&observed.look.pitch>=.4);
 const eye=vec(0,5.2,-12.3), target=vec(0,-2.25,17),pos=vec(0,0,0);
 A.equal(observeFlightChase(eye,target,pos,0,neutral,()=>-3),false);
 const normal=copy(eye);
 A.equal(observeFlightChase(eye,target,pos,0,observed.look,()=>-3),true);
 A.notDeepEqual(copy(eye),normal);
 const aim=vec(),up=vec(),pilot={heading:0,roll:0,pitch:.20};
 airViewAim(aim,up,pos,pilot,false);const legacy=copy(aim);
 airViewAim(aim,up,pos,pilot,false,neutral);A.ok(aim.y>legacy[1]);
 airViewAim(aim,up,pos,pilot,false,observed.look);A.notEqual(aim.x,legacy[0]);
 const r=createFlightPointerRoute();r.setCapture(true);
 r.motion({dx:40,dy:-40,trusted:true});r.observe(true);A.deepEqual(r.tick(),still);
 r.motion({dx:23,dy:-17,trusted:true});A.notDeepEqual(r.view(),neutral);
 r.observe(false);A.deepEqual(r.tick(),still);A.deepEqual(r.view(),neutral);
 r.motion({dx:100,dy:100,trusted:false});A.deepEqual(r.tick(),still);
});
function fixture(){
 class Bus{
  constructor(){this.handlers=new Map();}
  addEventListener(n,f){const a=this.handlers.get(n)||[];a.push(f);this.handlers.set(n,a);}
  fire(n,e={}){for(const f of this.handlers.get(n)||[])f(e);}
 }
 const doc=new Bus(),win=new Bus(),canvas=new Bus(),button=new Bus(),panel={},label={};
 let active=true,shown=false,requests=0,exits=0,serial=0;
 const timers=new Map();
 doc.activeElement=canvas;doc.pointerLockElement=null;
 doc.exitPointerLock=()=>{exits++;doc.pointerLockElement=null;doc.fire('pointerlockchange',{timeStamp:900});};
 canvas.requestPointerLock=()=>{requests++;};
 canvas.focus=()=>{doc.activeElement=canvas;};
 win.setTimeout=f=>{timers.set(++serial,f);return serial;};win.clearTimeout=i=>timers.delete(i);
 const r=bindFlightPointer({doc,win,canvas,button,label,panel,allowed:()=>active,visible:()=>shown});
 return {doc,win,canvas,button,panel,label,r,ready(v){active=v;},shown(v){shown=v;},requests:()=>requests,exits:()=>exits,
  lock(t=100){doc.pointerLockElement=canvas;doc.fire('pointerlockchange',{timeStamp:t});},
  unlock(){doc.pointerLockElement=null;doc.fire('pointerlockchange',{timeStamp:150});},
  timeout(){const a=[...timers.values()];for(const f of a)f();},
  move(x,y,{t=120,trusted=true}={}){doc.fire('mousemove',{target:canvas,isTrusted:trusted,timeStamp:t,movementX:x,movementY:y});}
 };
}
test('launch is synchronous on a real gesture contract; no input before paint, first known warp only',()=>{
 const b=fixture();
 A.equal(b.r.launch({isTrusted:false}),false);A.equal(b.r.launch({isTrusted:true,pointerType:'touch'}),false);
 A.equal(b.r.launch({isTrusted:true,detail:1,clientX:133,clientY:251}),true);
 A.equal(b.requests(),1);b.lock();A.equal(b.r.readTick(),null);
 b.shown(true);b.r.sync();A.equal(b.panel.hidden,false);A.equal(b.button.hidden,true);
 b.move(-133,-251);A.deepEqual(b.r.readTick(),still);
 b.move(-133,-251,{t:123});A.notDeepEqual(b.r.readTick(),still);
 b.unlock();A.equal(b.r.readTick(),null);A.equal(b.button.hidden,false);
 b.button.fire('click',{isTrusted:true,detail:1,clientX:133,clientY:251});b.lock(300);
 b.move(188,-220,{t:306});A.notDeepEqual(b.r.readTick(),still);
});
test('only held Left Shift observes; release, pause, focus change and stage exit clear camera and physics buffer',()=>{
 const b=fixture();b.shown(true);
 b.canvas.fire('click',{isTrusted:true});b.lock();b.move(12,-12);
 b.win.fire('keydown',{isTrusted:true,code:'ShiftRight'});b.move(12,-12);A.deepEqual(b.r.view(),neutral);
 b.win.fire('keydown',{isTrusted:true,code:'ShiftLeft'});b.move(12,-12);A.notDeepEqual(b.r.view(),neutral);A.deepEqual(b.r.readTick(),still);
 b.win.fire('keyup',{isTrusted:true,code:'ShiftLeft'});A.deepEqual(b.r.view(),neutral);A.deepEqual(b.r.readTick(),still);
 b.move(12,-12);b.ready(false);b.r.sync();A.equal(b.r.readTick(),null);A.equal(b.exits(),1);
 b.ready(true);b.shown(false);b.r.sync();A.equal(b.requests(),1);
 b.shown(true);b.r.sync();A.equal(b.requests(),1);
 b.button.fire('click',{isTrusted:true});b.lock();A.deepEqual(b.r.readTick(),still);
 b.move(12,-12);b.canvas.fire('blur');A.equal(b.r.readTick(),null);
 b.button.fire('click',{isTrusted:true});b.lock();A.deepEqual(b.r.readTick(),still);
 b.win.fire('blur');A.equal(b.r.readTick(),null);
});
test('denied, timed out or late lock after leaving air never consumes flight deltas',()=>{
 const b=fixture();b.shown(true);
 b.r.launch({isTrusted:true});b.doc.fire('pointerlockerror');A.equal(b.r.readTick(),null);A.match(b.label.textContent,/未能锁定/);
 b.button.fire('click',{isTrusted:true});b.timeout();A.equal(b.r.readTick(),null);
 b.lock();A.equal(b.exits(),1);A.equal(b.r.readTick(),null);
 b.button.fire('click',{isTrusted:true});b.ready(false);b.r.sync();b.lock();
 A.equal(b.exits(),2);A.equal(b.panel.hidden,true);A.deepEqual(b.r.view(),neutral);
});

test('opposite relative movement in one update cancels before the stick and view limits',()=>{
 const r=createFlightPointerRoute();r.setCapture(true);
 const pairs=[[85,75],[116,62],[148,49],[180,36],[1600,-2000]];
 for(const [dx,dy] of pairs){r.motion({dx,dy,trusted:true});r.motion({dx:-dx,dy:-dy,trusted:true});}
 A.deepEqual(r.tick(),still);
 r.observe(true);
 for(const [dx,dy] of pairs){r.motion({dx,dy,trusted:true});r.motion({dx:-dx,dy:-dy,trusted:true});}
 A.deepEqual(r.view(),neutral);A.deepEqual(r.tick(),still);
 r.observe(false);r.motion({dx:18,dy:-5,trusted:true});
 const steering=r.tick();A.ok(steering.mouseSteer<0&&steering.mouseLift>0);
});
