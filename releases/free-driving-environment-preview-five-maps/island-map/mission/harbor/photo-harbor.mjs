import {makeDetailTextures} from '../../render/cinematic.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import {prepareMirror} from '../../outer-optics.mjs';
import {decorateCranes} from './cranes.mjs';
import {splitOpticalIndex} from './port-index.mjs';
import portSource from './quay-near-pbr.glb';
import sandImage from './sand-diff.jpg';
import sandNormal from './sand-normal.jpg';

import {moment,considerPort,considerOptics,visualDepth} from './site.mjs';
const fmt=(m)=> new T.Color(m);
const metrics=renderer=>{const {calls,triangles}=renderer.info.render;return {calls,triangles}};
const dimensions=(width,aspect)=>[width,Math.max(126,Math.min(256,Math.round(width/Math.max(.45,aspect))))];
function wetMaterial(mat,shared){
 if(!mat?.isMeshStandardMaterial)return;
 const prev=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
 mat.onBeforeCompile=function(sh,r){
  prev.call(this,sh,r);
  sh.uniforms.harborShadowMap=shared.portShadowMap;
  sh.uniforms.harborSunVP=shared.portSunVP;
  sh.uniforms.harborTime=shared.gulfTime;
  sh.vertexShader='varying vec3 quayWorld;\n'+sh.vertexShader.replace('#include <project_vertex>',`
   vec4 quayLocal=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   quayLocal=instanceMatrix*quayLocal;
   #endif
   quayWorld=(modelMatrix*quayLocal).xyz;
   #include <project_vertex>`);
  sh.fragmentShader=`
   uniform sampler2D harborShadowMap;
   uniform mat4 harborSunVP;
   uniform float harborTime;
   varying vec3 quayWorld;
   float quayShadow(){
    vec4 q=harborSunVP*vec4(quayWorld,1.);
    vec3 p=q.xyz/max(abs(q.w),.001)*.5+.5;
    if(min(min(p.x,p.y),min(1.-p.x,1.-p.y))<.003)return 1.;
    vec2 stepUV=vec2(.00052);
    float a=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
     a+=step(p.z-.0019,texture2D(harborShadowMap,p.xy+stepUV*vec2(float(i),float(j))).r);
    }
    return .47+.53*(a/9.);
   }
  `+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float tidemix=1.-smoothstep(.03,.62,quayWorld.y+.095*sin(.81*quayWorld.x)+.045*sin(3.6*quayWorld.z+quayWorld.x));
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.67,.60),tidemix*.69);
   if(quayWorld.y<-.10) {
    float p=1.-smoothstep(.04,.24,abs(sin(quayWorld.x*4.1+.21*sin(quayWorld.z*2.7+harborTime*.92))+sin(quayWorld.z*3.2-harborTime*.64)));
    diffuseColor.rgb*=1.+p*(1.-smoothstep(.55,3.1,-quayWorld.y))*.32;
   }`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=1.-tidemix*.24;')
   .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=quayShadow();reflectedLight.directSpecular*=quayShadow();');
 };
 mat.customProgramCacheKey=()=>cache+'|r32 port shadow wet band';
 mat.needsUpdate=true;
}
async function loaded(terrain,shared){
 const loader=new GLTFLoader(),textures=new T.TextureLoader();
 const [q,color,normal]=await Promise.all([loader.parseAsync(embeddedBytes(portSource),''),
  textures.loadAsync(sandImage),textures.loadAsync(sandNormal)]);
 color.colorSpace=T.SRGBColorSpace;normal.colorSpace=T.NoColorSpace;
 for(const t of [color,normal]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}
 const root=new T.Group();root.name='R32 actual independent-quay PBR objects';
 root.position.set(750,0,430);
 root.add(q.scene);const temporary=new T.Group();temporary.name='original photo cranes – geometry fallback';root.add(temporary);decorateCranes(temporary);
 const done=new Set();root.traverse(o=>{
  if(!o.isMesh)return;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!done.has(m)){done.add(m);wetMaterial(m,shared);}
  }
 });
 const floorMesh=new T.PlaneGeometry(126,81,63,40);floorMesh.rotateX(-Math.PI/2);floorMesh.translate(749,0,452);
 const p=floorMesh.attributes.position,uv=floorMesh.attributes.uv;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);p.setY(i,visualDepth(x,z,terrain));uv.setXY(i,x*.22,z*.22);
 }
 floorMesh.computeVertexNormals();
 const sand=new T.MeshStandardMaterial({color:fmt(0xc4c3a6),map:color,normalMap:normal,roughness:.86,normalScale:new T.Vector2(.58,.58)});
 const cinemaSand=makeDetailTextures("sand");cinemaSand.normal.dispose();
 sand.roughnessMap=cinemaSand.orm;sand.aoMap=cinemaSand.orm;sand.aoMapIntensity=.24;
 wetMaterial(sand,shared);
 const floor=new T.Mesh(floorMesh,sand);floor.name='local optical sand from actual photographed texture';floor.frustumCulled=false;
 return {root,floor}
}

export function buildPort(scene,U,terrain,sun,ambient,budgetMode='both'){
 const local=new T.Scene();
 const localSun=new T.DirectionalLight(0xffffff,2),localAmbient=new T.HemisphereLight(0xffffff,0x808080,1);
 local.add(localSun,localAmbient,localSun.target);
 const fittedCraneMirror=new T.Group();fittedCraneMirror.name='authentic cranes, photomode mirror only';fittedCraneMirror.visible=false;local.add(fittedCraneMirror);
 let craneRig=null,hasFittedCrane=false;
 const selectCraneFallback=()=>{
  for(const container of [loadedRoot,depthShore,reflectedShore]){
   const legacy=container?.getObjectByName('original photo cranes – geometry fallback');if(legacy&&hasFittedCrane)legacy.visible=false;
  }
 };
 const midnight=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1,T.RGBAFormat);midnight.needsUpdate=true;
 const blankDepth=new T.DepthTexture(1,1,T.UnsignedIntType);
 const clip=new T.PerspectiveCamera(),eye=new T.Vector3(),look=new T.Vector3(),lastEye=new T.Vector3(),lastLook=new T.Vector3();
 const view=new T.Vector4(), sc=new T.Vector4(), clear=new T.Color(), targetSize=new T.Vector2();
 let base=null,loadedRoot=null,depthShore=null,reflectedShore=null,depthFloor=null,craft=[],models=[],readyState='dormant',loadedTask=null,shown=false,tryWater=false;
 let refraction=null,reflection=null,onFrame=0,hasMirror=false,history=null,allocation=0,releases=0,lastParts=null;
 Object.assign(U,{
  portShadowMap:{value:U.shadowTex.value},portSunVP:{value:new T.Matrix4()},
  harborColor:{value:midnight},harborDepth:{value:blankDepth},harborMirror:{value:midnight},
  harborPV:{value:new T.Matrix4()},harborInvProj:{value:new T.Matrix4()},harborCam:{value:new T.Matrix4()},harborMirrorPV:{value:new T.Matrix4()},
  harborSize:{value:new T.Vector2(1,1)},harborMirrorSize:{value:new T.Vector2(1,1)},harborEnabled:{value:0},harborMirrorOn:{value:0}
 });
 const filter=(visible,refract)=>{
  const sub=visible.clone(true);sub.updateMatrixWorld(true);
  sub.traverse(o=>{
   if(!o.isMesh)return;
   // Only the two original truss cranes are instanced. Their minimum Y is 2.97.
   if(o.isInstancedMesh){o.visible=!refract;return;}
   const shape=splitOpticalIndex(o.geometry,o.matrixWorld,refract);
   if(shape)o.geometry=shape;
   else o.visible=false;
  });
  return sub;
 };
 function start(enabled){
  if(!enabled||loadedTask)return loadedTask;
  readyState='loading';
  loadedTask=loaded(terrain,U).then(a=>{
   loadedRoot=a.root;loadedRoot.visible=false;scene.add(loadedRoot);
   depthShore=filter(loadedRoot,true);reflectedShore=filter(loadedRoot,false);depthFloor=a.floor;
   local.add(depthShore,reflectedShore,depthFloor);selectCraneFallback();
   readyState='ready';return true;
  },e=>{readyState='fallback';console.warn('港区细节资源未可用，继续使用原码头',e);return false});
  return loadedTask;
 }
 function bind(shore,boats){
  base=shore?.model||null;craft=boats;craneRig=shore?.rig||null;
  craneRig?.ready.then(ok=>{
   if(!ok)return;
   hasFittedCrane=true;fittedCraneMirror.clear();
   // Same world transforms, vertices, atmosphere and paint as the visible pair.
   for(const {mesh}of craneRig.parts())fittedCraneMirror.add(mesh.clone());
   selectCraneFallback();history=null;
  });
  // Clone only the two local watercraft, never people, forest, full land or air assets.
  models=craft.map(b=>{
   const c=b.clone(true);c.matrixAutoUpdate=false;c.visible=false;
   local.add(c);return c;
  });
 }
 function release(){
  if(refraction){refraction.dispose();releases++;refraction=null;}
  if(reflection){reflection.dispose();releases++;reflection=null;}
  U.harborColor.value=midnight;U.harborDepth.value=blankDepth;U.harborMirror.value=midnight;
  U.harborEnabled.value=0;U.harborMirrorOn.value=0;history=null;lastParts=null;hasMirror=false;
 }
 function select(state,cam,grade,classic,reduce,enabled){
  const portStage=state.stage==='paused'?state.resumeAs:state.stage;
  start(enabled&&grade!=='low'&&!classic&&!reduce);
  shown=!!(loadedRoot&&base&&considerPort(portStage,cam.position,grade,classic,reduce,enabled));
  tryWater=considerOptics(portStage,cam.position,shown)&&state.player.kind===5&&budgetMode!=='shore';
  if(base)base.visible=!shown;craneRig?.select(shown);
  if(loadedRoot)loadedRoot.visible=shown;
  if(!tryWater)release();
  if(shown){
   U.portShadowMap.value=U.shadowTex.value;
   if(U.sunVP.value?.isMatrix4)U.portSunVP.value.copy(U.sunVP.value);
  }
  return {shown,optical:tryWater};
 }
 function target(w,h,depth,renderer){
  const tex=new T.WebGLRenderTarget(w,h,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
   format:T.RGBAFormat,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  tex.texture.name=depth?'local true shallow bottom and berth color':'local physically shaded quay planar reflection';
  if(depth){tex.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);tex.depthTexture.minFilter=tex.depthTexture.magFilter=T.NearestFilter;}
  allocation++;return tex;
 }
 function draw(renderer,cam,t){
  if(!tryWater||renderer.getRenderTarget()!=null){if(!tryWater)release();return;}
  renderer.getDrawingBufferSize(targetSize);
  U.harborSize.value.copy(targetSize);
  cam.updateMatrixWorld(true);eye.setFromMatrixPosition(cam.matrixWorld);cam.getWorldDirection(look);
  const w=U.evening.value+U.mist.value*2+U.rain.value*4;
  const sig=history;
  if(sig&&sig.w===w&&t>=sig.t&&t-sig.t<.044&&lastEye.distanceToSquared(eye)<.014&&lastLook.distanceToSquared(look)<.00014&&sig.aspect===cam.aspect)return;
  U.portShadowMap.value=U.shadowTex.value;
  if(U.sunVP.value?.isMatrix4)U.portSunVP.value.copy(U.sunVP.value);
  if(sun){localSun.color.copy(sun.color);localSun.position.copy(sun.position);localSun.intensity=sun.intensity;}
  if(ambient){localAmbient.color.copy(ambient.color);localAmbient.groundColor.copy(ambient.groundColor);localAmbient.intensity=ambient.intensity;}
  for(let i=0;i<models.length;i++){
   const ship=craft[i],copy=models[i];
   copy.visible=ship.visible&&moment(ship.position)<46;
   if(copy.visible){ship.updateWorldMatrix(true,false);copy.matrix.copy(ship.matrixWorld);copy.matrixWorldNeedsUpdate=true;}
  }
  const [ow,oh]=dimensions(352,cam.aspect),[mw,mh]=dimensions(384,cam.aspect);
  if(!refraction){refraction=target(ow,oh,true,renderer);}else if(refraction.width!==ow||refraction.height!==oh)refraction.setSize(ow,oh);
  if(budgetMode==='both'){if(!reflection)reflection=target(mw,mh,false,renderer);else if(reflection.width!==mw||reflection.height!==mh)reflection.setSize(mw,mh);}
  U.harborPV.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  U.harborInvProj.value.copy(cam.projectionMatrixInverse);U.harborCam.value.copy(cam.matrixWorld);
  U.harborMirrorOn.value=0;hasMirror=false;
  const alpha=renderer.getClearAlpha(),auto=renderer.autoClear,scissorOn=renderer.getScissorTest();
  renderer.getClearColor(clear);renderer.getViewport(view);renderer.getScissor(sc);
  try{
   renderer.autoClear=false;renderer.setClearColor(0,0);
   depthShore.visible=true;reflectedShore.visible=false;depthFloor.visible=true;fittedCraneMirror.visible=false;
   renderer.setRenderTarget(refraction);renderer.setScissorTest(false);renderer.state.buffers.depth.setMask(true);renderer.clear(true,true,false);renderer.render(local,cam);
   const depth=metrics(renderer);let mirror=null;
   if(reflection&&prepareMirror(cam,clip,U.harborMirrorPV.value,0)){
    depthShore.visible=false;reflectedShore.visible=true;depthFloor.visible=false;fittedCraneMirror.visible=hasFittedCrane;
    renderer.setRenderTarget(reflection);renderer.setScissorTest(false);renderer.state.buffers.depth.setMask(true);renderer.clear(true,true,false);renderer.render(local,clip);
    mirror=metrics(renderer);U.harborMirror.value=reflection.texture;U.harborMirrorOn.value=1;
    U.harborMirrorSize.value.set(mw,mh);hasMirror=true;
   }
   U.harborDepth.value=refraction.depthTexture;U.harborColor.value=refraction.texture;
   lastParts={depth,mirror};U.harborEnabled.value=1;onFrame++;
   history={t,w,aspect:cam.aspect};lastEye.copy(eye);lastLook.copy(look);
  }finally{
   fittedCraneMirror.visible=false;renderer.setRenderTarget(null);renderer.setViewport(view);renderer.setScissor(sc);renderer.setScissorTest(scissorOn);
   renderer.autoClear=auto;renderer.setClearColor(clear,alpha);
  }
 }
 return {bind,start,select,draw,release,stats:()=>({readyState,shown,tryWater,budgetMode,fittedCraneReflection:hasMirror&&hasFittedCrane?fittedCraneMirror.children.length:0,sourcePasses:refraction?1+Number(hasMirror):0,frames:onFrame,
  targets:refraction?[refraction.width,refraction.height,...(reflection?[reflection.width,reflection.height]:[])]:null,
  geometry:lastParts,allocation,releases})};
}
