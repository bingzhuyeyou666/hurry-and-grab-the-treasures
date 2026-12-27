import {test} from 'node:test';
import A from 'node:assert/strict';
import {createFlightPointerRoute,bindFlightPointer,scenarioFlightPointerSeat,scenarioFlightAxes} from './game-flight-pointer.mjs';
import {DEFAULT_MOUSE_FLIGHT_FEEL,keyboardFlightAxes,createFlightFeelStorage,FLIGHT_FEEL_KEY} from './keyboard-led-flight.mjs';
import {createWorldAirControl,gameAirSpace} from './islands-free-air-controls.mjs';
import {Race as Tide,initPhysics as tideInit} from './tidal/sim.mjs';
import {Race as Ridge,initPhysics as ridgeInit} from './ridge/sim.mjs';
import {Race as Reef,initPhysics as reefInit} from './reef/sim.mjs';
import {Race as Polar,initPhysics as polarInit} from './polar/sim.mjs';
const mouse=(changes={})=>{const r=createFlightPointerRoute({feel:()=>({...DEFAULT_MOUSE_FLIGHT_FEEL,...changes})});r.setCapture(true);return r;};
const close=(a,b)=>A.ok(Math.abs(a-b)<1e-8,[a,b]);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
test('New mouse-primary relative packets have correct up/right polarity, independent sensitivity, opposite cancellation and exclusive movement input',()=>{
 const r=mouse();r.motion({dx:5,dy:-10,trusted:true});const q=r.tick(1/60);
 A(q.mousePrimary&&q.mouseSteer<0&&q.pitchDelta>0&&q.mouseRoll===0);close(q.pitchDelta,.026);
 const a=keyboardFlightAxes({airMousePrimary:true,left:true,descend:true,airRollRight:true,readFlightPointer:()=>q},true,1/60);
 A(a.turn>0);A.equal(a.roll,0);A.equal(a.lift,0);close(a.pitchDelta,.026);
 r.motion({dx:-5,dy:0,trusted:true});A(r.tick(1/60).mouseSteer>0,'actual opposite relative motion cannot be swallowed by previous mouse tail');
 A.equal(keyboardFlightAxes({airMousePrimary:true,left:true,descend:true},true,1/60).turn,0);
 const invert=mouse({invertY:true}),sensitive=mouse({vertical:2,horizontal:2});
 invert.motion({dx:5,dy:-10,trusted:true});sensitive.motion({dx:5,dy:-10,trusted:true});
 close(invert.tick(1/60).pitchDelta,-.026);const b=sensitive.tick(1/60);close(b.pitchDelta,.052);A(b.mouseSteer<q.mouseSteer);
 r.observe(true);r.motion({dx:54,dy:-12,trusted:true});const viewOnly=r.tick(1/60);A.equal(viewOnly.mouseSteer,0);A.equal(viewOnly.pitchDelta,0);A(r.view().observing);r.observe(false);
 r.motion({dx:20,dy:20,trusted:true});r.motion({dx:-20,dy:-20,trusted:true});const zero=r.tick(1/60);A.equal(zero.mouseSteer,0);A.equal(zero.pitchDelta,0);
 r.setCapture(false);A.deepEqual(r.tick(1/60),{mouseSteer:0,mouseLift:0});
});
test('New saved profile migrates old movement mode to explicit full mouse with correct polarity and persistence; compatible modes remain genuinely selectable',()=>{
 let raw=JSON.stringify({version:1,feel:{mode:'legacy',vertical:.9,horizontal:1.6,invertY:true,autoLevel:true,turn:1.2,boost:'KeyB'}});const store={getItem:k=>{A.equal(k,FLIGHT_FEEL_KEY);return raw;},setItem:(k,v)=>{A.equal(k,FLIGHT_FEEL_KEY);raw=v;}};
 const p=createFlightFeelStorage(store,{mouseDefault:true});A.deepEqual([p.read().mode,p.read().vertical,p.read().horizontal,p.read().turn,p.read().boost,p.read().invertY,p.read().autoLevel],['mouse',.9,1.6,1.2,'KeyB',false,false]);
 A(p.save({...p.read(),mode:'keyboard',invertY:true}));A.equal(JSON.parse(raw).version,2);
 const stored=createFlightFeelStorage(store,{mouseDefault:true});A.equal(stored.read().mode,'keyboard');A.equal(stored.read().invertY,true);
 A(stored.save({...stored.read(),mode:'legacy'}));A.equal(createFlightFeelStorage(store,{mouseDefault:true}).read().mode,'legacy');
 raw=null;A.equal(createFlightFeelStorage(store,{mouseDefault:true}).read().mode,'mouse');
});
test('Wheel selects only three existing game speed commands while trusted and captured; pause releases input, fresh flight resets cruise',()=>{
 class Bus{constructor(){this.f={}}addEventListener(k,f){(this.f[k]??=[]).push(f)}fire(k,e={}){for(const f of this.f[k]??[])f(e)}}
 const doc=new Bus(),win=new Bus(),canvas=new Bus(),button=new Bus(),label={},panel={};let active=true;
 doc.activeElement=canvas;doc.pointerLockElement=null;canvas.requestPointerLock=()=>{};canvas.focus=()=>{doc.activeElement=canvas};
 doc.exitPointerLock=()=>{doc.pointerLockElement=null;doc.fire('pointerlockchange')};win.setTimeout=()=>1;win.clearTimeout=()=>{};
 const r=bindFlightPointer({doc,win,canvas,button,label,panel,allowed:()=>active,visible:()=>active,feel:()=>DEFAULT_MOUSE_FLIGHT_FEEL});
 let prevented=0;const wheel=(y,trusted=true)=>canvas.fire('wheel',{isTrusted:trusted,deltaY:y,preventDefault(){prevented++}});
 A.equal(r.speedLevel(),0);wheel(-100);A.equal(r.speedLevel(),0);A(r.launch({isTrusted:true}));
 doc.pointerLockElement=canvas;doc.fire('pointerlockchange',{timeStamp:1});A(r.held());
 wheel(-100,false);A.equal(r.speedLevel(),0);wheel(-100);A.equal(r.speedLevel(),1);wheel(-100);A.equal(r.speedLevel(),1);
 wheel(100);A.equal(r.speedLevel(),0);wheel(100);A.equal(r.speedLevel(),-1);wheel(100);A.equal(r.speedLevel(),-1);
 A.equal(prevented,5);active=false;r.sync();A(!r.held());A.equal(r.readTick(),null);wheel(-100);A.equal(r.speedLevel(),-1);r.resetSpeed();A.equal(r.speedLevel(),0);
});
test('Original virtual world uses both real mouse axes, preserves pitch on release, and the boundary remains real',()=>{
 const a=createWorldAirControl({x:220,y:80,z:300,h:0,speed:8},gameAirSpace(()=>0)),r=mouse();
 for(let i=0;i<60;i++){r.motion({dx:3,dy:-1,trusted:true});a.step({gas:true,airControlMode:'keyboard',airMousePrimary:true,readFlightPointer:r.tick},1/60);}
 const p=a.read();A(p.h<-.13&&p.pitch>.15&&p.y>80&&p.x<219);
 for(let i=0;i<120;i++)a.step({gas:true,airControlMode:'keyboard',airMousePrimary:true,readFlightPointer:r.tick},1/60);
 close(a.read().pitch,p.pitch);
 for(let i=0;i<60;i++){r.motion({dx:-2,dy:1,trusted:true});a.step({gas:true,airControlMode:'keyboard',airMousePrimary:true,readFlightPointer:r.tick},1/60);}
 close(a.read().pitch,0);A(a.read().h>p.h);
});
const maps=[
 ['tidal-port',Tide,tideInit,{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},'fly',120],
 ['ridge-reservoir',Ridge,ridgeInit,{freeFlight:true,freeTruck:true,freeWater:true},'ridgePlane',120],
 ['white-reef-lagoon',Reef,reefInit,{freeFlight:true,freeLand:true,freeWater:true},'reefPlane',120],
 ['polar-lantern-bay',Polar,polarInit,{freeFlight:true,freeLand:true,freeWater:true},'polarPlane',120]
];
for(const [id,Factory,init,options,plane,n]of maps)test(id+' actual game body responds to mouse horizontal, upward and downward with genuine travel, not a camera-only offset',async()=>{
 await init();const a=new Factory(options),r=mouse();try{
  a.setKeyboardAir?.();const start={...a[plane]};
  for(let i=0;i<n;i++){r.motion({dx:1.8,dy:-.6,trusted:true});a.step({gas:true,airControlMode:'keyboard',airMousePrimary:true,airTurnScale:1.35,readFlightPointer:r.tick});A.equal(a.stage,'air');}
  const changed={...a[plane]};A(angle(changed.yaw-start.yaw)<-.12);A(changed.pitch>.1);A(changed.y>start.y+.01);A(Math.abs(changed.x-start.x)>.1);
  for(let i=0;i<60;i++)a.step({gas:true,airControlMode:'keyboard',airMousePrimary:true,readFlightPointer:r.tick});
  close(a[plane].pitch,changed.pitch);
  for(let i=0;i<n;i++){r.motion({dx:-1.6,dy:.6,trusted:true});a.step({gas:true,airControlMode:'keyboard',airMousePrimary:true,readFlightPointer:r.tick});}
  A(a[plane].pitch<changed.pitch-.07);A(scenarioFlightPointerSeat(id,'paused',a,true)===false);
 }finally{a.free();}
});
test('Only explicitly selected mouse-primary aircraft can consume ground taxi pointer input; other seats and pause remain refused',()=>{
 const q={stage:'air',fly:{ground:true},done:false};
 A.equal(scenarioFlightPointerSeat('tidal-port','run',q),false);
 A.equal(scenarioFlightPointerSeat('tidal-port','run',q,true),true);
 A.equal(scenarioFlightPointerSeat('tidal-port','paused',q,true),false);q.stage='land';A.equal(scenarioFlightPointerSeat('tidal-port','run',q,true),false);
 const r=mouse();r.motion({dx:20,dy:-20,trusted:true});const a=scenarioFlightAxes({airMousePrimary:true,readFlightPointer:r.tick},false,1/120);A(a.turn>0);A.equal(a.lift,0);
});

