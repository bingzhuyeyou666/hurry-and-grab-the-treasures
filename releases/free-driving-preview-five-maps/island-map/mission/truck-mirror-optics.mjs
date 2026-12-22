import * as T from 'three';
const PX={standard:[176,104],low:[128,76]};
const V=(...x)=>new T.Vector3(...x);
export function rearSampleDue(tick,last,spacing,unchanged){
 // Stationary driver must still see another vehicle or animated water move.
 // Bound old reflected pixels by three fixed simulation spacing intervals.
 const elapsed=tick-last;
 return elapsed<0||elapsed>=spacing*3||(!unchanged&&elapsed>=spacing);
}
export function reflectEye(eye,center,normal){
 const d=eye.clone().sub(center).dot(normal);
 return eye.clone().addScaledVector(normal,-2*d);
}
const planeC=V(),vR=V(),vUp=V(),vN=V(),offset=V(),direction=V();
export function mirrorFrustum(camera,{eye,center,right,up,normal,width,height,far=85}){
 // Real mirror rays extend from the reflected driver eye through the glass.
 // Plane-facing camera + a tight projection uses the whole small target.
 const d=offset.copy(eye).sub(center).dot(normal);
 if(!(d>.002&&width>.003&&height>.003))return false;
 const reflected=reflectEye(eye,center,normal);
 camera.position.copy(reflected);camera.up.copy(up);
 // Camera looking along +normal naturally has its right opposite the pane's
 // local X. That's why the physical material's UV is mirrored once below.
 camera.lookAt(direction.copy(reflected).add(normal));
 camera.near=d+.003;camera.far=far;
 const c=offset.copy(center).sub(reflected),cx=-c.dot(right),cy=c.dot(up),s=camera.near/d;
 camera.projectionMatrix.makePerspective((cx-width/2)*s,(cx+width/2)*s,(cy+height/2)*s,(cy-height/2)*s,camera.near,camera.far,T.WebGLCoordinateSystem);
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.updateMatrixWorld(true);
 return true
}
const alphaMirrorShader={
 vertexShader:`varying vec2 eyeUV;void main(){eyeUV=vec2(1.0-uv.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform sampler2D actualRearView;varying vec2 eyeUV;void main(){vec3 c=texture2D(actualRearView,eyeUV).rgb;gl_FragColor=vec4(c*.91+vec3(.018,.023,.025),1.0);#include <tonemapping_fragment>
#include <colorspace_fragment>
}`.replace(';#include',';\n#include')
};
function lensShape(w,h){
 // Convex corner-cut silhouette; the fitted asset uses the same aperture.
 const x=w/2,y=h/2,kx=x*.24,ky=y*.25;
 const corners=[[-x+kx,-y],[x-kx,-y],[x,-y+ky],[x,y-ky],[x-kx,y],[-x+kx,y],[-x,y-ky],[-x,-y+ky]];
 const p=[0,0,0],uv=[.5,.5],f=[];
 for(let i=0;i<8;i++){const [x,y]=corners[i];p.push(x,y,0);uv.push(.5+x/w,.5+y/h);f.push(0,i+1,(i+1)%8+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(f);g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}
const CAB=[-.443,1.86,-.230];
const dims={L:[.204,.111],R:[.180,.103]};
const staging={L:[-1.192,1.575,-1.010],R:[1.157,1.575,-1.010]};
const goal={L:[-.087,-.065,1],R:[.10,-.082,1]};
function mount(body,k,glass){
 const real=body.getObjectByName('MirrorPortal'+k);
 if(real){real.add(glass);return {mount:real,authored:true}}
 // Geometry/calibration trial only: a physical pane in the existing real
 // B01 mirror housings. Final B01R should provide dedicated matching locators.
 glass.position.fromArray(staging[k]);
 const normal=V(...CAB).sub(glass.position).normalize().add(V(...goal[k]).normalize()).normalize();
 glass.quaternion.setFromUnitVectors(V(0,0,1),normal);body.add(glass);body.updateMatrixWorld(true);
 if(k==='L')body.getObjectByName('door_driver_hinge')?.attach(glass);
 return {mount:glass,authored:false};
}
export function createTruckMirrors(body){
 const virtual=new T.PerspectiveCamera(44,1,.12,85),projected=V(),eye=V(),prev=V(),oldH=V(),newH=V();
 const viewport=new T.Vector4(),scissor=new T.Vector4(),worldQ=new T.Quaternion();
 const nodes={};
 let budgetSamples=0,lastTick=-Infinity,lastId=null,realQuality=null,enabled=false,cursor=0;
 for(const k of ['L','R']){
  const [w,h]=dims[k],t=new T.WebGLRenderTarget(...PX.low,{depthBuffer:true,stencilBuffer:false,generateMipmaps:false,
   type:T.UnsignedByteType,magFilter:T.LinearFilter,minFilter:T.LinearFilter,colorSpace:T.LinearSRGBColorSpace});
  const m=new T.ShaderMaterial({...alphaMirrorShader,uniforms:{actualRearView:{value:t.texture}},depthWrite:true,depthTest:true});
  const glass=new T.Mesh(lensShape(w,h),m);glass.name='Genuine reflected rear scene '+k;glass.visible=false;
  const loc=mount(body,k,glass);nodes[k]={k,w,h,t,m,glass,loc,ready:false,score:0,pose:null};
 }
 const output=()=>({enabled,textureSize:realQuality?PX[realQuality]:null,lastId,lastTick:Number.isFinite(lastTick)?lastTick:null,budgetSamples,
  active:Object.values(nodes).filter(n=>n.glass.visible).map(n=>({side:n.k,authored:n.loc.authored,pose:n.pose}))});
 const hide=()=>{for(const n of Object.values(nodes))n.glass.visible=false};
 function refresh(renderer,stage,camera,{on,tick,quality,forest,far=73}){
  const requested=quality==='low'?'low':'standard';
  if(!on){hide();enabled=false;lastTick=-Infinity;return}
  if(!enabled||requested!==realQuality){
   enabled=true;lastTick=-Infinity;
   if(requested!==realQuality)for(const n of Object.values(nodes)){n.t.setSize(...PX[requested]);n.ready=false}
   realQuality=requested;
  }
  eye.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldDirection(newH);
  body.updateMatrixWorld(true);
  const visible=[];
  for(const n of Object.values(nodes)){
   planeC.setFromMatrixPosition(n.glass.matrixWorld);
   if(offset.copy(planeC).sub(eye).dot(newH)<=.025){n.glass.visible=false;continue}
   projected.copy(planeC).project(camera);
   if(Math.abs(projected.x)>1.10||Math.abs(projected.y)>1.10){n.glass.visible=false;continue}
   n.score=Math.abs(projected.x)+Math.abs(projected.y)*.35;
   visible.push(n);n.glass.visible=n.ready
  }
  if(!visible.length)return;
  const ticks=requested==='low'?7:4;

  visible.sort((a,b)=>Number(a.ready)-Number(b.ready)||a.score-b.score);
  const n=visible[(visible.length>1&&visible.every(x=>x.ready))?(cursor++)%visible.length:0];
  const unchanged=n.ready&&visible.every(x=>x.ready)&&prev.distanceToSquared(eye)<.00000625&&oldH.dot(newH)>.9999988;
  if(!rearSampleDue(tick,lastTick,ticks,unchanged))return;
  planeC.setFromMatrixPosition(n.glass.matrixWorld);n.glass.getWorldQuaternion(worldQ);
  vR.set(1,0,0).applyQuaternion(worldQ);vUp.set(0,1,0).applyQuaternion(worldQ);vN.set(0,0,1).applyQuaternion(worldQ);
  const scale=n.glass.matrixWorld.elements;
  const w=n.w*Math.hypot(scale[0],scale[1],scale[2]),h=n.h*Math.hypot(scale[4],scale[5],scale[6]);
  if(!mirrorFrustum(virtual,{eye,center:planeC,right:vR,up:vUp,normal:vN,width:w,height:h,far}))return;
  const target=renderer.getRenderTarget(),oldShadow=renderer.shadowMap.autoUpdate,oldXR=renderer.xr.enabled,oldSC=renderer.getScissorTest(),oldClear=renderer.autoClear;
  renderer.getViewport(viewport);renderer.getScissor(scissor);
  hide();renderer.shadowMap.autoUpdate=false;renderer.xr.enabled=false;renderer.autoClear=false;
  try{
   renderer.setRenderTarget(n.t);renderer.setScissorTest(false);
   renderer.clear(true,true,false);
   forest?.(virtual);renderer.render(stage,virtual);n.ready=true;
   n.pose={eye:virtual.position.toArray(),glass:planeC.toArray(),originalEye:eye.toArray(),clip:virtual.near,look:vN.toArray()};
   lastTick=tick;lastId=n.k;budgetSamples++;prev.copy(eye);oldH.copy(newH)
  }finally{
   renderer.setRenderTarget(target);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(oldSC);
   renderer.shadowMap.autoUpdate=oldShadow;renderer.xr.enabled=oldXR;renderer.autoClear=oldClear;
   forest?.(camera);
   for(const i of visible)i.glass.visible=i.ready;
  }
 }
 return {refresh,stats:output,hide}
}
