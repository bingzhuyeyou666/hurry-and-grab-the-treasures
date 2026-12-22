// Only the actual player hull's gelcoat/outer molded panels. Directional
// highlights use the same live original sky/ambient, with no reflection pass.
export function attachSkiCoat(root,weather){
 if(!weather?.zen||!weather?.horizon||!weather?.light||!weather?.mist||!weather?.sunc)return 0;
 const touched=new Set(),paint=new Set(['ivory','chalk','warm','shadow','slate']);
 root.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material))return;
  const m=o.material;
  if(!m?.isMeshStandardMaterial||!paint.has(m.name)||touched.has(m))return;
  touched.add(m);
  m.onBeforeCompile=shader=>{
   for(const n of ['zen','horizon','light','mist','sunc'])shader.uniforms['ski_'+n]=weather[n];
   shader.fragmentShader=`uniform vec3 ski_zen,ski_horizon,ski_light,ski_sunc;
   uniform float ski_mist;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Analytic, cloudy-sky gradient, in linear light. There is no claim of
   // reflecting real scene objects or a second sky render.
   vec3 skiV=normalize(vViewPosition);
   vec3 skiReflect=inverseTransformDirection(reflect(-skiV,normal),viewMatrix);
   float skiUp=smoothstep(-.12,.75,skiReflect.y);
   vec3 skiSky=sRGBTransferEOTF(vec4(mix(ski_horizon,ski_zen,skiUp),1.)).rgb;
   float skiSun=pow(max(dot(skiReflect,ski_light),0.),14.)*(1.-.78*ski_mist);
   float skiF=.035+.185*pow(1.-max(dot(normal,skiV),0.),3.);
   float skiFade=1.-smoothstep(5.,16.,length(vViewPosition));
   vec3 skiWarm=sRGBTransferEOTF(vec4(ski_sunc,1.)).rgb;
   outgoingLight+=skiFade*skiF*(skiSky*(.45+.42*skiUp)+skiWarm*skiSun*.20);
   #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'player-ski-weather-coat-r33-v1';
 });
 return touched.size;
}
