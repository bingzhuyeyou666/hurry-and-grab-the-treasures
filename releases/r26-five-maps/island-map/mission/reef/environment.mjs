import * as T from 'three'
import {buildReefHeightField,STEP,MIN,SPAN} from './reef-height.mjs'
import common from './noise.glsl'
import colors from './sky-colors.glsl'
import {surfaceGrain} from './surface-grain.mjs'
import skyShader from './sky.glsl'
import waterShader from './water.glsl'
const vertexShader='varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function field(){
 const {data,width,height,x,s}=buildReefHeightField();
 const tex=new T.DataTexture(data,width,height,T.RGBAFormat,T.UnsignedByteType);
 tex.needsUpdate=true;tex.colorSpace=T.NoColorSpace;
 return {heightfield:{value:tex},reefGrid:{value:new T.Vector4(x,s,width,height)},reefEncoding:{value:new T.Vector3(STEP,MIN,SPAN)}}
}
export function environment(scene){
 const sun=new T.Vector3(-.44,.61,-.54).normalize(),u={light:{value:sun},clock:{value:0},mist:{value:0},...field()};
 const sky=new T.Mesh(new T.SphereGeometry(1400,38,22),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader,fragmentShader:common+colors+skyShader}));
 sky.renderOrder=-100;scene.add(sky);
 const sea={...u,surfaceGrain:{value:surfaceGrain()},reefDetail:{value:1}};
 const water=new T.Mesh(new T.PlaneGeometry(2000,2000).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:sea,vertexShader,fragmentShader:common+colors+waterShader}));
 water.position.y=.0;scene.add(water);
 const s=new T.HemisphereLight(0xdafaff,0xe4c9b4,1.71),k=new T.DirectionalLight(0xffeedc,2.15);scene.add(s,k,k.target);
 k.castShadow=true;k.shadow.mapSize.set(1024,1024);Object.assign(k.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:.1,far:140});
 k.shadow.normalBias=.02;k.shadow.bias=-.00015;
 const fog=scene.fog=new T.FogExp2(0xc5ecf1,.0031);
 return (camera,p,t,mist,quality)=>{
  u.clock.value=t;u.mist.value=+mist;sea.reefDetail.value=quality==='low'?0:1;sky.position.copy(camera.position);
  k.target.position.set(p.x,0,p.z-8);k.position.copy(k.target.position).addScaledVector(sun,88);
  fog.color.setHex(mist?0xc7e1df:0xd1e9e8);fog.density=mist?.013:.0031;k.intensity=mist?1.2:2.15
 }
}
