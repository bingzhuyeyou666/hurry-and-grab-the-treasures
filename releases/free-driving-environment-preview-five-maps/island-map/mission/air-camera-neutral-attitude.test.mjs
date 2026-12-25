import {test} from 'node:test';
import A from 'node:assert/strict';
import {Vector3 as V,PerspectiveCamera} from 'three';
import {readFileSync} from 'node:fs';
import {airViewAim,AIR_LENS} from './air-view.mjs';
import {observeFlightChase} from './game-flight-pointer.mjs';
const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const line=main.split('\n').find(s=>s.includes('const flightMouse=')&&s.includes('airObservation='));
A(line);
const resolve=Function('airborne','flightPointer',line+'return airObservation;');
const neutral={yaw:0,pitch:0},observed={yaw:.63,pitch:-.28,observing:true};
function capture(v){return {held:()=>true,view:()=>v};}
const start=new V(14,30,25);
test('Neutral original aircraft camera is independent of browser capture; an actual look offset is accepted only for the active flight presenter',()=>{
 A.deepEqual(resolve(true,null),neutral);
 A.deepEqual(resolve(true,{held:()=>false,view:()=>{throw Error('unowned view read')}}),neutral);
 A.deepEqual(resolve(true,capture(neutral)),neutral);
 A.equal(resolve(true,capture(observed)),observed);
 A.equal(resolve(false,{held:()=>{throw Error('non-air lock read')},view:()=>{throw Error('non-air view read')}}),null);
 for(const pitch of [-.24,0,.24]){
  const actor={heading:.47,pitch,roll:.82},a=new V,b=new V,u=new V,v=new V;
  airViewAim(a,u,start,actor,false,resolve(true,null));airViewAim(b,v,start,actor,false,resolve(true,capture(neutral)));
  A.deepEqual(a.toArray(),b.toArray());A.deepEqual(u.toArray(),v.toArray());
  const dir=a.clone().sub(start).normalize();
  A(Math.abs(Math.asin(dir.y)-Math.atan(AIR_LENS.pitch)-pitch)<1e-9);
  const old=JSON.stringify(actor);airViewAim(b,v,start,actor,false,resolve(true,capture(observed)));
  A.notDeepEqual(b.toArray(),a.toArray());A.equal(JSON.stringify(actor),old);
 }
});
test('Original production chase target includes the same real pitch without capture, and observing does not write aircraft state',()=>{
 const text=main.slice(main.indexOf(' const targetHeading=h+(truck&&shot==='),
 main.indexOf(" if(mode==='ready'){eye.x+=5;"));
 A(text.includes('observeFlightChase'));A(text.includes('target.y+=17*Math.tan(p.pitch||0)'));
 const pose=(actor,input)=>Function('V','p','airObservation','surface','observeFlightChase',
 "const h=p.heading,flying=true,d=12.3,y=5.2,truck=false,shot='chase',mission={stage:'air'},hasWorldPickup=()=>false;"+text+"return {eye,target};"
 )(V,actor,input,()=>-3,observeFlightChase);
 for(const pitch of [-.24,0,.24]){
  const a={p:start.clone(),heading:.47,pitch,roll:.82},before={p:a.p.toArray(),pitch,heading:a.heading};
  const x=pose(a,resolve(true,null)),q=pose(a,resolve(true,capture(neutral)));
  A.deepEqual(x.eye.toArray(),q.eye.toArray());A.deepEqual(x.target.toArray(),q.target.toArray());
  A(Math.abs(x.target.y-(a.p.y-2.25+17*Math.tan(pitch)))<1e-9);
  const look=pose(a,resolve(true,capture(observed)));A.notDeepEqual(look.eye.toArray(),x.eye.toArray());
  const cam1=new PerspectiveCamera(),cam2=new PerspectiveCamera();
  cam1.position.copy(x.eye);cam1.lookAt(x.target);cam2.position.copy(q.eye);cam2.lookAt(q.target);
  A.deepEqual(cam1.quaternion.toArray(),cam2.quaternion.toArray());A.deepEqual({p:a.p.toArray(),pitch:a.pitch,heading:a.heading},before);
 }
});
