import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import rockSource from '../ridge/assets/rock-face-02-cc0.glb';
// Share the already existing CC0 scan, no new terrain texture dependency.
export async function fjordRockDiffuse(){
 const gltf=await new GLTFLoader().parseAsync(embeddedBytes(rockSource),'');
 let source=null;
 gltf.scene.traverse(o=>{if(o.isMesh&&o.material?.map&&!source)source=o.material;});
 if(!source?.map)throw Error('Original CC0 Rock Face 02 material is missing');
 const map=source.map;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=5;
 const set=new Set();
 gltf.scene.traverse(o=>{
  if(o.isMesh){o.geometry.dispose();set.add(o.material);}
 });
 for(const p of set){
  for(const v of Object.values(p))if(v?.isTexture&&v!==map)v.dispose();
  p.dispose();
 }
 return map;
}
export function applyBankSurface(material,rock,snow){
 const patch=material.onBeforeCompile.bind(material);
 material.onBeforeCompile=(q,renderer)=>{
  patch(q,renderer);
  q.uniforms.r67CoastRock={value:rock};
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 coldBank;varying vec3 polarBankCover;varying vec3 polarBankN;')
   .replace('vBankR48=position;', 'vBankR48=position;polarBankCover=coldBank;polarBankN=normal;');
  q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 polarBankCover;varying vec3 polarBankN;uniform sampler2D r67CoastRock;')
   .replace('#include <alphamap_fragment>', `
   if(polarBankCover.r>.006){
    vec3 n=abs(normalize(polarBankN));n*=n;n*=n;n/=max(.001,n.x+n.y+n.z);
    vec3 p=vBankR48;
    vec3 detail=texture2D(r67CoastRock,(p.zy+vec2(p.x*.31,p.z*.15))/9.22).rgb*n.x
     +texture2D(r67CoastRock,(p.xz+vec2(p.y*.36,-p.x*.13))/9.22).rgb*n.y
     +texture2D(r67CoastRock,(p.xy+vec2(p.z*.26,-p.x*.07))/9.22).rgb*n.z;
    float gray=dot(detail,vec3(.22,.70,.08));
    float lines=.74+.42*smoothstep(.07,.47,gray);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*lines+vec3(.006,.010,.016),polarBankCover.r*.78);
   }
   if(polarBankCover.g>.006){
    vec3 p=vBankR48;
    vec4 granular=texture2D(r48Snow,mat2(.81,.59,-.59,.81)*p.xz*.197+vec2(p.y*.029));
    float reflectance=mix(.83,1.06,granular.r)*mix(.86,1.03,granular.g);
    vec3 snowLit=vec3(.54,.661,.758)*reflectance;
    diffuseColor.rgb=mix(diffuseColor.rgb,snowLit,polarBankCover.g*.96);
   }
   diffuseColor.rgb*=1.-polarBankCover.b*.13;
   #include <alphamap_fragment>`);
 };
 material.customProgramCacheKey=()=> 'polar R48 preserved + Adventfjord continuous bank surfaces';
 material.adventfjordRock=rock;
 material.adventfjordSnow=snow;
 return material;
}
