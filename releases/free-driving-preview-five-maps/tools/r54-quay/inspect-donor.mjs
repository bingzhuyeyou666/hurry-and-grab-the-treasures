import * as T from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:512,height:512,close(){}});
const load=async(path,meshopt=false)=>{
 const b=readFileSync(new URL(path,import.meta.url));
 const r=new GLTFLoader();
 if(meshopt)r.setMeshoptDecoder(MeshoptDecoder);
 const m=(await r.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;
 m.updateMatrixWorld(true);return m;
};
const model=await load('../../island-map/mission/tidal/assets/r44/shipping-container-20ft-lod2.glb',true);
const crane=(await load('../../island-map/mission/harbor/r22-assets/tevy-quay-crane.glb')).getObjectByName('tevy_port_gantry');
const root=new T.Box3().setFromObject(model),p=crane.geometry.attributes.position;
let box=new T.Box3(),upper=new T.Box3();
for(let i=0;i<p.count;i++){
 const q=new T.Vector3().fromBufferAttribute(p,i);
 if(q.y<=1.03/.129)box.expandByPoint(q);else upper.expandByPoint(q)
}
const V=(b)=>([b.min.toArray(),b.max.toArray()]);
let parts=[];
model.traverse(o=>{
 if(!o.isMesh)return;
 parts.push({name:o.name,material:o.material.name,map:!!o.material.map,faces:o.geometry.index.count/3,q:V(new T.Box3().setFromObject(o))});
});
console.log(JSON.stringify({container:V(root),parts,craneGroundLocal:V(box),craneUpperLocal:V(upper)},null,2));
