import * as T from 'three';

export const LIMIT=Object.freeze({width:384,draws:96,triangles:38000,radius:26,gate:[638,804,382,505],far:14});
export const smooth=(a,b,x)=>{const s=Math.min(1,Math.max(0,(x-a)/(b-a)));return s*s*(3-2*s)};
export function opticalScope(x,y,z){
 if(y<.24||y>LIMIT.far)return {valid:false,quay:0};
 const [x0,x1,z0,z1]=LIMIT.gate;
 const quay=smooth(x0,x0+19,x)*(1-smooth(x1-18,x1,x))*smooth(z0,z0+18,z)*(1-smooth(z1-18,z1,z));
 return {valid:true,quay};
}
// Lengyel's oblique near plane construction. Keep the original projection for
// projective texture lookup; modify only the proxy camera's raster depth.
export function prepareMirror(cam,mirror,project,planeY=-.045){
 const direction=cam.getWorldDirection(new T.Vector3());
 const pos=new T.Vector3().setFromMatrixPosition(cam.matrixWorld);
 const normal=new T.Vector3(0,1,0), planeP=new T.Vector3(0,planeY,0);
 mirror.position.set(pos.x,2*planeY-pos.y,pos.z);
 mirror.up.set(0,1,0).transformDirection(cam.matrixWorld).reflect(normal);
 mirror.lookAt(direction.reflect(normal).add(mirror.position));
 mirror.near=cam.near;mirror.far=cam.far;
 mirror.updateMatrixWorld();
 mirror.projectionMatrix.copy(cam.projectionMatrix);
 project.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,planeP).applyMatrix4(mirror.matrixWorldInverse);
 const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
 const p=mirror.projectionMatrix.elements;
 const q=new T.Vector4((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
 const den=clip.dot(q);
 if(!Number.isFinite(den)||Math.abs(den)<1e-5)return false;
 clip.multiplyScalar(2/den);
 p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1-.0009;p[14]=clip.w;
 mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
 return true;
}
const triangles=g=>(g.index?.count??g.attributes.position.count)/3;
const objectVisible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true};
function lightMaterial(source,simpleMap){
 let m=simpleMap.get(source);
 if(!m){
  m=new T.MeshLambertMaterial({color:source.color||0xffffff,map:source.map||null,emissive:source.emissive||0x000000,vertexColors:source.vertexColors,side:source.side,transparent:false});
  simpleMap.set(source,m);
 }
 if(source.color)m.color.copy(source.color);
 if(source.emissive)m.emissive.copy(source.emissive);
 return m;
}
const portMat=(U)=>new T.ShaderMaterial({
 uniforms:{evening:U.evening,mist:U.mist,rain:U.rain},
 side:T.DoubleSide,
 vertexShader:'attribute vec3 color;varying vec3 c,w;void main(){c=color;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
 fragmentShader:'uniform float evening,mist,rain;varying vec3 c,w;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));float l=abs(dot(n,normalize(vec3(.47,.89,-.42))));vec3 sky=vec3(.58,.68,.75);vec3 tint=sqrt(max(c,vec3(0.)))*mix(vec3(.60,.71,.80),vec3(1.06,1.00,.89),l);tint*=mix(vec3(1.),vec3(1.12,.82,.72),evening);tint=mix(tint,sky,clamp(distance(w,cameraPosition)*(.003+.007*mist),0.,.74));gl_FragColor=vec4(tint*(1.-.19*rain),1.);}'
});