test('Production capture gate discards an old exit-in-progress when a later actual capture is accepted before the old unlock event',()=>{
 class Bus{constructor(){this.f={}}addEventListener(k,f){(this.f[k]??=[]).push(f)}fire(k,e={}){for(const f of this.f[k]??[])f(e)}}
 const doc=new Bus(),win=new Bus(),canvas=new Bus(),button=new Bus(),label={},panel={};let exits=0;
 doc.activeElement=canvas;doc.pointerLockElement=null;canvas.requestPointerLock=()=>{};canvas.focus=()=>{doc.activeElement=canvas};
 // Actual ownership may change synchronously; notification is asynchronous.
 doc.exitPointerLock=()=>{exits++;doc.pointerLockElement=null;};win.setTimeout=()=>1;win.clearTimeout=()=>{};
 const r=bindFlightPointer({doc,win,canvas,button,label,panel,allowed:()=>true,visible:()=>true,feel:()=>DEFAULT_MOUSE_FLIGHT_FEEL});
 const capture=()=>{A(r.launch({isTrusted:true}));doc.pointerLockElement=canvas;doc.fire('pointerlockchange',{timeStamp:2});A(r.held());};
 capture();r.release();A.equal(exits,1);A.equal(doc.pointerLockElement,null);
 // No old exit event has yet arrived. The new successful ownership event
 // must not let the former release flag consume this new seat's pause.
 capture();r.release();A.equal(exits,2);A.equal(doc.pointerLockElement,null);A(!r.held());
 doc.fire('pointerlockchange');A.equal(exits,2);
});
