import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {makeScenario} from './mission/maps/session.mjs';
import {DETAIL_PROFILES,makeDetailPixels,makeDetailTextures,makePackedTerrainTexture,terrainMaterial,cinematicOutput,fogOpticalDepth,installCinematicWorld,configureCinematicRenderer} from './render/cinematic.mjs';

test('original procedural terrain detail: deterministic, distinct, non-flat normals and physically bounded roughness/AO',()=>{
 const keys=Object.keys(DETAIL_PROFILES),fingerprints=new Set;
 for(const k of keys){
  const a=makeDetailPixels(k),b=makeDetailPixels(k);
  assert.deepEqual(a,b);assert.equal(a.normal.length,128*128*4);assert.equal(a.orm.length,a.normal.length);
  fingerprints.add(createHash('sha256').update(a.normal).update(a.orm).digest('hex'));
  const values=[new Set(),new Set(),new Set(),new Set()];
  for(let i=0;i<a.normal.length;i+=4){
   const xyz=[...a.normal.slice(i,i+3)].map(x=>2*x/255-1);
   assert.ok(Math.abs(Math.hypot(...xyz)-1)<.013&&xyz[2]>0);
   values[0].add(a.normal[i]);values[1].add(a.normal[i+1]);values[2].add(a.orm[i]);values[3].add(a.orm[i+1]);
   assert.ok(a.orm[i]>=88&&a.orm[i]<=255&&a.orm[i+1]>=153&&a.orm[i+1]<=255);
  }
  for(const x of values)assert.ok(x.size>8,'surface channels must not be placeholders');
  const t=makeDetailTextures(k),packed=makePackedTerrainTexture(k);
  for(const map of [t.normal,t.orm,packed]){
   assert.equal(map.colorSpace,T.NoColorSpace);assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
   assert.equal(map.generateMipmaps,true);map.dispose();
  }
  for(let i=0;i<a.normal.length;i+=4)assert.deepEqual([...packed.image.data.slice(i,i+4)],[a.normal[i],a.normal[i+1],a.orm[i+1],a.orm[i]]);
 }
 assert.equal(fingerprints.size,keys.length);
});
test('height-aware depth integration attenuates actual world-space segments; symmetric and stable at horizontal',()=>{
 const density=.009,H=32;
 const lower=fogOpticalDepth([0,2,0],[0,2,100],density,H),higher=fogOpticalDepth([0,120,0],[0,120,100],density,H);
 assert.ok(lower>higher*3);
 assert.ok(fogOpticalDepth([0,2,0],[0,2,200],density,H)>lower*1.999);
 const a=[3,2,-6],b=[17,125,39];
 assert.ok(Math.abs(fogOpticalDepth(a,b,density,H)-fogOpticalDepth(b,a,density,H))<1e-12);
 assert.ok(Math.abs(fogOpticalDepth([0,2,0],[0,2.000001,100],density,H)-lower)<1e-7);
 assert.equal(fogOpticalDepth(a,a,density,H),0);
});
test('legacy display and native linear shader outputs use one ACES/color-space chain',()=>{
 const a='void main(){ gl_FragColor=vec4(1.);\n #include <colorspace_fragment>\n}';
 for(const source of [cinematicOutput(a),cinematicOutput('void main(){gl_FragColor=vec4(.4);}',true)]){
  assert.equal(source.match(/#include <tonemapping_fragment>/g).length,1);
  assert.equal(source.match(/#include <colorspace_fragment>/g).length,1);
  assert.equal(cinematicOutput(source,true),source);
 }
 assert.equal(cinematicOutput('void main(){gl_FragColor=vec4(light,1.);}',false),'void main(){gl_FragColor=vec4(light,1.);}');
});
test('real Three.js material shader hooks preserve old custom layers, map data and geometry; ordinary metal has no SSS',()=>{
 const scene=new T.Scene();scene.fog=new T.FogExp2(0xb5c8d3,.005);
 const sun=new T.DirectionalLight(0xffdbc3,2);scene.add(sun);
 const ground=new T.Mesh(new T.BoxGeometry(4,1,4),terrainMaterial(new T.MeshStandardMaterial(),'snow'));
 const metal=new T.Mesh(new T.BoxGeometry(2,1,2),new T.MeshStandardMaterial({metalness:.6}));
 scene.add(ground,metal);const pos=ground.geometry.attributes.position.array.slice();
 const prev=ground.material.onBeforeCompile=(s)=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n// original-material-hook');};
 ground.material.customProgramCacheKey=()=> 'original-hook';
 const proxy={isWebGLRenderer:true,shadowMap:{}};
 assert.equal(configureCinematicRenderer(proxy),true);assert.equal(proxy.toneMapping,T.ACESFilmicToneMapping);assert.equal(proxy.shadowMap.type,T.PCFShadowMap);
 const c=installCinematicWorld(scene,{id:'polar-lantern-bay',renderer:proxy}),sh=(m)=>{
  const q={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  m.onBeforeCompile(q,proxy);return q;
 };
 const q=sh(ground.material),m=sh(metal.material);
 assert.match(q.fragmentShader,/original-material-hook/);assert.match(q.fragmentShader,/cineDetailNormal/);
 assert.match(q.fragmentShader,/cineOrm\.r/);assert.match(q.fragmentShader,/cineTrans/);
 assert.match(q.fragmentShader,/cineFogAmount\(cameraPosition,cineWorld/);
 assert.match(m.fragmentShader,/cineFresnel/);assert.doesNotMatch(m.fragmentShader,/float cineTrans/);
 assert.deepEqual(ground.geometry.attributes.position.array,pos);
 assert.ok(ground.castShadow&&ground.receiveShadow&&sun.castShadow);assert.equal(c.stats().terrain,1);assert.equal(c.stats().thin,1);
 ground.material.cineNormalTexture.dispose();ground.material.cineRoughnessAoTexture.dispose();c.dispose();
 assert.equal(ground.material.onBeforeCompile,prev);
});

test('scenario renderer releases failed setup without leaving reused material or ocean resources; retry owns fresh maps',async()=>{
 const mat=terrainMaterial(new T.MeshStandardMaterial(),'stone'),hook=mat.onBeforeCompile,key=mat.customProgramCacheKey;
 const renderer={isWebGLRenderer:true,shadowMap:{},renderLists:{dispose(){}}};
 const errors={init:new Error('controlled race initialization failure'),bind:new Error('controlled geometry binding failure'),asset:new Error('controlled asset failure')};
 let disposed=0,freed=0;
 const world=()=>{};world.disposeOcean=()=>disposed++;
 class Healthy {free(){freed++;}}
 class Fails {constructor(){throw errors.init;}}
 const base={id:'tidal-port',Race:Healthy,options:{},initPhysics:async()=>'',assemble:async scene=>{scene.add(new T.Mesh(new T.BoxGeometry(1,1,1),mat));return()=>({});},buildWorld:async()=>world,step:1/120,limit:65,controls:x=>x,project:()=>({})};
 const clean=()=>{assert.equal(mat.onBeforeCompile,hook);assert.equal(mat.customProgramCacheKey,key);assert.equal(mat.cineNormalTexture,undefined);assert.equal(mat.cineRoughnessAoTexture,undefined);};
 await assert.rejects(makeScenario(renderer,{...base,Race:Fails}),errors.init);clean();assert.equal(disposed,1);
 await assert.rejects(makeScenario(renderer,{...base,bindSceneGeometry(){throw errors.bind;}}),errors.bind);clean();assert.equal(disposed,2);assert.equal(freed,1);
 await assert.rejects(makeScenario(renderer,{...base,assemble:async()=>{throw errors.asset;}}),errors.asset);clean();assert.equal(disposed,3);
 const retry=await makeScenario(renderer,base);
 assert.notEqual(mat.onBeforeCompile,hook);assert.notEqual(mat.customProgramCacheKey,key);
 const first=mat.cineNormalTexture;assert.ok(first.isTexture);
 let deleted=0;first.addEventListener('dispose',()=>deleted++);
 retry.dispose();clean();assert.equal(deleted,1);assert.equal(disposed,4);assert.equal(freed,2);
 const later=await makeScenario(renderer,base);assert.notEqual(mat.cineNormalTexture,first);
 later.dispose();clean();assert.equal(disposed,5);assert.equal(freed,3);
});
test('cinematic partial shader-hook setup rolls back before a clean retry',()=>{
 const scene=new T.Scene(),a=terrainMaterial(new T.MeshStandardMaterial(),'snow'),b=terrainMaterial(new T.MeshStandardMaterial(),'sand');
 scene.add(new T.Mesh(new T.BoxGeometry(),a),new T.Mesh(new T.BoxGeometry(),b));
 const AH=a.onBeforeCompile,AK=a.customProgramCacheKey,BH=b.onBeforeCompile,BK=b.customProgramCacheKey,err=new Error('controlled existing shader hook failure');
 const badKey=()=>{throw err};b.customProgramCacheKey=badKey;
 const renderer={isWebGLRenderer:true,shadowMap:{}};
 assert.throws(()=>installCinematicWorld(scene,{id:'white-reef-lagoon',renderer}),err);
 assert.equal(a.onBeforeCompile,AH);assert.equal(a.customProgramCacheKey,AK);assert.equal(b.onBeforeCompile,BH);assert.equal(b.customProgramCacheKey,badKey);
 assert.equal(a.cineNormalTexture,undefined);assert.equal(b.cineRoughnessAoTexture,undefined);
 b.customProgramCacheKey=BK;const c=installCinematicWorld(scene,{id:'white-reef-lagoon',renderer});
 assert.equal(c.stats().terrain,2);assert.ok(a.cineNormalTexture.isTexture&&b.cineRoughnessAoTexture.isTexture);
 for(const m of [a,b]){m.cineNormalTexture.dispose();m.cineRoughnessAoTexture.dispose();}
 c.dispose();assert.equal(a.onBeforeCompile,AH);assert.equal(b.customProgramCacheKey,BK);
});
