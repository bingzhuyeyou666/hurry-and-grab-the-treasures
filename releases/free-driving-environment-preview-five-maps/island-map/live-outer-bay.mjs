import * as T from 'three';
import {OceanSim,defaultOceanParams} from './ultra-water-core/src/water/OceanSim.js';
import {OceanSurface,WATER_GLSL} from './ultra-water-core/src/water/OceanSurface.js';
import {bakeShoreMap} from './ultra-water-core/src/water/shoreMap.js';
import {bakeWaterTextures} from './ultra-water-core/src/water/bakeTextures.js';
import {PlanarReflection} from './ultra-water-core/src/engine/PlanarReflection.js';
import {SkySystem} from './ultra-water-core/src/scene/sky.js';
import {FloaterShadow} from './ultra-water-core/src/scene/floaterShadow.js';
import {outerWaveGLSL} from './outer-sea-wave.mjs';

const originalProfile=Object.freeze({id:'islands',origin:[875,470],extent:770,size:256,waveScale:.64,wind:9.1,chop:1.05,swell:.62,swellDir:-28,
 shoreWave:[.36,15,1,1],foam:[.11,1.55,.56,.79],absorption:[.31,.105,.073],scatter:[.012,.070,.083],
 sand:[.233,.182,.101],lowBed:[.046,.078,.077],contactWave:1,glint:.6});
export const WHITE_REEF_LIVE=Object.freeze({id:'white-reef-lagoon',origin:[17,-348],extent:440,size:320,waveScale:.34,wind:7.2,chop:.76,swell:.38,swellDir:-63,
 shoreWave:[.21,9.6,1,1],foam:[.085,1.40,.35,.77],absorption:[.245,.091,.069],scatter:[.013,.083,.091],
 sand:[.277,.250,.182],lowBed:[.047,.092,.089],contactWave:0,glint:.46});
export const TIDAL_PORT_LIVE=Object.freeze({id:'tidal-port',origin:[10,-389],extent:602,size:384,waveScale:.43,wind:8.5,chop:.84,swell:.46,swellDir:-36,
 shoreWave:[.19,10.5,1,.88],foam:[.087,1.50,.46,.80],absorption:[.30,.167,.111],scatter:[.016,.057,.073],
 sand:[.185,.160,.131],lowBed:[.040,.059,.064],contactWave:0,glint:.54});
export const CLOUD_RIDGE_LIVE=Object.freeze({id:'ridge-reservoir',origin:[0,-335],extent:594,size:384,waveScale:.22,wind:6.7,chop:.58,swell:.22,swellDir:18,
 shoreWave:[.10,8.4,.79,.85],foam:[.072,1.35,.27,.60],absorption:[.36,.147,.117],scatter:[.014,.045,.047],
 sand:[.169,.142,.099],lowBed:[.029,.052,.048],contactWave:0,glint:.41});
export const POLAR_LANTERN_LIVE=Object.freeze({id:'polar-lantern-bay',origin:[0,-342],extent:568,size:384,waveScale:.30,wind:7.0,chop:.65,swell:.30,swellDir:-55,
 shoreWave:[.105,8.8,.80,.91],foam:[.072,1.40,.28,.69],absorption:[.34,.192,.126],scatter:[.018,.051,.090],
 sand:[.136,.174,.212],lowBed:[.032,.055,.088],contactWave:0,glint:.32,level:-.014,night:true});
