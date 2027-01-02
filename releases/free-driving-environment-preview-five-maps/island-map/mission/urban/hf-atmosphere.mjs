// Shared world-space aerial perspective for the original district and
// close-up facades. Preserve their actual meshes, albedo and shadow atlas.
import {FOG_VOLUME_GLSL} from '../../render/cinematic.mjs';
export function applyHFAtmosphere(mat,u,{retainDryThree=false}={}){
 const fields=['originalHaze','haze','zen','light','sunc','mist','rain','snow','evening'];
 if(!fields.every(k=>u?.[k]))return;
 mat.fog=false; // This explicit depth/height integration is the fog; do not add built-in fog again.
 mat.onBeforeCompile=s=>{
  for(const k of fields)s.uniforms['district_'+k]=u[k];
  s.vertexShader='varying vec3 streetW;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n streetW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=`varying vec3 streetW;
   uniform vec3 district_originalHaze,district_haze,district_zen,district_light,district_sunc;
   uniform float district_mist,district_rain,district_snow,district_evening;
   ${FOG_VOLUME_GLSL}
   vec3 districtLinear(vec3 c){c=max(vec3(0.),c);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
  `+s.fragmentShader.replace('#include <tonemapping_fragment>',`
   float districtRho=.00135+district_evening*.00022+district_mist*.00304+district_rain*.00068+district_snow*.00073;
   float districtD=distance(streetW,cameraPosition);
   float districtFog=cineFogAmount(cameraPosition,streetW,districtRho,68.)*smoothstep(0.,36.,districtD);
   float districtUpper=smoothstep(8.,102.,.46*streetW.y+.54*cameraPosition.y)*(.13-.06*district_mist);
   float districtRay=max(0.,dot(normalize(streetW-cameraPosition),district_light));
   float districtGlow=pow(districtRay,5.)*(.045+.15*district_evening)*(1.-.70*district_mist);
   vec3 districtAir=districtLinear(mix(district_haze,district_zen,districtUpper)+district_sunc*districtGlow);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,districtAir,min(.94,districtFog));
   #include <tonemapping_fragment>
  `);
 };
 mat.customProgramCacheKey=()=> retainDryThree?'hf-near-three-cinematic-fog':'hf-coastal-cinematic-fog';
}
