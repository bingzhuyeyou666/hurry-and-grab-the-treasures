import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {buildRidgeFootwellSeat,ridgeSeatFit} from './ridge/seat-feet.mjs';
const loader=new GLTFLoader();
const fetch=async name=>{const b=readFileSync(new URL('./fleet/'+name+'.glb',import.meta.url));return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const W=v=>new T.Vector3(...v),ang=new T.Vector3();
function mesh(o,skin){let g;o.traverse(m=>{if(skin?m.isSkinnedMesh:m.isMesh&&!m.isSkinnedMesh)g=m;});return g;}
function prepare(gltf){
 const rig=gltf.scene,mix=new T.AnimationMixer(rig);
 const actions=gltf.animations.map(c=>{const a=mix.clipAction(c);a.play();a.paused=true;return {a,name:c.name,t:c.duration};});
 rig.clip=(name,u)=>{for(const q of actions){q.a.enabled=name===q.name;q.a.time=Math.min(q.t-1e-6,u*q.t);q.a.setEffectiveWeight(q.a.enabled?1:0);}mix.update(0);};
 return rig;
}
const legs=[['ThighL','ShinL','FootL'],['ThighR','ShinR','FootR']];
const lengths=r=>legs.flatMap(a=>{
 const p=a.map(n=>r.getObjectByName(n).getWorldPosition(W([0,0,0])));return [p[0].distanceTo(p[1]),p[1].distanceTo(p[2])];
});
const body=r=>['Hips','HandL','HandR'].map(n=>r.getObjectByName(n).getWorldPosition(W([0,0,0])).toArray());
test('Ridge footwell: existing static rival untouched, animated pose meets its own baked player',async()=>{
 const [g,b]=await Promise.all([fetch('hero-transitions'),fetch('hero-ski')]),rig=prepare(g),base=mesh(b.scene,false),original=base.geometry,guard=clone(b.scene);
 let guardBefore=mesh(guard,false).geometry;
 const f=buildRidgeFootwellSeat(rig,b.scene);
 assert.equal(typeof f,'function');assert.equal(typeof f.restore,'function');
 assert.strictEqual(guardBefore,original);assert.strictEqual(mesh(guard,false).geometry,original);
 assert.notStrictEqual(base.geometry,original);
 const bodyGeom=base.geometry,attributes=bodyGeom.attributes;
 assert.equal(attributes.position.count,original.attributes.position.count);
 assert.deepEqual(attributes.color.array,original.attributes.color.array);
 assert.ok(attributes.normal.array.every(Number.isFinite));
 rig.clip('RideSki',0);const d0=lengths(rig),before=body(rig);
 assert.equal(f(ridgeSeatFit.leftAt),false);assert.equal(f(1),true);rig.updateMatrixWorld(true);
 const d1=lengths(rig);assert.ok(d1.every((v,i)=>Math.abs(v-d0[i])<3e-7));
 assert.deepEqual(body(rig),before);
 const skin=mesh(rig,true);skin.skeleton.update();let max=0,changed=0;
 for(let i=0;i<attributes.position.count;i++){
  const a=skin.getVertexPosition(i,W([0,0,0])),t=ang.fromBufferAttribute(attributes.position,i);
  max=Math.max(max,a.distanceTo(t));
  if(t.distanceTo(W([0,0,0]).fromBufferAttribute(original.attributes.position,i))>1e-6)changed++;
 }
 assert.ok(changed>1000&&changed<8000,changed);assert.ok(max<.00035,max);
 f.restore();rig.updateMatrixWorld(true);
 assert.deepEqual(body(rig),before);
});
test('Unknown mesh or bind-pose mismatch stays original; no alternate rider geometry appears',async()=>{
 const [g,b]=await Promise.all([fetch('hero-transitions'),fetch('hero-ski')]),rig=prepare(g),base=mesh(b.scene,false),original=base.geometry;
 b.scene.position.x=.6;const f=buildRidgeFootwellSeat(rig,b.scene);
 assert.equal(f,null);assert.strictEqual(base.geometry,original);
});