export function emptyLiveOceanInput(){
 return {gulfTime:{value:0},gulfBoat:{value:new T.Vector4()},trailCount:{value:0},
  trailPath:{value:Array.from({length:24},()=>new T.Vector4())},
  wakeData:{value:Array.from({length:24},()=>new T.Vector2())},gulfStern:{value:new T.Vector2(.74,.36)}};
}
const outline=/^(sea|won|lost)$/;
export function useLiveBay({quality,reduced=false,classic,photo,legacy,stage,kind,cameraY}){
 return !legacy&&!classic&&!photo&&quality!=='low'&&kind===5&&outline.test(stage)&&cameraY>.16;
}
const one=(src,a,b)=>{if(src.split(a).length!==2)throw Error('Ultra-Water pinned shader anchor missing: '+a);return src.replace(a,b);};
const rebase=source=>{
 source=one(source,'uniform float uShoreExtent;','uniform float uShoreExtent;\n'+'uniform vec2 uHarborOrigin;');
 const remap='vec2 uv = (xz-uHarborOrigin) / uShoreExtent + 0.5;';
 if(source.split('vec2 uv = xz / uShoreExtent + 0.5;').length!==4)throw Error('Pinned Ultra-Water shore sampling changed.');
 return source.replaceAll('vec2 uv = xz / uShoreExtent + 0.5;',remap);
};
const contactGLSL=`
 uniform float uHarborTime,uHarborHasBoat,uHarborContactWave,uHarborLevel;
 uniform vec4 uHarborBoat;
 ${outerWaveGLSL}
 vec3 harborContactDisplacement(vec2 xz,vec3 d){
  float hull=uHarborHasBoat*(1.0-smoothstep(1.05,2.65,distance(xz,uHarborBoat.xy)));
  return mix(d,vec3(0.0,uHarborContactWave*gulfWave(xz,uHarborTime,max(-shoreSample(xz).x,0.0)).x,0.0),hull);
 }
 float harborVisibleBedFloor(vec2 xz){
  float dc=distance(xz,cameraPosition.xz);
  return min(shoreSample(xz).x+0.04+2e-7*dc*dc,0.0);
 }
`;
const captureState=r=>({target:r.getRenderTarget(),face:r.getActiveCubeFace(),mip:r.getActiveMipmapLevel(),
 viewport:r.getViewport(new T.Vector4()),box:r.getScissor(new T.Vector4()),scissor:r.getScissorTest(),
 auto:r.autoClear,color:r.getClearColor(new T.Color()).clone(),alpha:r.getClearAlpha()});
