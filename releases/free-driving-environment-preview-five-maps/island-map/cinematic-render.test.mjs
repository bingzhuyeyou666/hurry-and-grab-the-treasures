import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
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
