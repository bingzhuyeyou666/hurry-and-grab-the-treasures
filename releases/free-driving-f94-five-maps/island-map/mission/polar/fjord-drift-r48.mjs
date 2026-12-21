import * as T from 'three'
import snowUrl from './assets/snow-drift-r48.png'
import shader from './fjord-drift-r48.glsl'

export {shoreExposure} from './fjord-exposure-r48.mjs'
export async function fjordDriftTexture(){
 const tex=await new T.TextureLoader().loadAsync(snowUrl);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.NoColorSpace;tex.anisotropy=4;
 return tex;
}
export function fjordDriftMaterial(material,snow){
 material.customProgramCacheKey=()=> 'polar-local-snow-and-exposed-shelf-r48';
 material.onBeforeCompile=pg=>{
  pg.uniforms.r48Snow={value:snow};
  pg.vertexShader=pg.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 driftR48;varying vec4 vDriftR48;varying vec3 vBankR48;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvDriftR48=driftR48;vBankR48=position;');
  pg.fragmentShader=pg.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vDriftR48;varying vec3 vBankR48;uniform sampler2D r48Snow;vec4 frozenR48=vec4(0.);float exposureR48=0.;float strengthR48=0.;')
   .replace('#include <map_fragment>',shader)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.89,.64,exposureR48*vDriftR48.b),strengthR48*.64);')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(strengthR48>.003){
    vec2 groove=frozenR48.ba*2.-1.;
    vec3 xAxis=normalize((viewMatrix*vec4(.81,0.,-.59,0.)).xyz);
    vec3 tx=normalize(xAxis-normal*dot(xAxis,normal)+vec3(.000023,.000011,.000019));
    vec3 ty=normalize(cross(normal,tx));
    float closeR48=1.-smoothstep(32.,93.,length(vViewPosition));
    vec3 shelfNormal=normalize(normal+(tx*groove.x+ty*groove.y)*.69*closeR48*(1.-.39*exposureR48));
    normal=normalize(mix(normal,shelfNormal,strengthR48));
   }`);
 };
 // The application's departure lifecycle already disposes material userData textures.
 material.fjordDriftR48=snow;
 return material;
}
