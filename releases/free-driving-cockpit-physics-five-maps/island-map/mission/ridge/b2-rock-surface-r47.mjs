import * as T from 'three';
import albedo from './assets/aerial-rock-contact-r47.jpg';
import nra from './assets/aerial-rock-contact-data-r47.png';
const common=`
uniform sampler2D r47stone,r47response;
uniform float r47ready;
varying vec4 r47local;
`;
const color=`
 vec2 r47p=vec2(ridgeP.x,-.83*ridgeP.z-.54*ridgeP.y);
 vec2 r47uv=mat2(.936,-.352,.352,.936)*r47p*.078
  +vec2(.061*sin(r47p.y*.126),.081*cos(r47p.x*.123));
 float r47reach=r47local.x*(1.-smoothstep(43.,96.,length(vViewPosition)));
 float r47rock=0.;
 vec4 r47material=vec4(.5,.5,.95,1.);
 if(r47reach>.001&&r47ready>.5){
  r47material=texture2D(r47response,r47uv);
  vec3 sh=texture2D(r47stone,r47uv).rgb;
  float luma=dot(sh,vec3(.2126,.7152,.0722));
  float chip=smoothstep(.040,.267,luma);
  // Coverage is driven by the coherent mesh slope profile, not by every
  // bright texel. Limit bright aggregate while retaining actual variations.
  float present=r47local.z+(chip-.37)*.063+(1.-r47material.a)*.058;
  r47rock=r47reach*smoothstep(.23,.66,present);
  float stoneValue=mix(.077,.192,chip*.82+pow(chip,2.)*.18);
  vec3 face=vec3(1.06,1.025,.94)*stoneValue+(sh-vec3(luma))*.35;
  face*=.93+.086*smoothstep(.56,.91,r47material.a);
  vec3 sheltered=diffuseColor.rgb*vec3(.62,.75,.66);
  float litter=r47reach*smoothstep(.12,.78,r47local.w);
  vec3 originalUnderTree=mix(diffuseColor.rgb,sheltered,litter*.86);
  diffuseColor.rgb=mix(originalUnderTree,face,r47rock*.94);
 }
`;
const normal=`
 if(r47rock>.001){
  vec3 X=normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz);
  vec3 tx=normalize(X-normal*dot(X,normal)+vec3(.000014,.000021,.000011));
  vec3 ty=normalize(cross(normal,tx));
  vec2 nxy=(r47material.rg*2.-1.)*vec2(1.,-1.);
  nxy=mat2(.936,.352,-.352,.936)*nxy;
  normal=normalize(normal+(tx*nxy.x+ty*nxy.y)*r47rock*(.84-.27*ridgeFast));
 }
`;
const rough=`
 roughnessFactor=mix(roughnessFactor,clamp(.39+r47material.b*.56,.54,.95),r47rock*.87);
`;
const ambient=`
 float cover47=min(.83,r47local.y*1.15+(1.-r47material.a)*r47rock*.32)*r47reach;
 // Darken only diffuse/specular environment visibility. The sunlight and
 // shadow maps, sky, fog, scene exposure and water stay in their old passes.
 vec3 bleed47=mix(vec3(.93,.78,.68),vec3(.80,.92,.70),r47local.w);
 reflectedLight.indirectDiffuse*=vec3(1.)-bleed47*cover47;
 reflectedLight.indirectSpecular*=1.-cover47*.68;
`;
export async function b2SurfaceResources(){
 const l=new T.TextureLoader();
 try{
  const [stone,response]=await Promise.all([l.loadAsync(albedo),l.loadAsync(nra)]);
  stone.colorSpace=T.SRGBColorSpace;response.colorSpace=T.NoColorSpace;
  for(const t of [stone,response]){
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6;
  }
  stone.name='R47 B2 actual weathered rock albedo';response.name='R47 B2 actual XY / roughness / AO';
  return {r47stone:{value:stone},r47response:{value:response},r47ready:{value:1}};
 }catch{
  return {r47stone:{value:null},r47response:{value:null},r47ready:{value:0}};
 }
}
export function b2SurfaceShader(s,uniforms){
 Object.assign(s.uniforms,uniforms);
 s.vertexShader=s.vertexShader
 .replace('#include <common>','#include <common>\nattribute vec4 b2Material;varying vec4 r47local;')
 .replace('#include <begin_vertex>','#include <begin_vertex>\nr47local=b2Material;');
 s.fragmentShader=s.fragmentShader
 .replace('#include <common>','#include <common>\n'+common)
 .replace('#include <color_fragment>','#include <color_fragment>\n'+color)
 .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normal)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough)
 .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+ambient);
}
