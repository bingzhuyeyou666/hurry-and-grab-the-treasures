import {test} from 'node:test';
import {strict as A} from 'node:assert';
import {createFlightPointerRoute,observeFlightChase,bindFlightPointer} from './game-flight-pointer.mjs';
import {DT,V} from './reef/routes.mjs';
import {REEF_STRIP,startReefCraft,moveReefCraft} from './reef/reef-world-flight.mjs';
import {Race,initPhysics} from './reef/sim.mjs';
import {Vector3} from 'three';
const noAwards=()=>{};
const pointer=()=>{const r=createFlightPointerRoute();r.setCapture(true);return r;}
const moves=(p,u,n=1)=>{for(let i=0;i<n;i++)A.equal(moveReefCraft(p,u,noAwards),null);return p;};
const air=()=>startReefCraft();
test('White Reef relative flight really turns and climbs, with one analog read per actual update',()=>{
 const a=air(),b=air(),p=pointer();let calls=0;
 const get=dt=>{calls++;A.equal(dt,DT);return p.tick(dt)};
 for(let i=0;i<46;i++){
  if(i<12)p.motion({dx:7,dy:-5,trusted:true});
  moves(a,{gas:true,readFlightPointer:get});moves(b,{gas:true});
 }
 A.equal(calls,46);A.ok(a.x>b.x+.31);A.ok(a.y>b.y+.35);A.ok(a.yaw<b.yaw-.052);
 A.ok(a.z!==b.z);A.equal(a.v,b.v);
});
test('White Reef opposing packet cancellation and keyboard priorities preserve legacy motion exactly',()=>{
 const a=air(),b=air(),p=pointer();
 p.motion({dx:360,dy:-164,trusted:true});p.motion({dx:-360,dy:164,trusted:true});
 p.motion({dx:-2700,dy:516,trusted:false});
 moves(a,{gas:true,readFlightPointer:p.tick},30);moves(b,{gas:true},30);A.deepEqual(a,b);
 p.motion({dx:322,dy:-454,trusted:true});
 moves(a,{gas:true,left:true,descend:true,readFlightPointer:p.tick},70);moves(b,{gas:true,left:true,descend:true},70);A.deepEqual(a,b);
});
test('One raw packet decays over the same physical duration at both fixed-step rates',()=>{
 const a=pointer(),b=pointer();
 a.motion({dx:13,dy:-7,trusted:true});b.motion({dx:13,dy:-7,trusted:true});
 for(let i=0;i<6;i++)a.tick(1/60);
 for(let i=0;i<12;i++)b.tick(1/120);
 const A1=a.tick(1/60),B1=b.tick(1/120);
 A.ok(Math.abs(A1.mouseSteer-B1.mouseSteer)<1e-13);A.ok(Math.abs(A1.mouseLift-B1.mouseLift)<1e-13);
});
test('White Reef left Shift observation moves only the rendered camera, never the simulation',()=>{
 const a=air(),b=air(),p=pointer();p.observe(true);p.motion({dx:102,dy:-55,trusted:true});
 moves(a,{gas:true,readFlightPointer:p.tick},35);moves(b,{gas:true},35);A.deepEqual(a,b);
 const before=structuredClone(a),pos=new Vector3(a.x,a.y,a.z),eye=new Vector3(a.x,a.y+5,a.z+13.4),look=new Vector3(a.x,a.y+1.5,a.z-23);
 const old=eye.clone();A.equal(observeFlightChase(eye,look,pos,a.yaw+Math.PI,p.view(),()=>0),true);
 A.ok(eye.distanceTo(old)>1.2);A.deepEqual(a,before);
 p.observe(false);A.deepEqual(p.tick(),{mouseSteer:0,mouseLift:0});A.deepEqual(p.view(),{yaw:0,pitch:0});
});
test('White Reef actual landings release the control channel at wheel contact, keeping the real parked-to-pickup handoff',async()=>{
 await initPhysics();const race=new Race({freeFlight:true,freeLand:true,freeWater:true});
 const p=race.reefPlane;let reads=0;
 const read=()=>{reads++;return {mouseSteer:0,mouseLift:0}};
 const z=(REEF_STRIP.lowZ+REEF_STRIP.highZ)/2;
 Object.assign(p,{x:0,z,y:V+.009,yaw:0,v:17,dy:-1.6,turn:0,onDeck:false});
 race.step({descend:true,readFlightPointer:read});A.equal(reads,1);A.equal(p.onDeck,true);
 race.step({brake:true,readFlightPointer:read});A.equal(reads,1);
 Object.assign(p,{x:0,z:(REEF_STRIP.parkA+REEF_STRIP.parkB)/2,y:V+.006,yaw:0,v:0,dy:0,turn:0,onDeck:true});
 race.step({interact:true,brake:true,readFlightPointer:read});A.equal(race.stage,'apron');A.equal(reads,1);
 for(let i=0;i<2000&&race.stage==='apron';i++)race.step({readFlightPointer:read});
 A.equal(race.stage,'land');A.ok(race.reefTruck);A.equal(reads,1);race.free();
});
function listen(){
 const ls=new Map;
 return {addEventListener(k,f){if(!ls.has(k))ls.set(k,[]);ls.get(k).push(f)},emit(k,d={}){for(const a of ls.get(k)??[])a(d)}};
}
test('White Reef native adapter contract: pre-entry lease refuses input, pause erases, Continue needs fresh click, touch unavailable, focus/landing releases',()=>{
 const doc=Object.assign(listen(),{pointerLockElement:null,hidden:false});
 const win=Object.assign(listen(),{setTimeout(){return 1},clearTimeout(){}});
 const canvas=listen(),button=Object.assign(listen(),{hidden:true}),panel={hidden:true},label={textContent:''};
 let ownsRequests=0,releaseRequests=0,air=false,loading=true;
 canvas.focus=()=>{doc.activeElement=canvas};canvas.focus();
 canvas.requestPointerLock=()=>{ownsRequests++};
 doc.exitPointerLock=()=>{releaseRequests++;doc.pointerLockElement=null;doc.emit('pointerlockchange')};
 const api=bindFlightPointer({doc,win,canvas,button,panel,label,allowed:()=>loading||air,visible:()=>air});
 A.equal(api.launch({isTrusted:false}),false);A.equal(api.launch({isTrusted:true,pointerType:'touch'}),false);
 A.equal(api.launch({isTrusted:true,pointerType:'mouse'}),true);A.equal(ownsRequests,1);
 doc.pointerLockElement=canvas;doc.emit('pointerlockchange',{timeStamp:50});
 A.equal(api.held(),false);A.equal(panel.hidden,true);
 doc.emit('mousemove',{target:canvas,isTrusted:true,movementX:40,movementY:-10,timeStamp:190});
 loading=false;air=true;api.sync();A.equal(api.held(),true);A.deepEqual(api.readTick(),{mouseSteer:0,mouseLift:0});
 doc.emit('mousemove',{target:canvas,isTrusted:true,movementX:9,movementY:-8,timeStamp:220});A.ok(api.readTick().mouseSteer<0);
 air=false;api.sync();A.equal(releaseRequests,1);A.equal(api.readTick(),null);
 air=true;api.sync();A.equal(ownsRequests,1);A.equal(button.hidden,false);
 button.emit('click',{isTrusted:true});A.equal(ownsRequests,2);doc.pointerLockElement=canvas;doc.emit('pointerlockchange',{timeStamp:350});
 doc.emit('mousemove',{target:canvas,isTrusted:true,movementX:18,movementY:-17,timeStamp:530});
 win.emit('blur');A.equal(releaseRequests,2);A.equal(api.readTick(),null);
 button.emit('click',{isTrusted:true});doc.pointerLockElement=canvas;doc.emit('pointerlockchange',{timeStamp:630});
 air=false;api.sync();api.sync();A.equal(releaseRequests,3);A.equal(api.held(),false);
});
