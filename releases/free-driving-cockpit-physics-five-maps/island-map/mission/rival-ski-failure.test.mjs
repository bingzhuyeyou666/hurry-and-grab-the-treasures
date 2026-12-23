import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
import {failureFrame,mountSkiFailure,skiSternOffset,sternVapor} from './rival-ski-failure.mjs';

test('A05 art is gated exactly to existing zero HP and low motion settles without vapor',()=>{
 assert.deepEqual(failureFrame({hp:1,age:0.5}),{age:0,damage:0,lamp:1,vapor:false});
 assert.deepEqual(failureFrame({hp:0,age:NaN}),{age:0,damage:0,lamp:1,vapor:false});
 assert.deepEqual(failureFrame({hp:0,age:0}),{age:0,damage:0,lamp:1,vapor:false});
 assert.deepEqual(failureFrame({hp:0,age:0.2,reduced:true}),{age:.2,damage:1,lamp:0,vapor:false});
 assert.deepEqual(failureFrame({hp:0,age:0.2,terminal:true}),{age:.2,damage:1,lamp:0,vapor:false});
 assert.deepEqual(failureFrame({hp:0,age:1.15}),{age:1.15,damage:1,lamp:0,vapor:false});
 assert.ok(failureFrame({hp:0,age:.18}).vapor&&failureFrame({hp:0,age:.18}).damage>.1);
 for(let i=0;i<7;i++){
  assert.equal(sternVapor(i,0).alpha,0);assert.equal(sternVapor(i,1.14).alpha,0);
  assert.ok(sternVapor(i,.32).offset[2]>=0);assert.ok(sternVapor(i,.63).radius<=.231);
 }
 assert.deepEqual(skiSternOffset(-.45,.42,1.59).map(Math.abs),[0,0,0]);
 assert.deepEqual(skiSternOffset(.6,-.13,1.59).map(Math.abs),[0,0,0]);
});
test('A05 on real authored mesh: only one stern lamp material; geometry inward, stations and live player stay unchanged',async()=>{
 const file=readFileSync(new URL('./fleet/water-ski.glb',import.meta.url));
 const {scene:ski}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 const fleetMap=new T.Scene(),player=ski.clone(true);
 fleetMap.add(ski,player);
 ski.scale.setScalar(.64);ski.position.set(800,.036,451);ski.rotation.y=1.26;
 const lit=()=>ski.getObjectByName('Angular_cyan_front_belt_-1_15');
 const lamps=lit().material.emissive.clone(),stock=lit().geometry;
 const oldFront=ski.getObjectByName('Angular_cyan_front_belt_-1').material;
 const ch=ski.getObjectByName('cargo_anchor'),seat=ski.getObjectByName('seat_driver');
 const anchor=[ch,seat].map(o=>o.getWorldPosition(new T.Vector3()).toArray());
 const original=new Map();
 ski.traverse(o=>{if(o.isMesh)original.set(o,o.geometry)});
 const control=mountSkiFailure(ski,fleetMap);
 assert.equal(control.debug(),null);
 const early=failureFrame({hp:0,age:.21});control.paint('attemptA',early,720);
 const state=control.debug();assert.equal(state.actualLamp,1);
 assert.ok(state.changedVertices>100);assert.ok(state.vapor);
 assert.ok(Math.hypot(...lit().material.emissive.toArray())<.001);
 assert.ok(player.getObjectByName(lit().name).material.emissive.equals(lamps));
 assert.equal(ski.getObjectByName('Angular_cyan_front_belt_-1').material,oldFront);
 control.paint('attemptA',failureFrame({hp:0,age:.78}),720);
 assert.deepEqual(control.debug().origin,state.origin);
 const na=lit().geometry.attributes.position,oa=stock.attributes.position;
 assert.equal(na.count,oa.count);
 let behind=0;
 for(const [o,originalGeo] of original){
  assert.equal(o.geometry.index?.count,originalGeo.index?.count);
  const a=o.geometry.attributes.position,b=originalGeo.attributes.position;
  for(let i=0;i<a.count;i++){
   if(a.getY(i)===b.getY(i))continue;
   behind++;
   assert.ok(b.getX(i)>.03&&b.getY(i)>.11&&b.getZ(i)>1.235&&a.getY(i)<b.getY(i)&&a.getZ(i)<b.getZ(i));
   assert.ok(a.getX(i)>=0&&a.getX(i)<=b.getX(i));
  }
 }
 assert.ok(behind>100);
 assert.deepEqual([ch,seat].map(o=>o.getWorldPosition(new T.Vector3()).toArray()),anchor);
 control.reset();
 assert.equal(lit().geometry,stock);assert.ok(lit().material.emissive.equals(lamps));assert.equal(control.debug(),null);
});
