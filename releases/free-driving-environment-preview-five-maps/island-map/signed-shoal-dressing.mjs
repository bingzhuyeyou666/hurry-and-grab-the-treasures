import {makeDetailTextures} from './render/cinematic.mjs';
import {coastalLookEnabled} from './coastal-look.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from './embedded-assets.mjs';
import {bermShape,shoalCell} from './outer-shoal-shape.mjs';
import valleyAssets from './assets/valley.json';
import limestone from './coast-study-assets/eroded-limestone.glb';
import sand from './coast-study-assets/coast-sand.jpg';
import grain from './coast-study-assets/coast-sand-normal.jpg';

const rockyPlaces=[
 // Deliberate spread across the actual dry berm instead of a central cairn:
 // a fractured shelf, a lower outcrop and a small exposed remnant.
 {x:914.2,z:519.1,w:7.25,d:4.4,h:.99,yaw:.87},
 {x:920.1,z:510.2,w:5.65,d:3.6,h:.90,yaw:-.19},
 {x:931.0,z:513.1,w:4.15,d:2.52,h:.70,yaw:1.10}
];
const growth=[
 [917.03,520.72,.42,.62,0],[918.29,520.19,.35,2.9,1],
 [920.08,512.60,.45,1.15,0],[922.32,511.38,.36,3.33,1],[922.85,512.85,.34,.16,0],
 [929.88,514.85,.31,2.0,1],[930.76,515.85,.40,5.05,0],
 [932.28,514.68,.29,-.86,1],[914.81,521.18,.32,3.73,1]
];
const pigment=(t)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.anisotropy=4;return t};
const vertexWorld=`
varying vec3 worldNormal,wp;varying vec2 tc;
void main(){
 tc=uv;
 vec4 root=instanceMatrix*vec4(position,1.);
 wp=(modelMatrix*root).xyz;
 worldNormal=normalize(mat3(modelMatrix*instanceMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const shadePlant=`
