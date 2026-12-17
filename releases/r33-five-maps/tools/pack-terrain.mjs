import fs from 'node:fs'
import {MeshoptSimplifier as S} from 'meshoptimizer'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
// Original archive terrain packer, refactored to take separate approved inputs/output.
import {resolve} from 'node:path'
const [, , assets, output]=process.argv;
if(!assets||!output)throw new Error('Usage: pack-terrain.mjs <read-only raw assets dir> <new temp output>');
const destination=resolve(output);
process.chdir(resolve(assets));
globalThis.ProgressEvent=class {}
await S.ready
const out={meshes:{},maps:{}}
const enc=arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength).toString('base64')
for(const [name,budgets] of Object.entries({
 rock_face_01:[20174],rock_face_02:[29566],rock_moss_set_01:[3800],fern_02:[1700],shrub_02:[3100],grass_medium_01:[510],fir_sapling:[546,27000],island_tree_02:[5500,45000,12500]
})){
 const j=JSON.parse(fs.readFileSync(name+'.gltf'))
 const mats=j.materials.map(m=>m.name)
 for(const m of mats){
 const alpha=(m.endsWith('leaves')||['grass_medium_01','shrub_02','fern_02'].includes(m))
 out.maps[m]=[m+'_diff_1k.jpg',m+'_nor_gl_1k.jpg',alpha?name+'_alpha.jpg':null].map(f=>f&&fs.readFileSync(f).toString('base64'))
 }
 delete j.images;delete j.textures;delete j.materials
 for(const m of j.meshes)for(const p of m.primitives)delete p.material
 j.buffers[0].uri='data:application/octet-stream;base64,'+fs.readFileSync(name+'.bin').toString('base64')
 const {scene}=await new GLTFLoader().parseAsync(JSON.stringify(j),'')
 const parts=out.meshes[name]=[]
 for(const obj of scene.children.slice(0,name.startsWith('rock_face')?1:name.startsWith('fir')?1:3)){
 let group=[]
 obj.traverse(o=>{
 if(!o.isMesh)return
 const {position:P,normal:N,uv:U}=o.geometry.attributes
 let idx=new Uint32Array(o.geometry.index.array)
 const target=budgets[group.length]*3
 // Keep complete leaf islands and their UVs. Expand the retained sprays to restore canopy area.
 if(group.length===1 && (name==='island_tree_02'||name==='fir_sapling')){
 const roots=Uint32Array.from({length:P.count},(_,i)=>i)
 function root(i){while(i!==roots[i])i=roots[i]=roots[roots[i]];return i}
 for(let i=0;i<idx.length;i+=3)roots[root(idx[i])]=roots[root(idx[i+1])]=root(idx[i+2])
 const keep=new Map(),dst=[],rate=target/idx.length
 let seed=112
 for(let i=0;i<idx.length;i+=3){
 const k=root(idx[i])
 if(!keep.has(k))keep.set(k,(seed=seed*16807%2147483647)/2147483647<rate)
 if(keep.get(k))dst.push(idx[i],idx[i+1],idx[i+2])
 }
 const ctr=new Map()
 for(const i of new Set(dst)){
 const k=root(i),c=ctr.get(k)||[0,0,0,0]
 for(let j=0;j<3;j++)c[j]+=P.array[3*i+j]
 c[3]++;ctr.set(k,c)
 }
 for(const i of new Set(dst)){
 const c=ctr.get(root(i))
 for(let j=0;j<3;j++){
 const mid=c[j]/c[3]
 P.array[3*i+j]=mid+(P.array[3*i+j]-mid)*(name.startsWith('fir')?1.49:3.1)
 }
 }
 idx=new Uint32Array(dst)
 }else if(idx.length>target) [idx]=S.simplify(idx,P.array,3,target,1,['Prune','Permissive'])
 const [ids,n]=S.compactMesh(idx)
 const data=new Float32Array(n*8)
 for(let i=0;i<ids.length;i++)if(ids[i]<n)data.set([P.getX(i),P.getY(i),P.getZ(i),N.getX(i),N.getY(i),N.getZ(i),U.getX(i),U.getY(i)],ids[i]*8)
 group.push([mats[group.length],enc(data),enc(idx)])
 console.log(name,n,idx.length/3)
 })
 parts.push(group)
 }
}
out.surfaces=['rock_face_03','grass_path_2','asphalt_02','rocky_terrain_02'].map(f=>fs.readFileSync(f+'.jpg').toString('base64'))
fs.writeFileSync(destination,JSON.stringify(out),{flag:'wx'})
