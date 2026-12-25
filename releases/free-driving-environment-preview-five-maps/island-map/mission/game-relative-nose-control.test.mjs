import test from 'node:test';import A from 'node:assert/strict';
import {Vector3 as V,PerspectiveCamera} from 'three';
import {createFlightPointerRoute,alignFlightChase} from './game-flight-pointer.mjs';
import {DEFAULT_FLIGHT_FEEL,normalizeFlightFeel,createFlightFeelStorage,FLIGHT_FEEL_KEY,keyboardFlightAxes,resolveFlightSpecials} from './keyboard-led-flight.mjs';
import {createWorldAirControl,gameAirSpace,AIR_AREA} from './islands-free-air-controls.mjs';
import {GAME_NOSE_LIMIT} from './game-nose-motion.mjs';
const feel=(x={})=>({...DEFAULT_FLIGHT_FEEL,...x});
const route=(opt={})=>{const r=createFlightPointerRoute({feel:()=>feel(opt)});r.setCapture(true);return r;};
const dt=1/60,near=(a,b,e=1e-9)=>A.ok(Math.abs(a-b)<e,[a,b]);
test('modern relative mouse consumes true net travel once, preserves actual key override and independent observe; old input stays available',()=>{
 const a=route(),b=route();
 a.motion({dx:10,dy:30,trusted:true});a.motion({dx:-10,dy:-5,trusted:true});a.motion({dx:12,dy:800,trusted:false});
 const q=a.tick(dt);near(q.pitchDelta,25*.0026);A.equal(a.tick(dt).pitchDelta,0);A.equal(q.mouseSteer,0);
 for(let i=0;i<2;i++){b.motion({dx:0,dy:12.5,trusted:true});near(b.tick(dt*.5).pitchDelta,q.pitchDelta*.5);}
 const inverted=route({invertY:true});inverted.motion({dx:0,dy:25,trusted:true});near(inverted.tick(dt).pitchDelta,-q.pitchDelta);
 a.observe(true);a.motion({dx:70,dy:40,trusted:true});A.equal(a.tick(dt).pitchDelta,0);A.notDeepEqual(a.view(),{yaw:0,pitch:0});a.observe(false);A.equal(a.tick(dt).pitchDelta,0);
 a.setCapture(false);A.deepEqual(a.tick(dt),{mouseSteer:0,mouseLift:0});
 const legacy=route({mode:'legacy'});legacy.motion({dx:6,dy:-5,trusted:true});const old=legacy.tick(dt);A(old.mouseSteer<0&&old.mouseLift>0);A.equal(old.pitchCaptured,undefined);
 const axis=keyboardFlightAxes({left:true,climb:true,airTurnScale:1.35,readFlightPointer:()=>q},true,dt);A.equal(axis.turn,-1);A.equal(axis.turnScale,1.35);A.equal(axis.lift,1);
});
test('same virtual body holds selected real game attitude, reverse/explicit level, optional assist and ownership loss',()=>{
 const make=()=>createWorldAirControl({x:220,y:80,z:300,h:0,speed:8},gameAirSpace(()=>0));
 const tick=(m,r,extra={})=>m.step({airControlMode:'keyboard',airTurnScale:1.35,gas:true,readFlightPointer:r.tick,...extra},dt);
 const perform=(m,r,dy=1)=>{for(let j=0;j<60;j++){r.motion({dx:0,dy,trusted:true});tick(m,r);} };
 const m=make(),r=route();perform(m,r);const pitch=m.read().pitch;near(pitch,.156);
 for(let j=0;j<120;j++)tick(m,r);near(m.read().pitch,pitch);
 perform(m,r,-1);near(m.read().pitch,0);
 perform(m,r);for(let j=0;j<60;j++)tick(m,r,{up:true,down:true});near(m.read().pitch,0);
 const assist=route({autoLevel:true}),b=make();perform(b,assist);for(let j=0;j<120;j++)tick(b,assist);near(b.read().pitch,0);
 const loss=route(),c=make();perform(c,loss);loss.setCapture(false);for(let j=0;j<120;j++)tick(c,loss);near(c.read().pitch,0);
});
test('existing actual virtual volume refuses more height but preserves an actively chosen nose and accepts reversal/heading input',()=>{
 const m=createWorldAirControl({x:240,y:180,z:300,h:0,speed:8},gameAirSpace(()=>0)),r=route();
 for(let j=0;j<180;j++){r.motion({dx:0,dy:3,trusted:true});m.step({gas:true,airControlMode:'keyboard',readFlightPointer:r.tick},dt);}
 const p=m.read();A.equal(p.y,AIR_AREA.ceiling);near(p.pitch,GAME_NOSE_LIMIT);A.equal(p.boundary,'ceiling');
 for(let j=0;j<200;j++){r.motion({dx:0,dy:-3,trusted:true});m.step({gas:true,right:j<30,airControlMode:'keyboard',airTurnScale:1.35,readFlightPointer:r.tick},dt);}
 A(m.read().y<AIR_AREA.ceiling&&m.read().pitch<0&&m.read().h!==p.h);
});
test('actual Three camera frame follows ordinary pitch, extreme dive does not flip heading, observed look owns only camera',()=>{
 const eye=new V(),aim=new V(),pos=new V(14,100,23),h=.61,cam=new PerspectiveCamera();
 const framing={distance:12.3,height:5.2,lead:17,aimHeight:-2.25};
 const read=(p,view)=>{alignFlightChase(eye,aim,pos,h,p,framing,view,()=>0);cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld(true);return cam.getWorldDirection(new V());};
 const a=read(0,null),b=read(.5,null);near(Math.asin(b.y)-Math.asin(a.y),.5);
 const dive=read(-GAME_NOSE_LIMIT,null);A(dive.y<-.98);A(dive.x*Math.sin(h)+dive.z*Math.cos(h)>0);
 const view=read(.5,{yaw:.4,pitch:-.1,observing:true});A(view.angleTo(b)>.05);A.deepEqual(read(.5,null).toArray(),b.toArray());A.deepEqual(pos.toArray(),[14,100,23]);
});
test('saved legacy profile remains legacy, current defaults/independent custom bindings and invert/assist persist',()=>{
 let state=JSON.stringify({version:1,feel:{mode:'legacy',vertical:.9,horizontal:1.2}});
 const storage={getItem:k=>{A.equal(k,FLIGHT_FEEL_KEY);return state;},setItem:(k,v)=>{A.equal(k,FLIGHT_FEEL_KEY);state=v;}};
 const s=createFlightFeelStorage(storage);A.equal(s.read().mode,'legacy');A.equal(s.read().turn,1.35);A.equal(s.read().autoLevel,false);
 A(s.save({...s.read(),mode:'keyboard',turn:1.8,invertY:true,autoLevel:true}));const t=createFlightFeelStorage(storage).read();
 A.deepEqual([t.mode,t.turn,t.invertY,t.autoLevel],['keyboard',1.8,true,true]);
 const keys=resolveFlightSpecials({gas:'KeyI',brake:'KeyK',left:'KeyJ',right:'KeyL',up:'KeyU',down:'KeyO',interact:'KeyZ',select:'KeyQ'},t);
 A.equal(keys.interact,'KeyZ');A.equal(keys.rollLeft,'KeyQ');A.equal(keys.rollRight,'KeyE');A.equal(keys.boost,'Space');A.equal(normalizeFlightFeel({turn:10}).turn,1.8);
});
