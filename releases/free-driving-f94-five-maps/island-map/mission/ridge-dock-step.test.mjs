import test from 'node:test';
import assert from 'node:assert/strict';
import {ridgeDockEnvelope,ridgeGapMotion,outsoleVertices} from './ridge/dock-step.mjs';
const active=e=>Object.values(e).some(v=>Math.abs(v)>1e-8)
test('Ridge original docking state is unchanged at full seat handover and outside the gap',()=>{
 for(const k of [0,.86,1.01,2.42,2.977,3.788,4.2,4.35,4.54]){
  assert.equal(active(ridgeDockEnvelope(k)),false,k);
  assert.equal(active(ridgeDockEnvelope(k,true)),false,k);
 }
});
test('Ridge plants, jumps and lands in that order; reduced motion preserves true supports',()=>{
 const take=ridgeDockEnvelope(3.038),air=ridgeDockEnvelope(3.216),feet=ridgeDockEnvelope(3.56);
 assert.ok(take.takeoff>.95&&take.air===0);
 assert.ok(air.air>.95&&air.takeoff===0&&air.touchdown===0);
 assert.ok(feet.touchdown>.95&&feet.air===0);
 for(let t=2.94;t<=3.831;t+=1/120){
  const a=ridgeDockEnvelope(t),b=ridgeDockEnvelope(t+1/120),low=ridgeDockEnvelope(t,true);
  for(const k of ['takeoff','air','touchdown'])assert.equal(a[k],low[k]);
  assert.ok(a.lean>=low.lean&&low.lean>=0&&a.reaching>=low.reaching);
  assert.ok(Math.abs(a.pelvis-b.pelvis)<.035);
  assert.ok(Math.abs(a.pelvis-low.pelvis)<=.018);
  assert.ok(a.flight>=low.flight&&low.flight>=0);
 }
});

test('Ridge airborne center moves forward continuously through the clip boundary and hands are not forced to a fictitious support',()=>{
 assert.equal(ridgeGapMotion(3.08).p,0);assert.equal(ridgeGapMotion(3.55).p,0);
 const pre=ridgeGapMotion(3.22),mid=ridgeGapMotion(3.23),post=ridgeGapMotion(3.24);
 assert.equal(pre.p,1);assert.equal(mid.p,1);assert.equal(post.p,1);
 assert.ok(pre.z>mid.z&&mid.z>post.z);
 assert.ok(Math.abs((pre.z-mid.z)-(mid.z-post.z))<1e-9);
 assert.ok(mid.y<pre.y&&mid.y>post.y);
 assert.ok(ridgeDockEnvelope(3.071).brace>.92);
 assert.ok(ridgeDockEnvelope(3.225).reaching>.92);
 assert.ok(ridgeDockEnvelope(3.57).touchdown>.95&&ridgeDockEnvelope(3.57).reaching===0);
 // Real-rig browser/CPU audit samples the full meshes; the helper must skip
 // absent or foreign skin bones rather than pin an arbitrary garment.
 assert.deepEqual(outsoleVertices({skeleton:{bones:[]},geometry:{attributes:{}}},{}),[]);
});
