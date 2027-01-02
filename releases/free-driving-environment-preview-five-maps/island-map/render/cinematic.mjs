// Rendering only. No route, vehicle, input, simulation, inventory or save changes.
// Original, deterministic procedural PBR detail maps; no new external assets.
import * as T from 'three';
import {PlanarReflection} from '../ultra-water-core/src/engine/PlanarReflection.js';

export const DETAIL_PROFILES=Object.freeze({
 stone:{scale:.72,normal:.40,roughness:.94,ao:.31,sss:0,palette:0},
 soil:{scale:1.12,normal:.26,roughness:.95,ao:.25,sss:.07,palette:1},
 road:{scale:2.1,normal:.16,roughness:.90,ao:.14,sss:0,palette:2},
 sand:{scale:1.55,normal:.18,roughness:.92,ao:.16,sss:.055,palette:3},
 snow:{scale:.92,normal:.22,roughness:.88,ao:.21,sss:.13,palette:4}
});
const PROFILE_KEYS=Object.keys(DETAIL_PROFILES);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const byte=v=>Math.round(255*clamp(v,0,1));
function periodicNoise(x,y,period,seed){
 const hash=(i,j)=>{
  let h=Math.imul(((i%period+period)%period)^seed,0x45d9f3b)^Math.imul(((j%period+period)%period)+seed,0x119de1f3);
  h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967295;
 };
 const ix=Math.floor(x),iy=Math.floor(y),s=x-ix,t=y-iy,u=s*s*(3-2*s),v=t*t*(3-2*t);
 return (1-v)*((1-u)*hash(ix,iy)+u*hash(ix+1,iy))+v*((1-u)*hash(ix,iy+1)+u*hash(ix+1,iy+1));
}
export function makeDetailPixels(kind,size=128){
 const p=DETAIL_PROFILES[kind];if(!p)throw Error('Unknown terrain profile '+kind);
 const normal=new Uint8Array(size*size*4),orm=new Uint8Array(normal.length),h=new Float32Array(size*size);
 const seed=(p.palette+1)*271;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=periodicNoise(x/size*8,y/size*8,8,seed),b=periodicNoise(x/size*24,y/size*24,24,seed+17),c=periodicNoise(x/size*56,y/size*56,56,seed+61);
  const broad=kind==='snow'?.54:kind==='stone'?.49:.23;
  h[y*size+x]=a*broad+b*.33+c*(.67-broad);
 }
 const at=(x,y)=>h[((y+size)%size)*size+(x+size)%size];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,j=i*4,z=at(x,y);
  const dx=(at(x-1,y)-at(x+1,y))*2.2,dy=(at(x,y-1)-at(x,y+1))*2.2,n=Math.hypot(dx,dy,1);
  normal.set([byte(.5+.5*dx/n),byte(.5+.5*dy/n),byte(.5+.5/n),255],j);
  // Local concavity AO from the same periodic micro-height source; not a
  // baked shadow of other geometry and never used for physical height.
  const local=(at(x-2,y)+at(x+2,y)+at(x,y-2)+at(x,y+2))*.25;
  const cavity=clamp((local-z)*2.0,0,.65);
  orm.set([byte(1-cavity),byte(clamp(p.roughness+(z-.5)*.23,.60,1)),0,255],j);
 }
 return {normal,orm,size};
}
function repeatData(bytes,size,name){
 const t=new T.DataTexture(bytes,size,size,T.RGBAFormat,T.UnsignedByteType);
 t.name=name;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
 return t;
}
export function makePackedTerrainTexture(kind){
 const d=makeDetailPixels(kind),packed=new Uint8Array(d.normal.length);
 for(let i=0;i<packed.length;i+=4){packed[i]=d.normal[i];packed[i+1]=d.normal[i+1];packed[i+2]=d.orm[i+1];packed[i+3]=d.orm[i];}
 return repeatData(packed,d.size,'Cinematic '+kind+' tangent normal(RG),roughness(B),AO(A)');
}
export const PACKED_TERRAIN_GLSL=`
 uniform sampler2D cineTerrainPacked;
 vec4 cinePacked(vec3 p,vec3 n,float s){
  vec3 w=pow(abs(n),vec3(4.));w/=max(.001,w.x+w.y+w.z);
  return texture2D(cineTerrainPacked,p.zy*s)*w.x+texture2D(cineTerrainPacked,p.xz*s)*w.y+texture2D(cineTerrainPacked,p.xy*s)*w.z;
 }
 vec3 cinePackedNormal(vec3 p,vec3 n,float s,float amount){
  vec3 w=pow(abs(n),vec3(4.));w/=max(.001,w.x+w.y+w.z);
  vec2 a=texture2D(cineTerrainPacked,p.zy*s).rg*2.-1.,b=texture2D(cineTerrainPacked,p.xz*s).rg*2.-1.,c=texture2D(cineTerrainPacked,p.xy*s).rg*2.-1.;
  vec3 d=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;
  return normalize(n+(d-n*dot(d,n))*amount);
 }
`;
export function makeDetailTextures(kind){
 const d=makeDetailPixels(kind);
 return {normal:repeatData(d.normal,d.size,'Cinematic '+kind+' normal / original procedural'),
  orm:repeatData(d.orm,d.size,'Cinematic '+kind+' AO(R),roughness(G) / original procedural')};
}
export function terrainMaterial(material,profile){
 if(!DETAIL_PROFILES[profile])throw Error('Unknown terrain profile '+profile);
 material.userData.cineTerrainProfile=profile;return material;
}
export function terrainMesh(mesh){mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}
const DISPLAY_DECODE=`
 vec3 cineDecodeDisplay(vec3 c){c=max(c,vec3(0.));return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
`;
export function cinematicOutput(source,displayDomain=false){
 if(source.includes('/* cine-output */'))return source;
 if(source.includes('#include <colorspace_fragment>')){
  if(source.includes('#include <tonemapping_fragment>'))return source;
  return source.replace('#include <colorspace_fragment>','/* cine-output */\n #include <tonemapping_fragment>\n #include <colorspace_fragment>');
 }
 // Only callers with explicitly known display-domain legacy shaders use this
 // branch. Convert once to linear light before WebGLRenderer's standard ACES
 // and destination color space; offscreen passes remain linear.
 if(!displayDomain)return source;
 const end=source.lastIndexOf('}');
 if(end<0)throw Error('Cinematic output: no shader body');
 return DISPLAY_DECODE+source.slice(0,end)+`
  /* cine-output */
  gl_FragColor.rgb=cineDecodeDisplay(gl_FragColor.rgb);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 `+source.slice(end);
}
export const FOG_VOLUME_GLSL=`
 // Integrate exponential density through the 3-D segment. This closed
 // form is stable along a horizontal ray as well as up a steep slope.
 // The fog is single-scattering aerial perspective, not multiple scattering.
 float cineFogOpticalDepth(vec3 a,vec3 b,float density,float scaleHeight){
  float y0=max(0.,a.y),y1=max(0.,b.y),dy=y1-y0;
  float delta=(y1-y0)/scaleHeight;
  float heightIntegral=abs(delta)<.001?exp(-(y0+y1)*.5/scaleHeight):(exp(-y0/scaleHeight)-exp(-y1/scaleHeight))/delta;
  return length(b-a)*max(0.,density)*(.22+.78*heightIntegral);
 }
 float cineFogAmount(vec3 a,vec3 b,float density,float scaleHeight){
  return 1.-exp(-cineFogOpticalDepth(a,b,density,scaleHeight));
 }
`;
export function fogOpticalDepth(a,b,density,scaleHeight){
 const y0=Math.max(0,a[1]),y1=Math.max(0,b[1]);
 const delta=(y1-y0)/scaleHeight;
 const integral=Math.abs(delta)<.001?Math.exp(-(y0+y1)*.5/scaleHeight):(Math.exp(-y0/scaleHeight)-Math.exp(-y1/scaleHeight))/delta;
 return Math.hypot(...b.map((v,i)=>v-a[i]))*Math.max(0,density)*(.22+.78*integral);
}
const DETAIL_GLSL=`
 vec3 cineWeights(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/max(.00001,w.x+w.y+w.z);}
 vec4 cineTriplanar(sampler2D tex,vec3 p,vec3 w,float s){
  return texture2D(tex,p.zy*s)*w.x+texture2D(tex,p.xz*s)*w.y+texture2D(tex,p.xy*s)*w.z;
 }
 vec3 cineDetailNormal(sampler2D tex,vec3 p,vec3 n,float s,float amount){
  vec3 w=cineWeights(n);
  vec2 nx=texture2D(tex,p.zy*s).rg*2.-1.;
  vec2 ny=texture2D(tex,p.xz*s).rg*2.-1.;
  vec2 nz=texture2D(tex,p.xy*s).rg*2.-1.;
  vec3 detail=vec3(0.,nx.y,nx.x)*w.x+vec3(ny.x,0.,ny.y)*w.y+vec3(nz.x,nz.y,0.)*w.z;
  return normalize(n+(detail-n*dot(n,detail))*amount);
 }
`;
export {DETAIL_GLSL};
function injectWorldPosition(q){
 q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cineWorld;')
  .replace('#include <project_vertex>',`#include <project_vertex>
   vec4 cinePosition=vec4(transformed,1.);
   #ifdef USE_BATCHING
     cinePosition=batchingMatrix*cinePosition;
   #endif
   #ifdef USE_INSTANCING
     cinePosition=instanceMatrix*cinePosition;
   #endif
   cineWorld=(modelMatrix*cinePosition).xyz;
 `);
}
const materialOwners=new WeakMap();
export function configureCinematicRenderer(r){
 if(!r?.isWebGLRenderer)return false;
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.06;
 r.outputColorSpace=T.SRGBColorSpace;r.shadowMap.type=T.PCFShadowMap;return true;
}
export function installCinematicWorld(scene,{id='islands',renderer}={}){
 // CPU production fixtures deliberately use a non-WebGL renderer. The
 // scene geometry and all physics remain identical before and after.
 if(!renderer?.isWebGLRenderer)return null;
 const profiles=new Map(),materials=new Map(),fogColor={value:new T.Color()},fogDensity={value:0},fogScale={value:id==='islands'?95:id==='polar-lantern-bay'?25:34};
 const fogLight={value:new T.Vector3(0,1,0)},details={value:1};let pbr=0,terrain=0,thin=0,lights=0;
 function payload(kind){
  if(!profiles.has(kind))profiles.set(kind,makeDetailTextures(kind));return profiles.get(kind);
 }
 function patch(material){
  if(!material?.isMeshStandardMaterial||materials.has(material))return;
  pbr++;
  const kind=material.userData.cineTerrainProfile,p=DETAIL_PROFILES[kind],maps=p?payload(kind):null;
  const saved=materialOwners.get(material)??{hook:material.onBeforeCompile,key:material.customProgramCacheKey};
  materialOwners.set(material,saved);materials.set(material,saved);
  const prev=saved.hook.bind(material),key=saved.key.call(material);
  if(p){terrain++;if(p.sss)thin++;material.cineNormalTexture=maps.normal;material.cineRoughnessAoTexture=maps.orm;}
  material.onBeforeCompile=(q,r)=>{
   prev(q,r);injectWorldPosition(q);
   q.uniforms.cineFogColor=fogColor;q.uniforms.cineFogDensity=fogDensity;q.uniforms.cineFogScale=fogScale;q.uniforms.cineFogLight=fogLight;q.uniforms.cineDetailQuality=details;
   q.fragmentShader=q.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 cineWorld;
    uniform vec3 cineFogColor,cineFogLight;uniform float cineFogDensity,cineFogScale,cineDetailQuality;
    ${material.fog?FOG_VOLUME_GLSL:""}
    ${p?'uniform sampler2D cineNormalTex,cineOrmTex;'+DETAIL_GLSL:''}
   `);
   if(p){
    q.uniforms.cineNormalTex={value:maps.normal};q.uniforms.cineOrmTex={value:maps.orm};
    const scale=p.scale.toFixed(4),strength=p.normal.toFixed(4),ao=p.ao.toFixed(4);
    q.fragmentShader=q.fragmentShader.replace('#include <metalnessmap_fragment>',`
       float cineNear=(1.-smoothstep(24.,110.,distance(cineWorld,cameraPosition)))*cineDetailQuality;
       // World derivatives work on generated mountains, roads, instanced
       // terrain slabs and no-UV meshes without mutating their vertices.
       vec3 cineGeomN=normalize(cross(dFdx(cineWorld),dFdy(cineWorld)));
       vec4 cineOrm=cineTriplanar(cineOrmTex,cineWorld,cineWeights(cineGeomN),${scale});
       roughnessFactor=clamp(roughnessFactor*mix(1.,cineOrm.g,cineNear*.9),.13,1.);
       #include <metalnessmap_fragment>
    `).replace('#include <clearcoat_normal_fragment_begin>',`
       vec3 cineWorldN=inverseTransformDirection(normal,viewMatrix);
       normal=normalize(mat3(viewMatrix)*cineDetailNormal(cineNormalTex,cineWorld,cineWorldN,${scale},${strength}*cineNear));
       #include <clearcoat_normal_fragment_begin>
    `).replace('#include <aomap_fragment>',`#include <aomap_fragment>
       float cineAO=mix(1.,cineOrm.r,${ao}*cineNear);
       reflectedLight.indirectDiffuse*=cineAO;
       reflectedLight.indirectSpecular*=cineAO;
    `);
   }
   // Subtle view-angle edge reflection uses the actual surface normal and
   // present reflected lighting. No global emissive rim, no x-ray outline.
   q.fragmentShader=q.fragmentShader.replace('#include <opaque_fragment>',`
    float cineFresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
    vec3 cineLit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
    outgoingLight+=cineLit*cineFresnel*(.10+metalnessFactor*.10);
    ${p?.sss?`
     #if NUM_DIR_LIGHTS > 0
      float cineBack=max(0.,dot(-normal,directionalLights[0].direction));
      float cineTrans=pow(cineBack,.70)*${p.sss.toFixed(4)};
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
       DirectionalLightShadow cineLightShadow=directionalLightShadows[0];
       if(receiveShadow)cineTrans*=getShadow(directionalShadowMap[0],cineLightShadow.shadowMapSize,cineLightShadow.shadowIntensity,cineLightShadow.shadowBias,cineLightShadow.shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      // Thin diffuse transmission approximate SSS, incident irradiance and
      // diffuse reflectance retained. Only snow, soil and sand receivers.
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*cineTrans*vec3(1.,.88,.72)*(1.-metalnessFactor);
     #endif
    `:''}
    #include <opaque_fragment>
   `);
   if(material.fog){
    q.fragmentShader=q.fragmentShader.replace('#include <fog_fragment>','')
     .replace('#include <tonemapping_fragment>',`
      #ifdef USE_FOG
      float cineFog=cineFogAmount(cameraPosition,cineWorld,cineFogDensity,cineFogScale);
      vec3 cineRay=normalize(cineWorld-cameraPosition);
      float cineForward=pow(max(0.,dot(cineRay,cineFogLight)),9.);
      vec3 cineScatter=cineFogColor*(1.+.15*cineForward);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,cineScatter,min(.94,cineFog));
      #endif
      #include <tonemapping_fragment>
     `);
   }
  };
  material.customProgramCacheKey=()=>key+'|cinematic-v1|'+(kind||'surface')+'|'+String(material.fog);material.needsUpdate=true;
 }
 let sun=null,baseExtent=28;
 function restoreMaterials(){
  for(const [m,base] of materials){m.onBeforeCompile=base.hook;m.customProgramCacheKey=base.key;delete m.cineNormalTexture;delete m.cineRoughnessAoTexture;materialOwners.delete(m);m.needsUpdate=true;}
  materials.clear();
 }
 try{
  scene.traverse(o=>{
   if(o.isDirectionalLight&&(!sun||o.intensity>sun.intensity))sun=o;
   if(!o.isMesh)return;
   for(const m of Array.isArray(o.material)?o.material:[o.material])patch(m);
   if((Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.userData.cineTerrainProfile)){
    o.receiveShadow=true;if(!o.isInstancedMesh)o.castShadow=true;
   }
  });
  if(sun){sun.castShadow=true;sun.shadow.radius=2.25;sun.shadow.mapSize.set(1024,1024);
   if(id==='islands')Object.assign(sun.shadow.camera,{left:-40,right:40,bottom:-40,top:40,near:.3,far:190});
   sun.shadow.normalBias=Math.max(.013,sun.shadow.normalBias||0);sun.shadow.bias=Math.min(-.00014,sun.shadow.bias||0);lights++;}
  baseExtent=sun?Math.max(18,sun.shadow.camera.right||28,sun.shadow.camera.top||28):28;
  update();
 }catch(error){
  // Partial setup owns these newly generated textures even if a material
  // hook threw before they could all be attached to the scene.
  restoreMaterials();
  for(const maps of profiles.values()){maps.normal.dispose();maps.orm.dispose();}
  profiles.clear();throw error;
 }
 function update(quality='standard',camera=null){
  details.value=quality==='low'?.45:1;
  if(sun){
   const shadowSize=quality==='low'?512:quality==='high'?1536:1024;
   if(sun.shadow.mapSize.x!==shadowSize){
    sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.needsUpdate=true;
   }
   const radius=Math.max(baseExtent,Math.min(92,Math.ceil(Math.max(0,camera?.position.y??0)*.52/8)*8));
   if(sun.shadow.camera.right!==radius){
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,bottom:-radius,top:radius,far:Math.max(190,radius*3)});
    sun.shadow.camera.updateProjectionMatrix();
   }
  }
  const fog=scene.fog;
  if(fog){fogColor.value.copy(fog.color);fogDensity.value=fog.isFogExp2?fog.density:1/Math.max(1,fog.far-fog.near);}
  if(sun){fogLight.value.copy(sun.position).sub(sun.target.position).normalize();}
 }
 return {update,stats:()=>({pbr,terrain,thin,lights,profiles:[...profiles.keys()]}),dispose:()=>{
  // The scenario's existing release traverses and owns both texture
  // properties. Restore hooks on reused module-level original materials.
  restoreMaterials();profiles.clear();
 }};
}
export const PLANAR_GLSL=`
 uniform sampler2D cinePlanarTex;uniform mat4 cinePlanarMatrix;uniform float cinePlanarReady,cinePlanarWeight;
 vec3 cinePlanarWater(vec3 base,vec3 p,vec3 n,vec3 eye){
  if(cinePlanarReady<.5)return base;
  vec4 projected=cinePlanarMatrix*vec4(p,1.);
  if(projected.w<=.0001)return base;
  vec2 uv=projected.xy/projected.w+n.xz*.014;
  vec2 edge=min(uv,1.-uv);
  float valid=smoothstep(.006,.05,min(edge.x,edge.y));
  float fres=.0204+.9796*pow(1.-clamp(dot(n,eye),0.,1.),5.);
  vec4 reflected=texture2D(cinePlanarTex,clamp(uv,vec2(.001),vec2(.999)));
  return mix(base,reflected.rgb,valid*reflected.a*fres*cinePlanarWeight);
 }
 vec3 cinePlanarDisplayWater(vec3 base,vec3 p,vec3 n,vec3 eye){
  vec3 lin=mix(max(base,vec3(0.))/12.92,pow((max(base,vec3(0.))+.055)/1.055,vec3(2.4)),step(vec3(.04045),base));
  vec3 c=cinePlanarWater(lin,p,n,eye);
  return mix(c*12.92,1.055*pow(max(vec3(0.),c),vec3(1./2.4))-.055,step(vec3(.0031308),c));
 }
`;
export function makePlanarWater(scene,{height=0,uniforms,waters=[],exclusions=[]}){
 Object.assign(uniforms,{cinePlanarTex:{value:null},cinePlanarMatrix:{value:new T.Matrix4()},cinePlanarReady:{value:0},cinePlanarWeight:{value:0}});
 let mirror=null,lastPosition=new T.Vector3(),lastDirection=new T.Vector3(),frame=0,captures=0,failed=false;
 const direction=new T.Vector3(),size=new T.Vector2();
 const invalidate=()=>{uniforms.cinePlanarReady.value=0;frame=0;};
 function capture(renderer,camera,quality='standard',extra=[]){
  if(!renderer?.isWebGLRenderer||failed||quality==='low'||camera.position.y<=height+.18||camera.position.y>height+32||renderer.getRenderTarget()!==null){invalidate();return false;}
  const visible=waters.filter(o=>o?.visible);if(!visible.length){invalidate();return false;}
  camera.updateMatrixWorld();camera.getWorldDirection(direction);
  frame++;
  const moved=lastPosition.distanceToSquared(camera.position)>.02,turned=lastDirection.dot(direction)<.9999;
  if(mirror&&uniforms.cinePlanarReady.value&&!moved&&!turned&&frame%6!==0)return true;
  if(mirror&&uniforms.cinePlanarReady.value&&(frame%(quality==='high'?2:3)!==0))return true;
  if(!mirror){
   mirror=new PlanarReflection(0,height);mirror.scale=1;
   // Float reflection stores linear radiance. On unsupported hardware the
   // linear RGBA8 target remains a valid lower-precision reflection.
   if(!renderer.extensions.has('EXT_color_buffer_float'))mirror.target.texture.type=T.UnsignedByteType;
   uniforms.cinePlanarTex.value=mirror.target.texture;
   uniforms.cinePlanarMatrix.value=mirror.textureMatrix;
  }
  renderer.getDrawingBufferSize(size);const scale=quality==='high'?.45:.30,cap=quality==='high'?960:640;
  const w=Math.max(2,Math.min(cap,Math.round(size.x*scale))),h=Math.max(2,Math.round(w/Math.max(.25,size.x/size.y)));
  if(mirror.target.width!==w||mirror.target.height!==h)mirror.setSize(w,h);
  const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),
    viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest(),
    clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;
  const hidden=[...new Set([...waters,...exclusions,...extra].filter(Boolean))].map(o=>[o,o.visible]);
  try{
   for(const [o] of hidden)o.visible=false;
   renderer.setScissorTest(false);renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;
   mirror.render(renderer,scene,camera);captures++;uniforms.cinePlanarReady.value=1;uniforms.cinePlanarWeight.value=.86;
   lastPosition.copy(camera.position);lastDirection.copy(direction);return true;
  }catch(error){failed=true;invalidate();console.warn('Planar reflection unavailable; analytic water stays visible.',error);return false;}
  finally{
   for(const [o,v] of hidden)o.visible=v;
   renderer.setRenderTarget(target,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(test);
   renderer.setClearColor(clear,alpha);renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadow;
  }
 }
 return {capture,invalidate,dispose(){mirror?.target.dispose();mirror=null;uniforms.cinePlanarTex.value=null;invalidate();},stats:()=>({captures,failed,ready:!!uniforms.cinePlanarReady.value})};
}
