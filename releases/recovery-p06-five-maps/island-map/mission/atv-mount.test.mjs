import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DT,SWITCH_A} from './tidal/routes.mjs';
import {atvApronLift} from './tidal/atv-boarding.mjs';
const asset=f=>new URL(f,import.meta.url);
const glb=async f=>new GLTFLoader().parseAsync(Uint8Array.from(await readFile(asset(f))).buffer,'');
const json=async f=>JSON.parse(await readFile(asset(f),'utf8'));
test('Actual shipping ATV-only tracks bind the original 19-bone GLB; transfer clock and static ride endpoints remain identical',async()=>{
 const [rig,stand,ride,track,contract]=await Promise.all([
  glb('fleet/hero-transitions.glb'),glb('fleet/hero.glb'),glb('tidal/assets/hero-atv.glb'),json('tidal/assets/ATVMount.clip.json'),json('tidal/assets/ATVMount-contract.json')]);
 const clip=T.AnimationClip.parse(track);
 const avatar=rig.scene.getObjectByName('Hero_D'),start=stand.scene.getObjectByName('Hero_D').geometry.attributes.position,
  last=ride.scene.getObjectByName('Hero_D').geometry.attributes.position;
 assert.equal(avatar.skeleton.bones.length,19);assert.equal(clip.name,contract.clip);
 assert(Math.abs(clip.duration-contract.duration_s)<1e-6);
 assert.equal(contract.ends_apron_s,SWITCH_A);
 assert(Math.abs(contract.ends_apron_s-contract.starts_apron_s-1.02)<1e-9);
 assert(rig.animations.find(a=>a.name==='PickupMount'));assert(!rig.animations.find(a=>a.name===clip.name));
 for(const t of clip.tracks){
  assert(rig.scene.getObjectByName(t.name.split('.')[0]));assert(t.validate());
 }
 const mixer=new T.AnimationMixer(rig.scene);const action=mixer.clipAction(clip);
 action.loop=T.LoopOnce;action.clampWhenFinished=true;action.play();
 const now=new T.Vector3(),other=new T.Vector3(),offset=new T.Vector3(...contract.standing_root_local_m);
 const previous=new Float32Array(start.count*3);
 let maxStart=0,maxEnd=0,maxStep=0,minRaw=0,minFixed=0,maxLift=0;
 // Sample a denser grid than the existing 120 Hz stage, including both exact endpoints.
 for(let frame=0;frame<=248;frame++){
  const u=frame/248,lift=atvApronLift(u);maxLift=Math.max(maxLift,lift);
  mixer.setTime(u*clip.duration);rig.scene.updateMatrixWorld(true);avatar.skeleton.update();
  for(let i=0;i<start.count;i++){
   avatar.getVertexPosition(i,now);assert(Number.isFinite(now.lengthSq()));
   if(!frame)maxStart=Math.max(maxStart,now.distanceTo(other.fromBufferAttribute(start,i).add(offset)));
   else maxStep=Math.max(maxStep,now.distanceTo(other.fromArray(previous,i*3)));
   if(frame===248)maxEnd=Math.max(maxEnd,now.distanceTo(other.fromBufferAttribute(last,i)));
   const y=(now.y-offset.y)*contract.visual_scale;
   minRaw=Math.min(minRaw,y);minFixed=Math.min(minFixed,y+lift);
   now.toArray(previous,i*3)
  }
 }
 assert(maxStart<.000002&&maxEnd<.000002,[maxStart,maxEnd]);assert(maxStep<.034,maxStep);
 assert.deepEqual([0,.22,.579,1].map(atvApronLift),[0,0,0,0]);assert(maxLift<=.0064);
 assert(minRaw<-.005&&minFixed>-.00013,[minRaw,minFixed]);assert(Math.abs(SWITCH_A/DT-750)<1e-7);
 console.log('ATV actual skinned rig endpoint/movement in model metres, then ground raw/fixed and max correction in world: ',maxStart,maxEnd,maxStep,minRaw,minFixed,maxLift)
});
