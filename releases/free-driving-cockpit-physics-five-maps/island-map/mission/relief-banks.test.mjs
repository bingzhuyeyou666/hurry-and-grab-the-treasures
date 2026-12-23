import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {BANKS,banks} from './relief/banks.mjs';
test('both map bank presets are bounded, depth-occluded and bridge-neutral',()=>{
 for(const [id,configs] of Object.entries(BANKS)){
  const scene=new Scene(),camera=new PerspectiveCamera(),g=banks(scene,id);
  assert.equal(scene.children[0],g.root);
  assert.equal(g.root.visible,false);
  assert.equal(g.root.children.length,configs.length*6);
  for(const o of g.root.children){
   assert.equal(o.material.depthTest,true);
   assert.equal(o.material.depthWrite,false);
   assert.equal(o.material.toneMapped,false);
   assert.equal(o.material.transparent,true);
  }
  camera.position.fromArray(configs[0].c);
  assert.equal(g.update(camera,{enabled:true,quality:'standard',clock:12}).strata,configs.length*6);
  assert.equal(g.root.children[0].material.uniforms.time.value,12);
  assert.equal(g.update(camera,{enabled:true,quality:'low',reduce:true,clock:125}).strata,configs.length*3);
  assert.equal(g.root.children[0].material.uniforms.time.value,0);
  for(const cfg of configs)assert.ok(cfg.a*1.08<=.20);
  camera.position.set(1999,1999,1999);
  assert.equal(g.update(camera,{enabled:true,quality:'low'}).strata,0);
  assert.equal(g.root.visible,false);
 }
});
test('one inactive scenario does not remove geometry from another',()=>{
 const scene=new Scene(),a=banks(scene,'islands'),b=banks(scene,'polar');
 assert.notEqual(a.root.children[0].geometry,b.root.children[0].geometry);
 assert.notEqual(a.root.children[0].material,b.root.children[0].material);
 for(const o of a.root.children)o.material.dispose();
 a.root.children[0].geometry.dispose();
 a.root.removeFromParent();
 assert.ok(scene.children.includes(b.root));
 assert.equal(b.root.children[0].material.depthWrite,false);
});
