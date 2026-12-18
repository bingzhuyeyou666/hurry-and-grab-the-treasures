// Use the same output-domain atmosphere for both the 18-block district and
// the three older close-up facade replacements. No new render pass/material.
export function applyHFAtmosphere(mat,u,{retainDryThree=false}={}){
 const fields=['originalHaze','haze','zen','light','sunc','mist','rain','snow','evening'];
 if(!fields.every(k=>u?.[k]))return;
 mat.onBeforeCompile=s=>{
  for(const k of fields)s.uniforms['district_'+k]=u[k];
  s.vertexShader='varying vec3 streetW;\n'+s.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n streetW=(modelMatrix*vec4(transformed,1.)).xyz;');
  // The terrain shader already mixes atmospheric colours in output RGB.
  // Mixing its sRGB haze before the Lambert conversion would double-encode
  // it and turn a block of 18 new buildings milky white in the actual fog.
  // In the original clear/sunset path the three lots are already approved.
  // Preserve their byte-level colour equations on non-mist frames; those
  // frames must not accidentally receive the second, shared correction.
  if(retainDryThree)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   if(district_mist<=0.){
     float dryFade=min(.86,1.-exp(-distance(streetW,cameraPosition)*.0035));
     outgoingLight=mix(outgoingLight,district_originalHaze,dryFade);
   }
   #include <opaque_fragment>`);
  const outputGuard=retainDryThree?'if(district_mist>0.){':'{';
  s.fragmentShader=`varying vec3 streetW;
   uniform vec3 district_originalHaze,district_haze,district_zen,district_light,district_sunc;
   uniform float district_mist,district_rain,district_snow,district_evening;
   `+s.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
   ${outputGuard}
   float streetD=distance(streetW,cameraPosition);
   float nearRho=(.00052+.0025*district_mist+.00085*district_rain+.00078*district_snow)*mix(1.,.46,smoothstep(45.,370.,cameraPosition.y));
   float nearWeight=1.-exp(-pow(streetD*nearRho,1.38));
   float y0=max(0.,cameraPosition.y),y1=max(0.,streetW.y);
   float wet=(exp(-y0*.022)+4.*exp(-(y0+y1)*.011)+exp(-y1*.022))*.166667;
   float farRho=.00078+.00022*district_evening+(.00053+.00304*district_mist)*wet+.00068*district_rain+.00073*district_snow;
   float farWeight=1.-exp(-max(0.,streetD-28.)*farRho);
   float upper=smoothstep(8.,102.,.46*streetW.y+.54*cameraPosition.y)*(.13-.06*district_mist);
   float ray=max(0.,dot(normalize(streetW-cameraPosition),district_light));
   float glow=pow(ray,5.)*(.045+.15*district_evening)*(1.-.70*district_mist);
   vec3 air=mix(district_haze,district_zen,upper)+district_sunc*glow;
   vec3 near=mix(gl_FragColor.rgb,district_originalHaze,nearWeight),far=mix(gl_FragColor.rgb,air,farWeight);
   gl_FragColor.rgb=mix(near,far,smoothstep(30.,116.,streetD));
   }`);
 };
 mat.customProgramCacheKey=()=> retainDryThree?'hf-near-three-shared-fog-r32':'hf-coastal-lambert-shared-atmosphere-r21';
}