function restoreState(r,s){
 r.setRenderTarget(s.target,s.face,s.mip);r.setViewport(s.viewport);r.setScissor(s.box);
 r.setScissorTest(s.scissor);r.setClearColor(s.color,s.alpha);r.autoClear=s.auto;
}
const tune=(material,shared,profile)=>{
 const u=material.uniforms;
 Object.assign(u,{
  uHarborOrigin:{value:new T.Vector2(...profile.origin)},uHarborBoat:shared.gulfBoat,
  uHarborTime:shared.gulfTime,uHarborTrailCount:shared.trailCount,uHarborTrail:shared.trailPath,uHarborWakeData:shared.wakeData,
  uHarborStern:shared.gulfStern,uHarborHasBoat:{value:1},uHarborInvViewProjection:{value:new T.Matrix4()},uHarborContactWave:{value:profile.contactWave},uHarborSand:{value:new T.Vector3(...profile.sand)},uHarborLowBed:{value:new T.Vector3(...profile.lowBed)},uHarborLevel:{value:profile.level??0}
 });
 let vert=rebase(material.vertexShader),frag=rebase(material.fragmentShader);
 vert=one(vert,'uniform float uGridScale;',contactGLSL+'\n uniform float uGridScale;');
 vert=one(vert,'  vXZ = xz;',`
  d=harborContactDisplacement(xz,d);
  vXZ=xz;
 `);
 vert=one(vert,`    float dc = distance(vWorld.xz, cameraPosition.xz);
    vWorld.y = max(vWorld.y, min(shoreSample(vWorld.xz).x + 0.04 + 2e-7 * dc * dc, 0.0));`,
  '    vWorld.y=max(vWorld.y,harborVisibleBedFloor(vWorld.xz))+uHarborLevel;');
 frag=one(frag,'uniform vec2 uResolution;',`
  uniform int uHarborTrailCount;
  uniform vec4 uHarborTrail[24];
  uniform vec2 uHarborWakeData[24];
  uniform vec2 uHarborStern;
  uniform mat4 uHarborInvViewProjection;
  uniform vec3 uHarborSand,uHarborLowBed;
  uniform float uHarborLevel;
  uniform vec2 uResolution;
  float harborSubmerged(vec2 uv,float rawDepth) {
    if(rawDepth>=0.999985)return 0.0;
    vec4 p=uHarborInvViewProjection*vec4(uv*2.0-1.0,rawDepth*2.0-1.0,1.0);
    return 1.0-smoothstep(-0.038,0.024,p.y/max(abs(p.w),1.0e-5)-uHarborLevel);
  }
 `);
 frag=one(frag,'  float foam = clamp((uFoam.x - jac) * uFoam.y, 0.0, 1.0);',`
  float foam = clamp((uFoam.x - jac) * uFoam.y, 0.0, 1.0);
  // World-space deposits from the original game, with age/turn and no idle spray.
  float craftFoam = 0.0;
  for(int i=0;i<24;i++){
    if(i>=uHarborTrailCount)break;
    vec4 h=uHarborTrail[i];
    vec2 energy=uHarborWakeData[i];
    float a=h.w;
    if(a<0.0||a>1.0)continue;
    vec2 q=vWorld.xz-h.xy, f=vec2(sin(h.z),cos(h.z));
    float along=dot(q,f),side=dot(q,vec2(f.y,-f.x));
    float spread=uHarborStern.y+a*(0.31+0.86*energy.x);
    float crumbs=0.36+0.64*vnoise(vWorld.xz*13.0 + a*2.4);
    float split=(1.0-smoothstep(0.017,0.06+0.12*a,abs(abs(side)-spread)))*
                (1.0-smoothstep(0.12,0.44+0.11*a,abs(along)));
    craftFoam=max(craftFoam,split*crumbs*(1.0-a)*(1.0-0.57*a)*energy.x*
         clamp(1.0-energy.y*sign(side)*0.30,0.62,1.3));
  }
  foam=max(foam,0.72*craftFoam);
 `);
 frag=one(frag,`  float sceneDepth = linearDepth(textureLod(uSceneDepth, uv, 0.0).r);
  float viewCos = max(dot(-V, uCamForward), 0.05);
  float thick = max(sceneDepth - waterDepth, 0.0) / viewCos;
  vec2 ruv = uv + nS * uOptics.y * clamp(thick * 0.25, 0.0, 1.0) / max(waterDepth * 0.02, 1.0);
  float rDepth = linearDepth(textureLod(uSceneDepth, ruv, 0.0).r);
  // the offset landed on something in front of the water: fall back towards no offset,
  // smoothly so object edges don't get a hard outline
  float keep = smoothstep(waterDepth - 0.3, waterDepth + 0.3, rDepth);
  ruv = mix(uv, ruv, keep);
  thick = mix(thick, max(rDepth - waterDepth, 0.0) / viewCos, keep);
  vec3 refracted = textureLod(uSceneColor, ruv, 0.0).rgb;`,`
  float baseRaw=textureLod(uSceneDepth,uv,0.0).r;
  float sceneDepth=linearDepth(baseRaw);
  float viewCos=max(dot(-V,uCamForward),0.05);
  float thick=max(sceneDepth-waterDepth,0.0)/viewCos;
  vec2 ruv=clamp(uv+nS*uOptics.y*clamp(thick*0.25,0.0,1.0)/max(waterDepth*0.02,1.0),vec2(0.001),vec2(0.999));
  float rawRefracted=textureLod(uSceneDepth,ruv,0.0).r;
  float rDepth=linearDepth(rawRefracted);
  float baseWet=harborSubmerged(uv,baseRaw), offsetWet=harborSubmerged(ruv,rawRefracted);
  // Do not transmit the entire dry bank, sky, or a pier above the waterline into the sea.
  // When displacement crosses a silhouette, first use the real submerged unwarped receiver.
  float keep=smoothstep(waterDepth-0.30,waterDepth+0.30,rDepth)*offsetWet;
  float wetReceiver=mix(baseWet,offsetWet,keep);
  vec3 refracted=mix(textureLod(uSceneColor,uv,0.0).rgb,textureLod(uSceneColor,ruv,0.0).rgb,keep)*wetReceiver;
  thick=mix(thick,max(rDepth-waterDepth,0.0)/viewCos,keep);
  // When there is no visible underwater receiver, the water column supplies the color.
  thick=mix(max(thick,14.0),thick,wetReceiver);
 `);
 frag=one(frag,'  // Fresnel with roughness-aware F90 (Lagarde) so the rough far field doesn\'t go white',`
  // The game berm mesh has a finite wet-side end. Missing screen depth is not
  // an infinitely deep trench; use continuous real bathymetry for the optical path.
  // Real underwater scene contrast survives only where its resolved depth agrees.
  float bedColumn=max(0.025,vWorld.y-uHarborLevel-sh.x);
  vec3 bentRay=refract(-V,Nrm,1.0/1.333);
  float columnDistance=bedColumn/max(0.34,abs(bentRay.y));
  float seenColumn=max(0.0,thick*V.y);
  float agree=wetReceiver*(1.0-smoothstep(0.12+0.12*bedColumn,0.72+0.28*bedColumn,abs(seenColumn-bedColumn)));
  float sandBlend=1.0-smoothstep(1.2,5.6,bedColumn);
  vec3 realBedDiffuse=mix(uHarborLowBed,uHarborSand,sandBlend);
  realBedDiffuse*=clamp(ambient*0.75+sun*0.17*max(NoL,0.06),0.40,1.25);
  vec3 transmittedSource=realBedDiffuse+0.64*agree*clamp(refracted-realBedDiffuse,vec3(-0.10),vec3(0.12));
  vec3 trueTrans=exp(-(uAbsorption+vec3(0.22*turb))*columnDistance);
  body=transmittedSource*trueTrans+(inscatter+sss)*(1.0-trueTrans);
  // Fresnel with roughness-aware F90 (Lagarde) so the rough far field doesn't go white`);

 if(profile.night){
  frag=one(frag,'  return textureLod(uSkyCube, dir, lod).rgb;',`
   // Linear-color approximation of the existing Polar sky for rays outside the planar image.
   float h=pow(clamp(dir.y,0.0,1.0),0.4);
   return mix(vec3(0.005,0.012,0.019),vec3(0.001,0.003,0.009),h);
  `);
  frag=one(frag,'  vec3 sun = uSunColor * shadow;', '  vec3 sun = vec3(0.16,0.24,0.40)*shadow;');
  frag=one(frag,'  vec3 inscatter = uScatterColor * (ambient + uSunColor * (0.3 + 0.7 * shadow) * max(uSunDir.y, 0.0));',
   '  vec3 inscatter=uScatterColor*(ambient+sun*0.34*max(uSunDir.y,0.0));');
  frag=one(frag,'  vec3 spec = sun * (PI * D * vis * Fs * nl);','  vec3 spec = sun * (PI * D * vis * Fs * nl) * 0.28;');
 }
 frag=one(frag,'  fragColor = vec4(col, 2.0);',`
  vec3 linear=max(col,vec3(0.0));
  #ifdef TONE_MAPPING
  linear=toneMapping(linear);
  #endif
  fragColor=linearToOutputTexel(vec4(linear,1.0));
 `);
 material.vertexShader=vert;material.fragmentShader=frag;
};
// This fits only the existing visible wake mesh. Its world X/Z, instance
// footprint, age, opacity and input/history are exactly the original ones.
function wakeFollowingSea(base,u){
 const out=base.clone();
 out.name='Original foam · displaced display only';
 const vertexCode=`${rebase(WATER_GLSL)}
${contactGLSL}
 uniform float uGridScale,uCellStep;
 varying float vPhysicalWakeWet;
 float visibleWakeWater(vec2 actualXZ){
   float interval=max(uGridScale,distance(actualXZ,cameraPosition.xz))*uCellStep;
   vec3 lod=log2(interval*N_TEX/uLength.xyz)+1.0;
   vec2 q=actualXZ;
   for(int j=0;j<3;j++){
    vec3 drag=harborContactDisplacement(q,waterDisplacement(q,lod));
    q=actualXZ-drag.xz;
   }
   float height=harborContactDisplacement(q,waterDisplacement(q,lod)).y;
   return max(height,harborVisibleBedFloor(actualXZ));
 }
 `;
 if(base.isMeshBasicMaterial){
  // Standard Three.js instance projection, with only world Y substituted;
  // UVs, color, map, alpha and the original geometry/instance arrays stay intact.
  out.onBeforeCompile=(shader)=>{
   Object.assign(shader.uniforms,u);
   shader.vertexShader=one(shader.vertexShader,'void main() {',vertexCode.replace('#define PI 3.14159265359','')+'\nvoid main() {');
   shader.vertexShader=one(shader.vertexShader,'#include <project_vertex>',`
    vec4 at=modelMatrix*instanceMatrix*vec4(transformed,1.0);
    float waterY=visibleWakeWater(at.xz);
    at.y=waterY+uHarborLevel+0.014;
    vPhysicalWakeWet=smoothstep(0.0,0.15,waterY-shoreSample(at.xz).x);
    vec4 mvPosition=viewMatrix*at;
    gl_Position=projectionMatrix*mvPosition;
   `);
   shader.fragmentShader=one(shader.fragmentShader,'void main() {','varying float vPhysicalWakeWet;\nvoid main() {');
   shader.fragmentShader=one(shader.fragmentShader,'#include <alphamap_fragment>','#include <alphamap_fragment>\n diffuseColor.a*=vPhysicalWakeWet;');
  };
  out.customProgramCacheKey=()=> 'game-live-ocean-instances-r180';
  return out;
 }
 out.uniforms={...base.uniforms,...u};
 if(base.vertexShader.includes('vec4 v=modelViewMatrix*q;')){
  out.vertexShader=vertexCode+one(base.vertexShader,'vec4 v=modelViewMatrix*q;',`
   vec4 at=modelMatrix*q;
   float waterY=visibleWakeWater(at.xz);
   at.y=waterY+uHarborLevel+0.014;
   vPhysicalWakeWet=smoothstep(0.0,0.15,waterY-shoreSample(at.xz).x);
   vec4 v=viewMatrix*at;`);
  out.fragmentShader='varying float vPhysicalWakeWet;\n'+one(base.fragmentShader,'gl_FragColor=vec4(color,alpha);','gl_FragColor=vec4(color,alpha*vPhysicalWakeWet);');
  return out;
 }
 out.vertexShader=vertexCode+one(base.vertexShader,
 ' vec4 cameraV=modelViewMatrix*instanceMatrix*vec4(position,1.);',
 ` vec4 at=modelMatrix*instanceMatrix*vec4(position,1.);
    float waterY=visibleWakeWater(at.xz);
    // Surface-relative bias against self depth only, not a fixed world elevation.
    at.y=waterY+uHarborLevel+0.014;
    vPhysicalWakeWet=smoothstep(0.0,0.15,waterY-shoreSample(at.xz).x);
    vec4 cameraV=viewMatrix*at;`);
 out.fragmentShader='varying float vPhysicalWakeWet;\n'+one(base.fragmentShader,'gl_FragColor=vec4(foam,alpha);','gl_FragColor=vec4(foam,alpha*vPhysicalWakeWet);');
 return out;
}
export function buildLiveOuterBay(scene,terrain,sun,waterUniforms,profile=originalProfile,lightDirection=null){
 const owned=new Set(),own=o=>(owned.add(o),o);
 let live=null,disabled=null,lastWeather='',lastTime=null,last=null,shown=false,disposed=false,released=0,mirrorSequence=0,mirrorReady=false;
 const mirrorPosition=new T.Vector3(),mirrorDirection=new T.Vector3(),currentDirection=new T.Vector3();
 const dispose=()=>{
  if(disposed)return;
  disposed=true;shown=false;
  if(live)scene.remove(live.surface.mesh);
  for(const o of owned){o.dispose();released++}
  owned.clear();live=null;
 };
 let checks={spectrum:0,reflection:0,refraction:0,actualDraws:0};
 const cameraBuffer=new T.Vector2();
 const setSize=(b,renderer)=>{
  renderer.getDrawingBufferSize(cameraBuffer);
  const w=Math.max(2,Math.floor(cameraBuffer.x*.66)),h=Math.max(2,Math.floor(cameraBuffer.y*.66));
  if(w!==b.depth.width||h!==b.depth.height)b.depth.setSize(w,h);
  if(b.depth.width!==w||b.depth.height!==h)mirrorReady=false;
  const scale=b.reflection.scale;
  const mw=Math.max(1,Math.floor(w*scale)),mh=Math.max(1,Math.floor(h*scale));
  if(b.reflection.target.width!==mw||b.reflection.target.height!==mh){b.reflection.setSize(w,h);mirrorReady=false;}
 };
 function init(r){
  const gl=r.getContext();
  if(!gl.getExtension('EXT_color_buffer_float')||gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)<16||
     gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)<10)throw Error('required WebGL2 floating targets / texture slots unavailable');
  const [cx,cz]=profile.origin;
  const shore=bakeShoreMap((x,z)=>terrain(x+cx,z+cz),profile.extent,profile.size);
  for(const o of [shore.texture,shore.travel,shore.surf])own(o);
  const sky=new SkySystem(r),atmos=sky.atmosphere;
  for(const o of [sky.cubeRT,sky.cubePass.material,sky.background.geometry,sky.background.material,
   atmos.transRT,atmos.msRT,atmos.skyRT,atmos.transPass.material,atmos.msPass.material,atmos.skyPass.material])own(o);
  const floatShadow=new FloaterShadow(64);own(floatShadow.target);own(floatShadow.material);floatShadow.clear(r);
  const foam=own(bakeWaterTextures(r)).foam;
  const sim=new OceanSim(r,{...defaultOceanParams(),waveScale:profile.waveScale,windSpeed:profile.wind,
    choppiness:profile.chop,swellDirection:profile.swellDir,swellScale:profile.swell});
  for(const o of [sim.h0RT,sim.ping,sim.pong,...sim.out.flat(),sim.initMat,sim.evolveMat,sim.fftMat,sim.assembleMat])own(o);
  const surface=new OceanSurface(sim,shore,sky,floatShadow.uniforms),u=surface.uniforms;
  own(surface.material);for(const g of surface.grids)own(g);
  tune(surface.material,waterUniforms,profile);
  u.uFoamTex.value=foam;u.uShoreWave.value.set(...profile.shoreWave);u.uFoam.value.set(...profile.foam);
  u.uAbsorption.value.set(...profile.absorption);u.uScatterColor.value.setRGB(...profile.scatter);u.uGlint.value=profile.glint;
  u.uOptics.value.set(.035,.052,.042,.0013);
  u.uShadowMap.value=floatShadow.uniforms.uFloatShadow.value;
  u.uShadowMatrix.value.makeTranslation(-1000000,-1000000,0);
  const depth=own(new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,generateMipmaps:false,
   depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)}));
  const reflection=new PlanarReflection(0,profile.level??0);own(reflection.target);
  reflection.scale=.64;
  u.uSceneColor.value=depth.texture;u.uSceneDepth.value=depth.depthTexture;
  u.uReflection.value=reflection.target.texture;u.uReflMatrix.value=reflection.textureMatrix;
  const mesh=surface.mesh;
  mesh.name='Live Ultra-Water · '+profile.id;
  mesh.renderOrder=200;mesh.visible=false;scene.add(mesh);
  return {sim,depth,reflection,sky,surface,shore};
 }
 function draw(renderer,camera,eligible,objects){
  shown=false;
  if(!eligible||disabled||disposed){if(live)live.surface.mesh.visible=false;return false}
  if(renderer.getRenderTarget()!==null)return false;
  const saved=captureState(renderer),hidden=[],shadowAuto=renderer.shadowMap.autoUpdate;
  const mute=o=>{if(o){hidden.push([o,o.visible]);o.visible=false}};
  let prepared=false,wakeRestore=null;
  const opticalColor=objects.opticalColor,oldOptical=opticalColor?.value;
  try{
   renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
   if(!live)live=init(renderer);
   const b=live,u=b.surface.uniforms,{quality,reduced,weather}=eligible;
   setSize(b,renderer);
   const light=lightDirection??sun.position;
   const theta=Math.atan2(light.x,light.z)*180/Math.PI;
   const elevation=Math.asin(T.MathUtils.clamp(light.y/light.length(),-1,1))*180/Math.PI;
   const key=[weather,theta,elevation].join('/');
   if(key!==lastWeather){
    Object.assign(b.sky.params,{azimuth:theta,elevation,cloudCoverage:weather===2?.79:weather>=3?.84:.32,
      turbidity:weather>=2?4:2,sunIntensity:weather===1?7.4:weather>=2?4.4:7.7});
    b.sky.update();lastWeather=key;
   }
   const t=reduced?0:waterUniforms.gulfTime.value;
   if(lastTime!==t){
    const desired=((t%300)+300)%300;
    b.sim.update((desired-b.sim.time+300)%300);lastTime=t;checks.spectrum++;
   }
   b.surface.update(camera,b.sim.time);
   u.uResolution.value.copy(cameraBuffer);u.uCamSide.value=-1;
   u.uHarborInvViewProjection.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
   u.uOptics.value.w=weather===2?.0052:weather>=3?.0044:weather===1?.0019:.00115;
   const wakes=(Array.isArray(objects.wake)?objects.wake:[objects.wake]).filter(Boolean);
   mute(objects.classic);mute(objects.outer);mute(objects.flakes);for(const w of wakes)mute(w);mute(b.surface.mesh);
   // Polar signs/craft remain visible to original gameplay but no optical pass
   // identifies or duplicates only one of the two boats for the player.
   for(const o of objects.excludeOptical??[])mute(o);
   if(opticalColor)opticalColor.value=1;
   camera.getWorldDirection(currentDirection);mirrorSequence++;
   if(!mirrorReady||mirrorSequence%(quality==='high'?2:3)===0||mirrorPosition.distanceToSquared(camera.position)>.64||mirrorDirection.dot(currentDirection)<.9986){
    b.reflection.render(renderer,scene,camera);checks.reflection++;mirrorReady=true;
    mirrorPosition.copy(camera.position);mirrorDirection.copy(currentDirection);
   }
   renderer.setRenderTarget(b.depth);renderer.setClearColor(0,0);renderer.clear(true,true,false);
   renderer.render(scene,camera);checks.refraction++;
   prepared=true;
   last={grade:quality,phase:t,coastExtent:profile.extent,shoreCells:profile.size,source:'real gameplay terrain',
     primaryDisplacement:b.sim.displacement.length,reflection:true,depthRefraction:true,shoreBreaking:true,trail:waterUniforms.trailCount.value};
  }catch(e){disabled=String(e?.message??e);dispose();console.warn('Live water off; original sea remains.',disabled);}
  finally{
   if(opticalColor)opticalColor.value=oldOptical;
   for(const [o,v] of hidden)o.visible=v;
   renderer.shadowMap.autoUpdate=shadowAuto;restoreState(renderer,saved);
  }
  if(!prepared)return false;
  const old=objects.outer?.visible,oldClassic=objects.classic?.visible;
  if(objects.outer)objects.outer.visible=false;
  if(objects.classic)objects.classic.visible=false;
  live.surface.mesh.visible=true;
  try{
   const wakes=(Array.isArray(objects.wake)?objects.wake:[objects.wake]).filter(w=>w?.visible&&w.count>0);
   wakeRestore=[];
   if(objects.fitWake!==false)for(const wake of wakes){
    live.wakeMaterials??=new Map();
    const orig=wake.material;
    if(!live.wakeMaterials.has(orig))live.wakeMaterials.set(orig,own(wakeFollowingSea(orig,live.surface.uniforms)));
    const tuned=live.wakeMaterials.get(orig);
    if(orig.isMeshBasicMaterial){tuned.opacity=orig.opacity;if(tuned.map!==orig.map){tuned.map=orig.map;tuned.needsUpdate=true;}}
    wakeRestore.push([wake,orig]);wake.material=tuned;
   }
   last.originalWakeInstances=wakes.reduce((n,w)=>n+w.count,0);
   last.wakeFollowsActualSurface=!!wakeRestore.length;
   last.opticalExclusions=objects.excludeOptical?.length??0;
   renderer.render(scene,camera);shown=true;checks.actualDraws++;return true;
  }finally{
   for(const [wake,material] of wakeRestore||[])wake.material=material;
   live.surface.mesh.visible=false;
   if(objects.outer)objects.outer.visible=old;
   if(objects.classic)objects.classic.visible=oldClassic;
  }
 }
 return {draw,dispose,release:()=>{shown=false;lastTime=null;mirrorReady=false;},stats:()=>({shown,disabled,disposed,resources:owned.size,released,...last,checks:{...checks}})};
}
