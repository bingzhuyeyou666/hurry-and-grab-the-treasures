import {cinematicOutput,makePlanarWater,PLANAR_GLSL,FOG_VOLUME_GLSL} from '../../render/cinematic.mjs';
import * as T from 'three'
import {ridgeForeshoreHeight62} from './foreshore-r62.mjs'
import {buildLiveOuterBay,emptyLiveOceanInput,CLOUD_RIDGE_LIVE,useLiveBay} from '../../live-outer-bay.mjs'
import common from './noise.glsl'
import skyShader from './sky.glsl'
import waterShader from './water.glsl'
const vertexShader='varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
export function environment(scene){
 const sun=new T.Vector3(-.52,.265,-.82).normalize();
 const uniforms={light:{value:sun},clock:{value:0},mist:{value:0}};
 const sky=new T.Mesh(new T.SphereGeometry(1400,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms,vertexShader,fragmentShader:cinematicOutput(common+skyShader)}));
 scene.add(sky);sky.renderOrder=-100;
 const water=new T.Mesh(new T.PlaneGeometry(2400,2400).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:cinematicOutput(PLANAR_GLSL+FOG_VOLUME_GLSL+common+waterShader)}));
 scene.add(water);
 const hemi=new T.HemisphereLight(0xd8eaff,0xb49472,1.73);scene.add(hemi);
 const key=new T.DirectionalLight(0xffe1bc,2.18);scene.add(key,key.target);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:.1,far:170});
 key.shadow.bias=-.00028;key.shadow.normalBias=.025;key.shadow.radius=1.15;
 const fill=new T.DirectionalLight(0xaae0ff,1.1);fill.position.set(31,19,76);scene.add(fill);
 const fog=scene.fog=new T.FogExp2(0xedd5bd,.0042);
 const bed=(x,z)=>{const y=ridgeForeshoreHeight62(x,-z);return Number.isFinite(y)?y:-3.6};
 const planar=makePlanarWater(scene,{uniforms:uniforms,waters:[water]});
 const liveInput=emptyLiveOceanInput(),live=buildLiveOuterBay(scene,bed,key,liveInput,CLOUD_RIDGE_LIVE,sun);
 const legacy=new URLSearchParams(globalThis.location?.search||'').get('ridgeLiveWater')==='legacy';
 let state=null;
 const paint=(camera,position,t,mist,quality,stage)=>{
  state={stage,quality,cameraY:camera.position.y,weather:mist?2:0,legacy,kind:5};
  liveInput.gulfTime.value=t;liveInput.gulfBoat.value.set(position.x,position.z,0,1);
  uniforms.clock.value=t;uniforms.mist.value=+mist;
  hemi.intensity=mist?1.85:1.73;key.intensity=mist?1.15:2.18;
  fog.color.setHex(mist?0xd4e0e5:0xedd5bd);fog.density=mist?.011:.00395;
  sky.position.copy(camera.position);
  key.target.position.set(position.x,0,position.z-5);
  key.position.copy(key.target.position).addScaledVector(sun,92);key.position.y+=30
 }
 paint.drawOcean=(renderer,camera,reduce,wake)=>{
  if(state&&useLiveBay(state)&&live.draw(renderer,camera,{quality:state.quality,reduced:reduce,weather:state.weather},{outer:water,wake}))return true;
  if(state&&!["air","apron"].includes(state.stage))planar.capture(renderer,camera,state.quality,Array.isArray(wake)?wake:[wake]);else planar.invalidate();
  return false;
 };
 paint.disposeOcean=()=>{planar.dispose();live.dispose();};paint.oceanAudit=()=>({...live.stats(),planar:planar.stats()});
 return paint;
}

