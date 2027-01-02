import test from 'node:test';
import A from 'node:assert/strict';
import {ShaderLib,MeshLambertMaterial} from 'three';
import {applyHFAtmosphere} from './urban/hf-atmosphere.mjs';
import {fogOpticalDepth} from '../render/cinematic.mjs';

// R32's original contract required mixing the old display-domain haze
// after colorspace_fragment, and a separate dry-only近景 path. That order
// is superseded by the explicitly requested unified linear volumetric
// atmosphere → ACES → sRGB upgrade. The previous assertion is preserved
// in its original release commit; verify the complete new ordering here.
test('HF shore district and all three existing near shops use one shared depth/height fog before ACES and sRGB',()=>{
 const keys=['originalHaze','haze','zen','light','sunc','mist','rain','snow','evening'];
 const source=Object.fromEntries(keys.map((k,i)=>[k,{value:i}]));
 const make=retainDryThree=>{
  const material=new MeshLambertMaterial();
  const shader={vertexShader:ShaderLib.lambert.vertexShader,fragmentShader:ShaderLib.lambert.fragmentShader,uniforms:{}};
  applyHFAtmosphere(material,source,{retainDryThree});material.onBeforeCompile(shader);
  for(const k of keys)A.equal(shader.uniforms['district_'+k],source[k]);
  return {material,...shader};
 };
 const roads=make(false),three=make(true),r=roads.fragmentShader,s=three.fragmentShader;
 A.notEqual(three.material.customProgramCacheKey(),roads.material.customProgramCacheKey());
 A.equal(three.material.fog,false);A.equal(roads.material.fog,false);
 A.equal(r,s,'both real Lambert districts now use the identical linear atmosphere');
 for(const f of [r,s]){
  const mix='gl_FragColor.rgb=mix(gl_FragColor.rgb,districtAir,min(.94,districtFog));';
  const i=f.indexOf(mix),tone=f.indexOf('#include <tonemapping_fragment>'),output=f.indexOf('#include <colorspace_fragment>');
  A.ok(i>f.indexOf('#include <opaque_fragment>')&&i<tone&&tone<output);
  A.equal(f.split(mix).length,2);
  A.equal(f.match(/#include <tonemapping_fragment>/g).length,1);
  A.equal(f.match(/#include <colorspace_fragment>/g).length,1);
  A.match(f,/districtLinear\(mix\(district_haze,district_zen,districtUpper\)\+district_sunc\*districtGlow\)/);
  A.match(f,/pow\(\(c\+\.055\)\/1\.055,vec3\(2\.4\)\),step\(vec3\(\.04045\),c\)/);
  A.match(f,/cineFogAmount\(cameraPosition,streetW,districtRho,68\.\)/);
  A.match(f,/districtRho=\.00135[^;]*district_mist\*\.00304[^;]*district_rain[^;]*district_snow/);
  A.ok(!f.includes('dryFade'),'no duplicate old fog pass or post-output haze mix');
  A.equal((f.match(/texture2D\(/g)||[]).length,(ShaderLib.lambert.fragmentShader.match(/texture2D\(/g)||[]).length);
 }
 const clear=fogOpticalDepth([0,3,0],[180,3,0],.00135,68);
 const mist=fogOpticalDepth([0,3,0],[180,3,0],.00135+.00304,68);
 const above=fogOpticalDepth([0,120,0],[180,120,0],.00135+.00304,68);
 // The model deliberately retains 22% widespread haze at altitude.
 A.ok(clear>0&&mist>clear*3&&above<mist*.4);
 A.ok(Math.abs(above/mist-(.22+.78*Math.exp(-120/68))/(.22+.78*Math.exp(-3/68)))<1e-12);
});

test('legacy materials untouched when the weather sources are not present',()=>{
 const material=new MeshLambertMaterial(),before=material.onBeforeCompile,cache=material.customProgramCacheKey;
 applyHFAtmosphere(material,{originalHaze:{value:1}});
 A.equal(material.onBeforeCompile,before);A.equal(material.customProgramCacheKey,cache);
});
