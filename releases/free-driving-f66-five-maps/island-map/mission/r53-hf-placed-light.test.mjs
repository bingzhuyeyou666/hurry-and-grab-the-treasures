import test from 'node:test';
import A from 'node:assert/strict';
import {bakeCourtLight53,rayBox53,applyCourtFacade53} from './urban/hf-placed-light-r53.mjs';
test('R53 rays use a closed, finite oriented slab, including parallel/touch cases',()=>{
 A.equal(rayBox53(-3,0,1,0,1,1),2);
 A.equal(rayBox53(-3,1,1,0,1,1),2);
 A.equal(rayBox53(-3,1.01,1,0,1,1),Infinity);
 A.equal(rayBox53(.2,.2,-1,0,1,1),0);
 A.equal(rayBox53(-3,0,-1,0,1,1),Infinity);
 A.equal(rayBox53(-3,0,1,0,1,1,1.99),Infinity);
});
test('R53 field is exact and deterministic; sunlight appears on the correct world side',()=>{
 const s={x:-18.25,z:-18.25,w:73,h:73,cell:.5,y:[2.72,4.30,7.05]};
 const lot={x:0,z:0,width:3.6,depth:3.2,angle:.56,bottom:2.55,top:2.57,newTop:6.6};
 const {data,stats}=bakeCourtLight53([lot],s);
 A.deepEqual(bakeCourtLight53([lot],s).data,data);
 A.ok(stats.affected>0&&stats.open>0&&stats.directSamples>0&&stats.skyPeak>.2);
 const sample=(i,j,z=0)=>data.slice(4*((i+36)+(j+36+z*s.h)*s.w),4*((i+36)+(j+36+z*s.h)*s.w)+4);
 const behind=sample(-6,5),before=sample(6,-5),roof=sample(-6,5,2);
 A.ok(behind[2]>60,'projected roof horizon in direction of real sun');
 A.equal(before[2],0,'front of the house cannot see its own shadow');
 A.deepEqual([...roof],[0,0,0,0],'above roof no occlusion');
 A.ok(sample(-3,3)[1]>40,'near footing contact');
 A.deepEqual([...sample(35,35)],[0,0,0,0],'far unrelated negative control');
});
test('R53 changes only pre-output Lambert lighting while preserving incoming atmosphere and uniforms',()=>{
 const old='uniform float district_mist; void main(){#include <aomap_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb=streetFog; }';
 const material={onBeforeCompile:s=>{s.fragmentShader=old},customProgramCacheKey:()=> 'hf-R32'};
 const uniforms={courtLightField53:{value:3},courtLightReady53:{value:1}};
 applyCourtFacade53(material,uniforms);
 const shader={uniforms:{}};material.onBeforeCompile(shader);
 A.equal(shader.uniforms.courtLightField53,uniforms.courtLightField53);
 A.equal(material.customProgramCacheKey(),'hf-R32+placed-sky-r53');
 for(const s of ['reflectedLight.directDiffuse', 'reflectedLight.indirectDiffuse','gl_FragColor.rgb=streetFog;'])A.ok(shader.fragmentShader.includes(s));
 A.ok(shader.fragmentShader.indexOf('reflectedLight.directDiffuse')<shader.fragmentShader.indexOf('#include <colorspace_fragment>'));
});
