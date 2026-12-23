// CC0 Poly Haven real fir meshes; normalized and reduced for this isolated scene.
// Tree positions are illustrative, not a real species/location map.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {embeddedBytes} from '../../embedded-assets.mjs'
import firs64 from './assets/montsalvens-fir-lods.glb'
import {ease} from './routes.mjs'
export async function surveyedFirInstances(scene,sites){
 const gltf=await new GLTFLoader().parseAsync(embeddedBytes(firs64),'');
 const lods=Array.from({length:3},()=>({mid:[],far:[]}));
 gltf.scene.updateMatrixWorld(true);
 for(const child of gltf.scene.children){
  const match=child.name.match(/^SwissFir_(\d)_(mid|far)$/);if(!match)continue;
  const pair=lods[Number(match[1])][match[2]];
  child.traverse(o=>{
   if(!o.isMesh)return;
   o.geometry.applyMatrix4(o.matrixWorld);o.geometry.computeBoundingSphere();
   for(const m of (Array.isArray(o.material)?o.material:[o.material])){m.roughness=.94;m.metalness=0;}
   pair.push(o);
  });
 }
 if(lods.some(g=>!g.mid.length||!g.far.length))throw Error('Missing native fir LODs');
 const reserve=new T.Group();reserve.visible=false;scene.add(reserve);
 for(const v of lods)for(const l of ['mid','far'])for(const p of v[l])reserve.add(new T.Mesh(p.geometry,p.material));
 const clusters=new Map(), node=new T.Object3D,tint=new T.Color(), rows=[];
 for(const f of sites){
  const k=Math.floor(f.x/32)+':'+Math.floor(f.s/34)+':'+f.variant;
  if(!clusters.has(k))clusters.set(k,[]);
  clusters.get(k).push(f);
 }
 for(const set of clusters.values()){
  const centre={x:set.reduce((a,v)=>a+v.x,0)/set.length,s:set.reduce((a,v)=>a+v.s,0)/set.length};
  const make=key=>lods[set[0].variant][key].map(proto=>{
   const m=new T.InstancedMesh(proto.geometry,proto.material,set.length);
   m.receiveShadow=true;m.castShadow=false;m.name='Poly Haven fir / '+key;
   for(const [i,p] of set.entries()){
    const spread=.90+.17*p.t;
    node.rotation.y=p.t*29;
    node.scale.set(p.h*spread,p.h,p.h*spread);
    node.position.set(p.x,p.y,-p.s);node.updateMatrix();m.setMatrixAt(i,node.matrix);
    tint.setRGB(.77+.23*p.t,.85+.14*p.t,.72+.23*p.t);
    m.setColorAt(i,tint);
   }
   m.computeBoundingSphere();scene.add(m);return m;
  });
  const mid=make('mid'),far=make('far');for(const o of mid)o.visible=false;
  rows.push({centre,mid,far});
 }
 return (camera,quality)=>{
  const view=camera.position;
  for(const {centre,mid,far} of rows){
   const d=Math.hypot(view.x-centre.x,view.z+centre.s);
   const useMid=d<(quality==='clear'?98:quality==='low'?0:64)&&view.y<76;
   for(const o of mid)o.visible=useMid;
   for(const o of far)o.visible=!useMid&&d<575;
  }
 };
}
