// Reuse the existing glTF underside and the geometry's actual animated water plane.
// No simulation, collision, livery or ownership changes.
export const STERN_BACK=1.015,HULL_HALF_WIDTH=.327;
const shellNames=new Set(['graphite','slate','ash','basalt','ivory','chalk','warm','shadow']);
const common=`
uniform float gulfHull,gulfTime;
uniform vec2 skiCell;
varying vec3 skiWorld;
`;
const hull=`
float hullWaveAt(vec2 q) {
 float taper=1.-smoothstep(33.,56.,distance(q,cameraPosition.xz));
 return taper*gulfWave(q,gulfTime,gulfDepth(q)).x;
}
// Same SW–NE diagonal and central .65u cells as the visual water geometry.
float skiSurface(vec2 q) {
 vec2 grid=(q-skiCell)/.65, base=skiCell+.65*floor(grid),f=fract(grid);
 vec2 east=vec2(.65,0.),north=vec2(0.,.65);
 float wa=hullWaveAt(base+east),wb=hullWaveAt(base+north);
 if(f.x+f.y<1.)return (1.-f.x-f.y)*hullWaveAt(base)+wa*f.x+wb*f.y;
 return (f.x+f.y-1.)*hullWaveAt(base+east+north)+wa*(1.-f.y)+wb*(1.-f.x);
}
`;
export function bindHullSurface(roots, U, bed, wave) {
 // Same live PBR objects keep the exact skin. Never clone the model or material.
 const touched=new Set();
 for(const root of roots)root?.traverse(node=>{
  if(!node.isMesh)return;
  for(const m of Array.isArray(node.material)?node.material:[node.material]){
   if(!m.isMeshStandardMaterial||!shellNames.has(m.name)||touched.has(m))continue;
   touched.add(m);
   const prev=m.onBeforeCompile, cache=m.customProgramCacheKey();
   m.onBeforeCompile=function(shader,renderer){
    prev.call(this,shader,renderer);
    for(const k of ['gulfHull','gulfTime','skiCell','gulfDepthMap','gulfBounds','gulfShape'])shader.uniforms[k]=U[k];
    shader.vertexShader='varying vec3 skiWorld;\n'+shader.vertexShader.replace(
     '#include <project_vertex>',
     'skiWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader=common+bed+wave+hull+shader.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
      float waterContact=0.;
      if(gulfHull>.5&&skiWorld.y<.30&&distance(skiWorld.xz,cameraPosition.xz)<20.){
       float freeboard=skiWorld.y-skiSurface(skiWorld.xz);
       waterContact=1.-smoothstep(.03,.19,freeboard);
       float meniscus=(1.-smoothstep(.018,.055,abs(freeboard-.024)));
       vec3 wetTint=diffuseColor.rgb*vec3(.63,.78,.84);
       diffuseColor.rgb=mix(diffuseColor.rgb,wetTint,waterContact*.72);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.43,.45),meniscus*.20);
      }`)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,roughnessFactor*.57,waterContact*.84);`);
   };
   m.customProgramCacheKey=()=>cache+'|archipelago-hull-surface-r30';
   m.needsUpdate=true;
  }
 });
 return touched.size;
}
