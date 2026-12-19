import * as T from 'three'
import common from './noise.glsl'
import skyShader from './sky.glsl'
import waterShader from './water.glsl'
import waterContact from './water-contact.glsl'
import {contactBoxes,contactBounds,contactWidth,tidePostTops} from './water-contacts.mjs'
const vertexShader='varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
export function environment(scene){
 const sun=new T.Vector3(-.52,.265,-.82).normalize();
 const uniforms={light:{value:sun},clock:{value:0},mist:{value:0}};
 const sky=new T.Mesh(new T.SphereGeometry(1400,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms,vertexShader,fragmentShader:common+skyShader}));
 scene.add(sky);sky.renderOrder=-100;
 const waterUniforms={...uniforms,berthEdges:{value:contactBoxes().map(bounds=>new T.Vector4(...bounds))},
  shoreContactBounds:{value:new T.Vector4(...contactBounds)},shoreContactWidth:{value:contactWidth},tidePostTops:{value:new T.Vector2(...tidePostTops())}};
 const water=new T.Mesh(new T.PlaneGeometry(2400,2400).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:waterUniforms,vertexShader,fragmentShader:common+waterContact+'\n'+waterShader}));
 scene.add(water);
 const hemi=new T.HemisphereLight(0xd8eaff,0xb49472,1.73);scene.add(hemi);
 const key=new T.DirectionalLight(0xffe1bc,2.18);scene.add(key,key.target);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:.1,far:170});
 key.shadow.bias=-.00028;key.shadow.normalBias=.025;key.shadow.radius=1.15;
 const fill=new T.DirectionalLight(0xaae0ff,1.1);fill.position.set(31,19,76);scene.add(fill);
 const fog=scene.fog=new T.FogExp2(0xedd5bd,.0042);
 return (camera,position,t,mist)=>{
  uniforms.clock.value=t;uniforms.mist.value=+mist;
  hemi.intensity=mist?1.85:1.73;key.intensity=mist?1.15:2.18;
  fog.color.setHex(mist?0xd4e0e5:0xedd5bd);fog.density=mist?.011:.00395;
  sky.position.copy(camera.position);
  key.target.position.set(position.x,0,position.z-5);
  key.position.copy(key.target.position).addScaledVector(sun,92);key.position.y+=30
 }
}