varying vec3 worldNormal,wp;varying vec2 tc;
uniform sampler2D pigment,mask;
uniform vec3 light,haze;
uniform float mist,rain,evening;
void main(){
 if(texture2D(mask,tc).r<.38)discard;
 vec3 col=texture2D(pigment,tc).rgb;
 float root=smoothstep(.02,.54,tc.y);
 float sun=max(0.,dot(normalize(worldNormal),normalize(light))*(gl_FrontFacing?1.:-1.));
 col=mix(col,vec3(dot(col,vec3(.29,.56,.15))),.20);
 col*=vec3(.88,1.02,.81)*(.75+.29*sun)*(.80+.20*root);
 col*=mix(vec3(1.),vec3(1.03,.93,.83),evening)*(1.-.17*rain);
 col=mix(col,haze,1.-exp(-length(wp-cameraPosition)*(.0024+.010*mist+.004*rain)));
 gl_FragColor=vec4(col,1.);
}`;
const drawObject=(geometry,material,name)=>{const x=new T.Mesh(geometry,material);x.name=name;return x};
const count=g=>(g.index?.count??g.attributes.position.count)/3;
export function makeCoherentShoal(scene,uniforms,surface) {
 const group=new T.Group();group.visible=false;group.name='Opt-in CC0 coastal geology and plant contacts';scene.add(group);
 const texture=new T.TextureLoader(),dummy=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);
 const control={
  on:{value:0},sand:{value:dummy},grain:{value:dummy},sites:{value:rockyPlaces.map(()=>new T.Vector4())}
 };
 Object.assign(uniforms,{coastDressing:control.on,coastSand:control.sand,coastNormal:control.grain,coastContact:control.sites});
 let requested=coastalLookEnabled();
 let ready=false,loading=null,error=null;
 const plants=[],rocks=[];
 const ground=(x,z)=>bermShape(x,z,surface(x,z)).y;
 const fetch=url=>texture.loadAsync(url).then(pigment);
 async function initialize(){
  const [doc,sandTex,grainTex,plantAtlas,plantMask]=await Promise.all([
   new GLTFLoader().parseAsync(embeddedBytes(limestone),''),
   fetch(sand),fetch(grain),
   fetch('data:image/jpeg;base64,'+valleyAssets.maps.shrub_02[0]),
   fetch('data:image/jpeg;base64,'+valleyAssets.maps.shrub_02[2])
  ]);
  plantAtlas.flipY=false;plantMask.flipY=false;
  control.sand.value=sandTex;control.grain.value=grainTex;
  doc.scene.updateMatrixWorld(true);let scan=null;
  doc.scene.traverse(o=>{if(o.isMesh&&!scan)scan=o;});
  if(!scan?.material?.map)throw Error('CC0 limestone UV map unavailable');
  const source=scan.geometry.clone().applyMatrix4(scan.matrixWorld);source.computeBoundingBox();
  const box=source.boundingBox,extent=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  const rockMat=scan.material.clone();rockMat.side=T.DoubleSide;rockMat.metalness=0;rockMat.color.setRGB(.95,.99,.96);
  rockMat.roughness=Math.max(.86,rockMat.roughness);
  const cinemaRock=makeDetailTextures("stone");
  if(!rockMat.normalMap)rockMat.normalMap=cinemaRock.normal;else cinemaRock.normal.dispose();
  if(!rockMat.roughnessMap)rockMat.roughnessMap=cinemaRock.orm;if(!rockMat.aoMap){rockMat.aoMap=cinemaRock.orm;rockMat.aoMapIntensity=.28;}if(rockMat.roughnessMap!==cinemaRock.orm&&rockMat.aoMap!==cinemaRock.orm)cinemaRock.orm.dispose();
  rockMat.normalScale.setScalar(.72);
  rockMat.onBeforeCompile=s=>{
   s.uniforms.coastMist=uniforms.mist;s.uniforms.coastRain=uniforms.rain;s.uniforms.coastHaze=uniforms.haze;
   s.vertexShader='varying vec3 coastWorld;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ncoastWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader='varying vec3 coastWorld;uniform float coastMist,coastRain;uniform vec3 coastHaze;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
     #include <fog_fragment>
     float shoalFog=1.-exp(-distance(coastWorld,cameraPosition)*(.0024+.010*coastMist+.004*coastRain));
     gl_FragColor.rgb=mix(gl_FragColor.rgb*(1.-.14*coastRain),coastHaze,shoalFog);
   `);
  };
  rockMat.customProgramCacheKey=()=>'coherent-shoal-cc0-weather-v1';
  for(const [j,s] of rockyPlaces.entries()){
   const g=source.clone(),p=g.attributes.position,co=Math.cos(s.yaw),si=Math.sin(s.yaw),dep=[];
   let contact=0,gap=-Infinity,bedMin=Infinity;
   for(let i=0;i<p.count;i++){
    const U=(p.getX(i)-center.x)/extent.x*s.w,V=(p.getZ(i)-center.z)/extent.z*s.d;
    const x=U*co+V*si+s.x,z=-U*si+V*co+s.z,f=(p.getY(i)-box.min.y)/extent.y;
    bedMin=Math.min(bedMin,surface(x,z));
    const base=ground(x,z),y=base+f*s.h-.177;
    if(Math.abs(y-base)<.065)contact++;
    if(f<.11)gap=Math.max(gap,y-base);
    dep.push([x,y,z]);
   }
   if(bedMin<.42||!contact||gap>.005)continue; // no new shape in navigable water or unseated scan feet
   dep.forEach((v,i)=>p.setXYZ(i,...v));p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   const o=drawObject(g,rockMat,'Poly Haven · Coast Rocks 05 · existing dry ground');group.add(o);
   control.sites.value[j].set(s.x,s.z,s.w*.54,s.d*.6);
   rocks.push({x:s.x,z:s.z,triangles:count(g),bedMin,contact,baseGap:gap,peak:s.h-.177});
  }
  for(let variant=0;variant<2;variant++){
   for(const [material,verts,indices] of valleyAssets.meshes.shrub_02[variant]){
    if(!material.startsWith('shrub_02'))continue;
    const geom=new T.BufferGeometry(),meshData=new T.InterleavedBuffer(new Float32Array(embeddedBytes(verts)),8);
    for(const [name,n,o] of [['position',3,0],['normal',3,3],['uv',2,6]])geom.setAttribute(name,new T.InterleavedBufferAttribute(meshData,n,o));
    geom.setIndex(new T.BufferAttribute(new Uint32Array(embeddedBytes(indices)),1));geom.computeBoundingBox();
    const seeds=growth.filter(q=>q[4]===variant&&surface(q[0],q[1])>.6);
    const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,pigment:{value:plantAtlas},mask:{value:plantMask}},
     vertexShader:vertexWorld,fragmentShader:shadePlant});
    const bush=new T.InstancedMesh(geom,mat,seeds.length);bush.name='Poly Haven · Shrub 02 · rooted shelter vegetation';group.add(bush);
    for(const [j,[x,z,k,bearing]] of seeds.entries()){
     const ext=geom.boundingBox,base=ground(x,z),y=base-ext.min.y*k-.025;
     const M=new T.Matrix4().makeRotationY(bearing).scale(new T.Vector3(k,k*.69,k));
     M.setPosition(x,base-ext.min.y*k*.69-.025,z);
     bush.setMatrixAt(j,M);plants.push({x,z,variant,y:y+ext.min.y*k-base,triangles:count(geom)});
    }
    bush.instanceMatrix.needsUpdate=true;bush.computeBoundingSphere();
   }
  }
  if(rocks.length<2||plants.length<5)throw Error('CC0 shore grounding did not pass dry-site thresholds');
  ready=true;
 }
 function prepare(enabled){
  if(typeof enabled==='boolean')requested=enabled;
  if(!requested)return Promise.resolve();
  if(!loading)loading=initialize().catch(e=>{error=e?.message||String(e);});
  return loading;
 }
 function update(details,enabled){
  if(requested&&details&&enabled)void prepare();
  group.visible=Boolean(requested&&ready&&details&&enabled);control.on.value=+group.visible;
 }
 return {update,prepare,requested:()=>requested,stats:()=>({
  requested,ready,active:group.visible,error,rocks,plants,triangles:rocks.reduce((n,r)=>n+r.triangles,0)+plants.reduce((n,r)=>n+r.triangles,0),
 })};
}
