import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import streetSource from './assets/hf-street-three.glb';

// R12 look-through positions cover one existing lot each; none are on the original repaired factory.
export const sites=Object.freeze([
 {id:'BridgeSupplyShop',x:510,z:350,yaw:2.61,w:3.32,d:2.56},
 {id:'HarborServiceOffice',x:525,z:345,yaw:-.41,w:3.57,d:2.82},
 {id:'FreightSwitchHouse',x:540,z:370,yaw:2.60,w:3.92,d:3.48}
].map(Object.freeze));
export const nearStreetLot=(x,z)=>sites.some(p=>p.x===x&&p.z===z);
export function streetFloor(l,surface){
 const angle=l.yaw,c=Math.cos(angle),s=Math.sin(angle),z=l.d/2+.21;
 return Math.max(...[-.43,0,.43].map(t=>surface(l.x+t*l.w*c+z*s,l.z-t*l.w*s+z*c)))+.027;
}
function gradeFog(mat,src){
 if(!src?.originalHaze||!src?.mist)return;
 mat.onBeforeCompile=(p)=>{
   p.uniforms.streetHaze=src.originalHaze;p.uniforms.streetMist=src.mist;
   p.vertexShader='varying vec3 streetWorld;\n'+p.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n  streetWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
   p.fragmentShader='varying vec3 streetWorld; uniform vec3 streetHaze; uniform float streetMist;\n'+p.fragmentShader.replace('#include <opaque_fragment>',
   'float streetD=distance(streetWorld,cameraPosition);\n  float hazeMix=min(.86,1.0-exp(-streetD*(.0035+.023*streetMist)));\n  outgoingLight=mix(outgoingLight,streetHaze,hazeMix);\n  #include <opaque_fragment>');
 };
 mat.customProgramCacheKey=()=> 'hf-coast-single-lambert-atlas-v2';
}
export function installNearStreet(scene,base,surface,old){
 const prior=new T.BufferGeometry();
 for(const [key,values,len] of [['position',old.pos,3],['color',old.col,3],['kind',old.kind,1]])
   prior.setAttribute(key,new T.Float32BufferAttribute(values,len));
 const priorMesh=new T.Mesh(prior,base);
 priorMesh.name='HF original three plot fallback';scene.add(priorMesh);
 const root=new T.Group();root.name='HF real street corners, verified CC0';root.visible=false;scene.add(root);
 let state={phase:'preparing',placed:[],triangles:0,maps:0};
 const ready=(async()=>{
   const g=(await new GLTFLoader().parseAsync(embeddedBytes(streetSource),'')).scene;
   const placed=[], parts=[];let triangles=0,sourceMaterial=null;
   for(const row of sites){
     const o=g.getObjectByName(row.id);if(!o?.isMesh||!o.material.map||!o.material.normalMap)throw Error('HF facade geometry or atlases missing: '+row.id);
     const floor=streetFloor(row,surface);
     if(!Number.isFinite(floor))throw Error('HF facade terrain is invalid: '+row.id);
     o.position.set(row.x,floor,row.z);o.rotation.y=row.yaw;
     o.updateMatrix();
     triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
     if(sourceMaterial&&o.material!==sourceMaterial)throw Error('HF atlas must be shared');
     sourceMaterial=o.material;
     parts.push(o.geometry.clone().applyMatrix4(o.matrix));
     placed.push({id:row.id,x:row.x,y:floor,z:row.z,yaw:row.yaw});
   }
   // Real recess geometry and checked color atlas are unchanged. Per-vertex Lambert
   // keeps the original sun; avoid the standard per-pixel normal/roughness stack.
   const geo=mergeGeometries(parts,false);
   if(!geo)throw Error('HF street batch geometry mismatch');
   for(const p of parts)p.dispose();
   const mat=new T.MeshLambertMaterial({map:sourceMaterial.map, color:sourceMaterial.color,
     toneMapped:sourceMaterial.toneMapped,side:sourceMaterial.side});
   gradeFog(mat,base.uniforms);mat.map.anisotropy=2;
   const mesh=new T.Mesh(geo,mat);
   // Map shadows use a full-scene override, so castShadow=false alone is insufficient.
   mesh.layers.set(19);mesh.castShadow=false;mesh.name='HF protected street layer – direct renderer only';
   root.add(mesh);sourceMaterial.normalMap?.dispose();
   root.visible=true;priorMesh.visible=false;
   // Retain the small original geometry to preserve correct first-paint/fallback visibility on decode failure.
   state={phase:'ready',placed,triangles,maps:1,batches:1,technique:'single diffuse atlas / baked geometric normals / main pass only'};
   return state;
 })().catch(err=>{root.visible=false;priorMesh.visible=true;state={phase:'fallback',reason:String(err?.message??err),placed:[],triangles:0,maps:0};return state;});
 return {ready,stats:()=>state};
}
