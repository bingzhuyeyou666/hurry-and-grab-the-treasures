// Use two already-loaded CC0 B2 textures on genuine exposed scarps only.
export function foreshoreShader62(s){
 s.vertexShader=s.vertexShader
  .replace('#include <common>','#include <common>\nattribute vec3 ridgeStone62; varying vec3 stone62;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\nstone62=ridgeStone62;')
 s.fragmentShader=s.fragmentShader
  .replace('#include <common>','#include <common>\nvarying vec3 stone62;')
  .replace('#include <color_fragment>',`#include <color_fragment>
float rock62=0.;
vec4 grains62=vec4(.5,.5,.94,1.);
if(stone62.x>.002&&r47ready>.5){
 vec2 u62=vec2(-ridgeP.z*.095+.038*ridgeP.x,(.74*ridgeP.y+.46*ridgeP.x)*.095+.0048*ridgeP.z);
 vec3 scatter62=texture2D(r47stone,u62).rgb;
 grains62=texture2D(r47response,u62);
 float lum62=dot(scatter62,vec3(.2126,.7152,.0722));
 float chips62=smoothstep(.016,.263,lum62);
 float seam62=smoothstep(.21,.73,fract((ridgeP.y+.211*ridgeP.x+ridgeP.z*.097)*.83 + .26*chips62));
 float v62=mix(.094,.313,pow(chips62,.87))*(.84+.17*seam62+.13*grains62.a);
 vec3 stoneRGB62=vec3(1.06,1.025,.947)*v62 + .28*(scatter62-vec3(lum62));
 stoneRGB62*=1.-min(.49,stone62.y*.67+stone62.z*.38);
 rock62=min(1.,1.99*stone62.x);
 diffuseColor.rgb=mix(diffuseColor.rgb,max(stoneRGB62,vec3(.025)),rock62);
}
`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
if(rock62>.002){
 vec3 rr62=normalize((viewMatrix*vec4(0.,0.,-1.,0.)).xyz);
 vec3 tx62=normalize(rr62-normal*dot(rr62,normal)+vec3(.00001,.00003,.00002));
 vec3 ty62=normalize(cross(normal,tx62));
 vec2 nm62=grains62.rg*2.-1.;
 normal=normalize(normal+(tx62*nm62.x+ty62*nm62.y)*rock62*(.79-.22*ridgeFast));
}
`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,.65+grains62.b*.32,rock62*.78);
`)
  .replace('#include <aomap_fragment>',`#include <aomap_fragment>
float pocket62=min(.45,stone62.z*.33+(1.-grains62.a)*rock62*.25);
reflectedLight.indirectDiffuse*=1.-pocket62;
reflectedLight.indirectSpecular*=1.-pocket62*.61;
`)
}
