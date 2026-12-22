import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import packed from './r22-assets/tevy-quay-crane.glb';
import {cranePlacements} from './crane-placement-r22.mjs';

function steel(weather,atlas){
 const uniforms={atlas:{value:atlas}};
 for(const k of ['light','sunc','haze','zen','originalHaze','mist','rain','snow','evening'])uniforms[k]=weather[k];
 return new T.ShaderMaterial({name:'Quay cranework – shared direct and mirror lighting',side:T.DoubleSide,uniforms,
  vertexShader:`attribute vec3 color;
   varying vec3 coloured,nrm,w;varying vec2 tex;
   void main(){
    vec4 at=vec4(position,1.);vec3 rn=normal;
    #ifdef USE_INSTANCING
      at=instanceMatrix*at;rn=mat3(instanceMatrix)*rn;
    #endif
    w=(modelMatrix*at).xyz;nrm=normalize(mat3(modelMatrix)*rn);tex=uv;coloured=color;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
   }`,
  fragmentShader:`uniform sampler2D atlas;
   uniform vec3 light,sunc,haze,zen,originalHaze;
   uniform float mist,rain,snow,evening;
   varying vec3 coloured,nrm,w;varying vec2 tex;
   vec3 daylightRGB(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(.41666667))-.055,step(vec3(.0031308),c));}
   vec3 reflectanceRGB(vec3 c){return mix(c/12.92,pow(max((c+.055)/1.055,vec3(0.)),vec3(2.4)),step(vec3(.04045),c));}
   void main(){
    vec3 n=normalize(nrm)*(gl_FrontFacing?1.:-1.);
    vec3 base=texture2D(atlas,tex).rgb*coloured;
    float d=distance(w,cameraPosition),facing=max(0.,dot(n,light));
    float hemisphere=.5+.5*n.y;
    vec3 gallery=mix(vec3(.42,.47,.55),vec3(.80,.84,.86),hemisphere);
    vec3 direct=mix(vec3(1.),sunc,.68)*facing*(.61-.22*mist-.23*rain);
    vec3 displayColor=daylightRGB(base*(gallery+direct)*(1.-.15*rain));
    float nearRho=(.00052+.0025*mist+.00085*rain+.00078*snow)*mix(1.,.46,smoothstep(45.,370.,cameraPosition.y));
    float nearWeight=1.-exp(-pow(d*nearRho,1.38));
    float ym=max(0.,cameraPosition.y),yw=max(0.,w.y);
    float ground=(exp(-ym*.022)+4.*exp(-(ym+yw)*.011)+exp(-yw*.022))*.166667;
    float farRho=.00078+.00022*evening+(.00053+.00304*mist)*ground+.00068*rain+.00073*snow;
    float farWeight=1.-exp(-max(0.,d-28.)*farRho);
    vec3 v=(w-cameraPosition)/max(.0001,d);
    float upper=smoothstep(8.,102.,.46*w.y+.54*cameraPosition.y)*(.13-.06*mist);
    vec3 air=mix(haze,zen,upper)+sunc*pow(max(0.,dot(v,light)),5.)*(.045+.15*evening)*(1.-.70*mist);
    vec3 washed=mix(mix(displayColor,originalHaze,nearWeight),mix(displayColor,air,farWeight),smoothstep(30.,116.,d));
    gl_FragColor=vec4(reflectanceRGB(washed),1.);
    #include <colorspace_fragment>
   }`
 });
}

export function fitPortCranes(scene,weather,legacy){
 let phase='loading',error='',actual=null,parts=[],photo=false;
 const select=shown=>{
  photo=!!shown;
  for(const {mesh}of legacy)mesh.visible=!actual&&!photo;
  if(actual)actual.visible=true;
 };
 const ready=(async()=>{
  const from=(await new GLTFLoader().parseAsync(embeddedBytes(packed),'')).scene.getObjectByName('tevy_port_gantry');
  if(!from?.isMesh||from.geometry.index.count!==5488*3||!from.material.map||!from.geometry.attributes.color)throw Error('Unexpected pinned harbour crane structure');
  const material=steel(weather,from.material.map);from.material.map.anisotropy=2;
  actual=new T.InstancedMesh(from.geometry,material,cranePlacements.length);actual.name='Port gantry cranes – authentic fixed assembly';
  const pose=new T.Object3D();parts=cranePlacements.map((p,i)=>{
   pose.position.fromArray(p.at);pose.rotation.y=p.yaw;pose.scale.setScalar(p.scale);pose.updateMatrix();actual.setMatrixAt(i,pose.matrix);
   // Optical sources are detached – only the existing bounded mirror draws them.
   const m=new T.Mesh(from.geometry,material);m.position.copy(pose.position);m.rotation.copy(pose.rotation);m.scale.copy(pose.scale);m.updateMatrixWorld();
   return {label:p.label,mesh:m};
  });
  actual.instanceMatrix.needsUpdate=true;actual.computeBoundingSphere();actual.computeBoundingBox();scene.add(actual);
  phase='ready';select(photo);return true;
 })().catch(e=>{phase='fallback';error=String(e?.message??e);actual=null;parts=[];select(photo);return false;});
 return {ready,select,legacy,parts:()=>parts,stats:()=>({phase,error,main:actual?.visible??false,photo,legacy:legacy.some(x=>x.mesh.visible),sources:parts.map(p=>p.label),staticGeometry:true,faces:parts.length?5488*parts.length:0,mainDraws:actual?.visible?1:0})};
}