export function wetMirror(U){
 const mirrorScene=new T.Scene(),cam=new T.PerspectiveCamera(),
  eye=new T.Vector3(),direction=new T.Vector3(),lastEye=new T.Vector3(Infinity,0,0),lastDir=new T.Vector3(Infinity,0,0),
  transform=new T.Matrix4(),fogColor=new T.Color();
 const hemi=new T.HemisphereLight(0xfff8e4,0x517788,1.65);
 const sun=new T.DirectionalLight(0xffe2b8,1.55);mirrorScene.add(hemi,sun);
 let objects=[],target=null,passes=0,usedTriangles=0,usedDraws=0,lastFrame=NaN,lastWeather='',lastAspect=0;
 const matPort=portMat(U), clear=new T.Color(), view=new T.Vector4(), scissor=new T.Vector4();
 const simpleMap=new Map(), lit=m=>lightMaterial(m,simpleMap);
 let allocations=0,releases=0,admitted={};
 const regional=(source,start,count)=>{
  const subset=new T.BufferGeometry();
  subset.setAttribute('position',source.attributes.position);
  subset.setAttribute('color',source.attributes.color);
  subset.setDrawRange(start,count);
  if(!source.boundingSphere)source.computeBoundingSphere();
  subset.boundingSphere=source.boundingSphere;
  return subset;
 };
 function bind(quay,craft){
  for(const o of objects)mirrorScene.remove(o.proxy);objects=[];
  const add=(source,dynamic,label,geometry=source.geometry,faces=triangles(geometry),sameMaterial=false)=>{
   if(source.isInstancedMesh||source.isSkinnedMesh||!source.isMesh)return;
   const use=sameMaterial?source.material:dynamic?(Array.isArray(source.material)?source.material.map(lit):lit(source.material)):matPort;
   const proxy=new T.Mesh(geometry,use);
   proxy.matrixAutoUpdate=false;proxy.name='wet optical overlay:'+label;
   mirrorScene.add(proxy);
   objects.push({source,proxy,dynamic,label,faces,drawCost:Array.isArray(use)?source.geometry.groups.length||1:1});
  };
  // Exact geometry in the visible quay render batch: country buildings, the HF
  // repair shop and the high bridge are outside this optical envelope.
  if(quay?.model)add(quay.model,false,'quay');
  for(const {label,mesh}of quay?.rig?.legacy||[])add(mesh,false,label);
  for(const root of craft)root?.traverse(n=>{if(n.isMesh)add(n,true,'hull')});
  const installed=objects;
  quay?.rig?.ready.then(ok=>{
   if(!ok||installed!==objects)return;
   const tail=objects.splice(objects.findIndex(x=>x.dynamic)<0?objects.length:objects.findIndex(x=>x.dynamic));
   for(const {label,mesh}of quay.rig.parts())add(mesh,false,label,mesh.geometry,triangles(mesh.geometry),true);
   objects.push(...tail);lastFrame=NaN;
  });
 }
 function clearTarget(){
  if(target){target.dispose();releases++;target=null;U.gulfMirror.value=null}
  lastFrame=NaN;U.gulfMirrorValid.value=0;usedTriangles=0;usedDraws=0;admitted={};
 }
 function draw(renderer,gameCam,active,grade,t){
  if(!active||grade==='low'){clearTarget();return;}
  if(!gameCam.isPerspectiveCamera||renderer.getRenderTarget()!=null){clearTarget();return;}
  gameCam.updateMatrixWorld();
  eye.setFromMatrixPosition(gameCam.matrixWorld);gameCam.getWorldDirection(direction);
  const scope=opticalScope(eye.x,eye.y,eye.z);
  if(!scope.valid||scope.quay<.003){clearTarget();return;}
  const weather=[U.evening.value,U.mist.value,U.rain.value].join(',');
  if(target&&weather===lastWeather&&Math.abs(gameCam.aspect-lastAspect)<.014&&
    t>=lastFrame&&(t-lastFrame)<.054&&lastEye.distanceToSquared(eye)<.035&&lastDir.distanceToSquared(direction)<.00026)return;
  let n=0,calls=0;admitted={};
  for(const o of objects){
   const show=o.dynamic?(objectVisible(o.source)&&
    o.source.getWorldPosition(fogColorVector).distanceToSquared(eye)<LIMIT.radius**2):
    scope.quay>.003&&objectVisible(o.source);
   o.proxy.visible=show&&n+o.faces<=LIMIT.triangles&&calls+o.drawCost<=LIMIT.draws;
   if(!o.proxy.visible)continue;
   o.source.updateWorldMatrix(true,false);
   o.proxy.matrix.copy(o.source.matrixWorld);o.proxy.matrixWorldNeedsUpdate=true;
   if(o.dynamic){
    if(Array.isArray(o.source.material))o.source.material.forEach(lit);else lit(o.source.material);
   }
   n+=o.faces;calls+=o.drawCost;admitted[o.label]=(admitted[o.label]||0)+o.faces;
  }
  usedTriangles=n;usedDraws=calls;
  if(!n||!prepareMirror(gameCam,cam,transform)){U.gulfMirrorValid.value=0;return;}
  const size=LIMIT.width,h=Math.min(256,Math.max(120,Math.round(size/gameCam.aspect)));
  if(!target){
   target=new T.WebGLRenderTarget(size,h,{depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
   allocations++;target.texture.name='isolated optical reflection';U.gulfMirror.value=target.texture;
  }else if(target.width!==size||target.height!==h)target.setSize(size,h);
  U.gulfMirrorVP.value.copy(transform);
  U.gulfMirrorWeight.value=.63+.37*scope.quay;
  sun.position.copy(U.light.value).multiplyScalar(11);sun.color.copy(U.sunc.value);
  fogColor.copy(U.horizon.value);hemi.groundColor.copy(fogColor).multiplyScalar(.61);
  const alpha=renderer.getClearAlpha(),auto=renderer.autoClear,scissorOn=renderer.getScissorTest();
  const info=renderer.info.autoReset;
  renderer.getClearColor(clear);renderer.getViewport(view);renderer.getScissor(scissor);
  try{
   renderer.autoClear=false;
   renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.setClearColor(0,0);
   renderer.state.buffers.depth.setMask(true);renderer.clear(true,true,false);
   renderer.render(mirrorScene,cam);passes++;
   lastFrame=t;lastWeather=weather;lastAspect=gameCam.aspect;lastEye.copy(eye);lastDir.copy(direction);
   U.gulfMirrorValid.value=1;
  }finally{
   renderer.setRenderTarget(null);renderer.setViewport(view);renderer.setScissor(scissor);renderer.setScissorTest(scissorOn);
   renderer.autoClear=auto;renderer.setClearColor(clear,alpha);renderer.info.autoReset=info;
  }
 }
 function pixels(renderer){
  if(!target||!U.gulfMirrorValid.value)return null;
  const mask=new Uint8Array(target.width*target.height*4);
  renderer.readRenderTargetPixels(target,0,0,target.width,target.height,mask);
  const c=document.createElement('canvas');c.width=target.width;c.height=target.height;
  const cx=c.getContext('2d'),image=cx.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++){
   const stride=4*c.width;
   let at=(c.height-y-1)*stride;
   image.data.set(mask.subarray(at,at+stride),y*stride);
  }
  cx.putImageData(image,0,0);
  return c.toDataURL();
 }
 return {bind,draw,pixels,release:clearTarget,stats:()=>({passes,allocations,releases,sourceDraws:usedDraws,sourceTriangles:usedTriangles,
  target:target?.width?[target.width,target.height]:null,valid:!!U.gulfMirrorValid.value,admitted:{...admitted}})};
}
const fogColorVector=new T.Vector3();
