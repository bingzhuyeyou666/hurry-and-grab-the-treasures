import {cinematicOutput,makePlanarWater,PLANAR_GLSL,FOG_VOLUME_GLSL} from '../../render/cinematic.mjs';
import * as T from 'three'
import {meshHeight} from './terrain-data.mjs'
import {buildLiveOuterBay,emptyLiveOceanInput,POLAR_LANTERN_LIVE,useLiveBay} from '../../live-outer-bay.mjs'
import fjordWaterLight from './fjord-water-light-r64.glsl'
import {BANK_OPTICS_R64,packFjordBankOptics} from './fjord-bank-optics-r64.mjs'
const V=T.Vector3
const vertex='varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const skygl=`
varying vec3 vP;
uniform float quiet,opticalColor;
float hash(vec2 v){return fract(sin(dot(v,vec2(41.71,117.21)))*23619.291);}
void main(){
 vec3 d=normalize(vP);
 float h=max(d.y,0.);
 vec3 c=mix(vec3(.135,.268,.37),vec3(.021,.032,.121),pow(h,.40));
 float t=atan(d.z,d.x);
 vec2 g=vec2(t*88.,asin(d.y)*91.);
 vec2 cell=floor(g),uv=fract(g)-vec2(.5);
 float star=step(.979,hash(cell))*(1.-smoothstep(.019,.125,length(uv)))*smoothstep(.012,.24,h);
 c+=star*vec3(.51,.67,.88);
 float bias=sin(t*2.5)*.15+.235+.024*sin(t*6.);
 float fold=sin(t*24.)*.019+sin(t*31.)*.014;
 float b1=exp(-pow((d.y-bias-fold)*10.5,2.));
 float b2=exp(-pow((d.y-bias+.075+fold)*26.,2.));
 float tint=.35+.45*pow(.5+.5*sin(t*6.1+fold*19.),2.);
 c+=b1*vec3(.045,.43,.34)*tint*(1.-quiet*.35);
 c+=b2*vec3(.09,.14,.322)*tint;
 c+=vec3(.06,.025,.04)*(1.-smoothstep(-.13,.08,d.y));
 // The original skydome emits display-domain colors. It remains byte-identical
 // in the player's view. Float optical targets need linear light instead.
 vec3 optics=mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),c));
 gl_FragColor=vec4(c,1.);
}`;
const watergl=`
varying vec3 vP;
uniform float age;
uniform float quiet;
uniform vec3 eye;
uniform sampler2D fjordBankR64;
uniform vec3 fjordBankRangeR64;
uniform vec3 fjordMoonDirR64;
${fjordWaterLight}
void main(){
 vec2 p=vP.xz;
 vec2 f=p-eye.xz;float dist=length(f);
 float v=(sin(p.x*.10+p.y*.17-age*.8)+sin(p.x*.19-p.y*.14+age*.7)+.71*sin(p.x*.25+p.y*.41-age*1.2));
 float rip=.5+.5*sin(p.y*1.85-p.x*.66+age*.58+v*.87);
 vec3 c=mix(vec3(.019,.066,.112),vec3(.074,.19,.257),max(0.,.42+v*.105));
 c+=vec3(.032,.118,.161)*pow(rip,4.)*(1.-smoothstep(60.,210.,dist));
 float a=exp(-.038*abs(p.x+11.4+2.*v))*(1.-smoothstep(-242.,-90.,p.y));
 c+=vec3(.009,.098,.073)*a*(.59+.41*rip);
 float b=exp(-.016*abs(p.x-54.+3.*v))*(1.-smoothstep(-200.,-120.,p.y));
 c+=vec3(.071,.037,.015)*b*(.42+.58*rip);

 float scope=fjordWaterScope(p);
 if(scope>.0001){
    vec3 viewRay=normalize(eye-vP);
    c=mix(c,fjordWaterSky(p,viewRay,age,quiet,dist),scope);
 }
 vec3 wp=vec3(vP.x,vP.y-.014,vP.z-78.);
 vec3 wN=normalize(vec3(.045*cos(p.x*.25+p.y*.41-age*1.2),1.,.064*cos(p.y*1.85-p.x*.66+age*.58+v*.87)));
 c=cinePlanarDisplayWater(c,wp,wN,normalize(cameraPosition-wp));
 c=mix(c,vec3(.105,.225,.31),cineFogAmount(cameraPosition,wp,mix(.0047,.0033,quiet),25.));
 gl_FragColor=vec4(c,1.);
}`;
export function environment(scene){
 const ext=BANK_OPTICS_R64,moonOffset=new V(-28,37,-22);
 const bank=new T.DataTexture(packFjordBankOptics(),ext.samples,1,T.RGBAFormat);
 bank.minFilter=bank.magFilter=T.LinearFilter;bank.needsUpdate=true;
 const uniforms={opticalColor:{value:0},quiet:{value:0},age:{value:0},eye:{value:new V()},
  fjordBankR64:{value:bank},fjordBankRangeR64:{value:new V(ext.first,ext.last,ext.samples)},fjordMoonDirR64:{value:moonOffset.clone().normalize()} };
 const sky=new T.Mesh(new T.SphereGeometry(870,40,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:vertex,fragmentShader:cinematicOutput(skygl,true),uniforms}));sky.renderOrder=-80;scene.add(sky)
 const water=new T.Mesh(new T.PlaneGeometry(1680,1680).rotateX(-Math.PI/2),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:cinematicOutput(PLANAR_GLSL+FOG_VOLUME_GLSL+watergl,true),uniforms}));
 water.material.fjordBankAtlasR64=bank; // owned by this scene and disposed with its original water material.
 water.position.set(0,-.014,-78);scene.add(water);
 const hemi=new T.HemisphereLight(0xbed9ff,0x87768d,2.05);scene.add(hemi);
 const moon=new T.DirectionalLight(0xbad7ff,2.32);scene.add(moon,moon.target);
 moon.shadow.mapSize.set(640,640);Object.assign(moon.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.2,far:104});
 moon.shadow.normalBias=.019;moon.shadow.bias=-.0002;moon.castShadow=true;
 const lamp=new T.DirectionalLight(0xffcd9b,.46);lamp.position.set(41,7,-192);scene.add(lamp);
 const fog=scene.fog=new T.FogExp2(0x354f68,.0046);
 const bed=(x,z)=>{const y=meshHeight(x,-z);return Number.isFinite(y)?y+.014:-4.5};
 const planar=makePlanarWater(scene,{height:-.014,uniforms,waters:[water]});
 const liveInput=emptyLiveOceanInput(),live=buildLiveOuterBay(scene,bed,moon,liveInput,POLAR_LANTERN_LIVE,moonOffset);
 const legacy=new URLSearchParams(globalThis.location?.search||'').get('polarLiveWater')==='legacy';
 let state=null;
 const paint=(cam,player,t,quiet,quality,stage)=>{
  state={stage,quality,cameraY:cam.position.y,weather:quiet?3:4,legacy,kind:5};
  liveInput.gulfTime.value=t;liveInput.gulfBoat.value.set(player.x,player.z,0,1);
  uniforms.quiet.value=quiet?1:0;uniforms.age.value=quiet?0:t;uniforms.eye.value.copy(cam.position);uniforms.eye.value.z+=78;
  sky.position.copy(cam.position);moon.target.position.copy(player);
  moon.position.copy(player).add(moonOffset);fog.density=quiet?.0033:.0047
 }
 paint.drawOcean=(renderer,camera,reduce,excludeOptical)=>{
  if(state&&useLiveBay(state)&&live.draw(renderer,camera,{quality:state.quality,reduced:reduce,weather:state.weather},{outer:water,excludeOptical,opticalColor:uniforms.opticalColor}))return true;
  if(state&&!["air","apron"].includes(state.stage))planar.capture(renderer,camera,state.quality,excludeOptical??[]);else planar.invalidate();return false;
 };
 paint.disposeOcean=()=>{planar.dispose();live.dispose();};paint.oceanAudit=()=>({...live.stats(),planar:planar.stats()});
 return paint;
}
