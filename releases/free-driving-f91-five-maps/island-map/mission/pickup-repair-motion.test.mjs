import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {repairPose,pickupRepairState,REPAIR_WINDOW} from './pickup-repair-motion.mjs';
import {makePickupRepairMount} from './pickup-repair-view.mjs';
const state=()=>pickupRepairState();
test('a real repair activates once, time is from simulation and finite, and refuses stage/unknown/empty/full cases',()=>{
 const f=state(),get=(at,others={})=>f.read({runId:'a',at,enabled:true,has:false,reduced:false,...others});
 assert.equal(get(7),null);
 assert.equal(f.use('a',7,0),false);assert.equal(f.use('a',7,40),false);
 assert.equal(get(9,{has:true}).beat,'ready');
 assert.equal(f.use('a',10,31),true);assert.equal(f.use('a',10,31),false);
 assert.equal(get(10).beat,'in-use');assert.deepEqual(get(16),get(16));
 assert.ok(get(31).tilt>.9); assert.equal(get(31,{reduced:true}).tilt,0);assert.equal(get(31,{reduced:true}).light,1);
 assert.equal(get(31,{enabled:false}),null);assert.equal(get(31,{runId:'b'}),null);
 assert.deepEqual(get(10+REPAIR_WINDOW),{beat:'spent',tilt:0,light:0});
 for(let i=0;i<=REPAIR_WINDOW;i++){const x=repairPose(i,0);assert.ok(x.tilt>=0&&x.tilt<=1.15&&x.light>=0&&x.light<=1);}
 f.reset();assert.equal(get(100),null);
});
const load=async n=>{const b=readFileSync(new URL(n,import.meta.url));return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
test('original case mounts on actual pickup bed; the latch sweep stays inside old truck shell bounds',async()=>{
 const [truck,kit]=await Promise.all([load('./fleet/pickup-v04.glb'),load('./item-assets/repair-kit.glb')]);
 truck.scale.setScalar(.394);truck.rotation.set(.02,1.23,-.04);truck.position.set(17,3,-21);
 truck.updateMatrixWorld(true);
 const orig=truck.getObjectsByProperty('isMesh',true);
 const shell=new T.Box3();const w=new T.Vector3();
 function bounds(meshes){
  const x=new T.Box3();
  for(const o of meshes){const as=o.geometry.attributes.position;
   for(let i=0;i<as.count;i++){w.fromBufferAttribute(as,i).applyMatrix4(o.matrixWorld);truck.worldToLocal(w);x.expandByPoint(w);}
  }
  return x;
 }
 shell.copy(bounds(orig));const f=makePickupRepairMount(truck,kit);
 assert.equal(f.debug().mounted,true);assert.ok(f.debug().apronGap[1]<.024);
 f.use('actual',10,31);
 const cradle=truck.getObjectByName('Player pickup: physical repair-case cradle');
 assert.ok(cradle);
 for(let i=0;i<=85;i+=3){
  f.paint({runId:'actual',tick:10+i,enabled:true,has:false,reduced:false});
  truck.updateMatrixWorld(true);
  const art=bounds(cradle.getObjectsByProperty('isMesh',true));
  assert.ok(shell.containsBox(art));assert.ok(art.min.z>1.4&&art.max.z<2.44);assert.ok(art.min.y>.88&&art.max.y<1.8);
 }
 f.reset();assert.equal(cradle.visible,false);
});
