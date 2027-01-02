import {cinematicOutput,makePlanarWater,PLANAR_GLSL,FOG_VOLUME_GLSL} from '../../render/cinematic.mjs';
import {CONTACT56,REEF_SUN56} from './reef-cast-water-r56.mjs'
import * as T from 'three'
import {bedAt} from './routes.mjs'
import {buildLiveOuterBay,WHITE_REEF_LIVE,useLiveBay} from '../../live-outer-bay.mjs'
import {buildReefHeightField,STEP,MIN,SPAN} from './reef-height.mjs'
import {makeReefMarkerAtlas63,REEF_MARKER_ATLAS63,reefLighthouses63} from './marker-contact-r63.mjs'
import contacts63 from './water-contact-r63.glsl'
import common from './noise.glsl'
import colors from './sky-colors.glsl'
import {surfaceGrain} from './surface-grain.mjs'
import skyShader from './sky.glsl'
import waterShader from './water.glsl'
import littoralShader from './littoral-world.glsl'
const vertexShader='varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function field(){
 const {data,width,height,x,s}=buildReefHeightField();
 const tex=new T.DataTexture(data,width,height,T.RGBAFormat,T.UnsignedByteType);
 tex.needsUpdate=true;tex.colorSpace=T.NoColorSpace;
 return {heightfield:{value:tex},reefGrid:{value:new T.Vector4(x,s,width,height)},reefEncoding:{value:new T.Vector3(STEP,MIN,SPAN)}}
}
export function environment(scene){
 const sun=new T.Vector3(...REEF_SUN56).normalize(),u={light:{value:sun},clock:{value:0},mist:{value:0},...field()};
 const sky=new T.Mesh(new T.SphereGeometry(1400,38,22),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader,fragmentShader:cinematicOutput(common+colors+skyShader)}));
 sky.renderOrder=-100;scene.add(sky);
 const sea={...u,surfaceGrain:{value:surfaceGrain()},reefDetail:{value:1},outerReefRock:{value:null},outerReefBounds56:{value:new T.Vector4(CONTACT56.left,CONTACT56.near,1/(CONTACT56.dx*CONTACT56.width),1/(CONTACT56.dx*CONTACT56.height))}};
 const b63=REEF_MARKER_ATLAS63, a63=new T.DataTexture(makeReefMarkerAtlas63(),b63.width,b63.height,T.RGBAFormat,T.UnsignedByteType);
 a63.name='White Reef real moored marker contacts';a63.colorSpace=T.NoColorSpace;a63.needsUpdate=true;
 Object.assign(sea,{markerContacts63:{value:a63},markerGrid63:{value:new T.Vector4(b63.left,b63.near,1/b63.step,b63.reach*2)},
  markerPixels63:{value:new T.Vector2(b63.width,b63.height)},lagoonContactsActive63:{value:0},
  lighthouse63:{value:reefLighthouses63.map(({x,s,r,y})=>new T.Vector4(x,s,r,y))}});
 const water=new T.Mesh(new T.PlaneGeometry(2000,2000).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:sea,vertexShader,fragmentShader:cinematicOutput(PLANAR_GLSL+FOG_VOLUME_GLSL+common+colors+contacts63+littoralShader+waterShader)}));
 water.position.y=.0;scene.add(water);
 const s=new T.HemisphereLight(0xdafaff,0xe4c9b4,1.71),k=new T.DirectionalLight(0xffeedc,2.15);scene.add(s,k,k.target);
 k.castShadow=true;k.shadow.mapSize.set(1024,1024);Object.assign(k.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:.1,far:140});
 k.shadow.normalBias=.02;k.shadow.bias=-.00015;
 const fog=scene.fog=new T.FogExp2(0xc5ecf1,.0031);
 // Model and original reefWake remain untouched/independently rendered. The FFT
 // stays close to the existing waterline at the occupied hull, not in physics.
 const liveInput={gulfTime:{value:0},gulfBoat:{value:new T.Vector4()},trailCount:{value:0},
  trailPath:{value:Array.from({length:24},()=>new T.Vector4())},
  wakeData:{value:Array.from({length:24},()=>new T.Vector2())},gulfStern:{value:new T.Vector2(.74,.36)}};
 const planar=makePlanarWater(scene,{uniforms:sea,waters:[water]});
 const live=buildLiveOuterBay(scene,(x,z)=>bedAt(x,-z),k,liveInput,WHITE_REEF_LIVE,sun);
 const legacy=new URLSearchParams(globalThis.location?.search||'').get('reefLiveWater')==='legacy';
 let reefView=null;
 const paint=(camera,p,t,mist,quality,stage)=>{
  sea.lagoonContactsActive63.value=stage==='sea'?1:0;
  u.clock.value=t;u.mist.value=+mist;sea.reefDetail.value=quality==='low'?0:1;sky.position.copy(camera.position);
  k.target.position.set(p.x,0,p.z-8);k.position.copy(k.target.position).addScaledVector(sun,88);
  fog.color.setHex(mist?0xc7e1df:0xd1e9e8);fog.density=mist?.013:.0031;k.intensity=mist?1.2:2.15;
  reefView={quality,stage,kind:stage==='sea'?5:0,legacy,cameraY:camera.position.y,weather:mist?2:0};
  liveInput.gulfTime.value=t;liveInput.gulfBoat.value.set(p.x,p.z,0,1);
 };
 paint.setLittoral=fields=>Object.assign(sea,fields);
 paint.setLocalWaterContact=({data,bounds})=>{
  const tex=new T.DataTexture(data,bounds.width,bounds.height,T.RGBAFormat,T.UnsignedByteType);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
  sea.outerReefRock.value=tex;
 };
 paint.drawOcean=(renderer,camera,reduce,wake)=>{
  if(reefView&&useLiveBay(reefView)&&live.draw(renderer,camera,{quality:reefView.quality,reduced:reduce,weather:reefView.weather},{outer:water,wake}))return true;
  if(reefView&&!["air","apron"].includes(reefView.stage))planar.capture(renderer,camera,reefView.quality,Array.isArray(wake)?wake:[wake]);else planar.invalidate();
  return false;
 };
 paint.disposeOcean=()=>{planar.dispose();live.dispose();};paint.oceanAudit=()=>({...live.stats(),planar:planar.stats()});
 return paint;
}
