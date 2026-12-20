import test from 'node:test';
import A from 'node:assert/strict';
import {ShaderLib,MeshLambertMaterial} from 'three';
import {applyHFAtmosphere} from './urban/hf-atmosphere.mjs';

test('existing three HF shops combine the same haze only after output color conversion, only in mist',()=>{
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
 A.ok(s.indexOf('if(district_mist<=0.)')<s.indexOf('#include <opaque_fragment>'));
 A.ok(s.indexOf('outgoingLight=mix(outgoingLight,district_originalHaze,dryFade);')>0);
 A.ok(s.indexOf('#include <colorspace_fragment>')<s.indexOf('if(district_mist>0.)'));
 A.ok(s.indexOf('if(district_mist>0.)')<s.indexOf('float streetD='));
 A.ok(r.includes(s.slice(s.indexOf('float streetD='),s.indexOf('gl_FragColor.rgb=mix(near,far,smoothstep(30.,116.,streetD));')+62).split('   }')[0].trim()));
 A.ok(!r.includes('dryFade'));
 A.ok(!s.includes('.0035+.023')&&!s.includes('streetMist'));
 A.equal((s.match(/texture2D\(/g)||[]).length,(ShaderLib.lambert.fragmentShader.match(/texture2D\(/g)||[]).length);
});

test('legacy materials untouched when the weather sources are not present',()=>{
 const material=new MeshLambertMaterial(),before=material.onBeforeCompile,cache=material.customProgramCacheKey;
 applyHFAtmosphere(material,{originalHaze:{value:1}});
 A.equal(material.onBeforeCompile,before);A.equal(material.customProgramCacheKey,cache);
});
