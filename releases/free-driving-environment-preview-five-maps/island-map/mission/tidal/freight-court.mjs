import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import handler from './assets/r44/reach-stacker-lod2.glb';
import long from './assets/r44/container-stack-40-ft-two-high-lod2.glb';
import short from './assets/r44/shipping-container-20ft-lod2.glb';
import {courtY,groundAreas,basins,serviceSills,placements,donor} from './freight-court-layout.mjs';
const iron=0x545b59,deck=0x6d7068,deckDust=0x73736a,gray=0x808079,slat=0x454b4a,amber=0xb59b63;
function layoutPaving(scene,map,place){
 const color=new T.Color(),pos=[],cl=[],uv=[],physicalTop=[];
 const tile=(ax,as,bx,bs,c,y=courtY+.010,alt=null)=>{
  // Top is +Y. The double-end widths in alt clip the yard taper rather than paint the chase road.
  const start=pos.length/3;
  const rim=alt||[ax,bx],a=[ax,y,-as],b=[bx,y,-as],d=[rim[0],y,-bs],e=[rim[1],y,-bs];
  for(const p of [a,b,d,b,e,d]){pos.push(...p);uv.push(p[0]*.133,-p[2]*.133);color.set(c);cl.push(color.r,color.g,color.b)}
  // The original two actual concrete slab layers; thin lane paint is not support.
  if(Math.abs(y-(courtY+.011))<1e-7||Math.abs(y-(courtY+.022))<1e-7)physicalTop.push(start,start+3);
 };
 for(const area of groundAreas){
  const n=Math.ceil((area.s1-area.s0)/2),yard=area.scheme==='yard';
  for(let j=0;j<n;j++){
   const s=area.s0+(area.s1-area.s0)*j/n,to=area.s0+(area.s1-area.s0)*(j+1)/n;
   const [a,b]=area.bound(s),[A,B]=area.bound(to-1e-5);
   if(Math.min(b-a,B-A)<.06)continue;
   const length=Math.min(5,Math.max(1,Math.floor((b-a)/2.0)));
   for(let i=0;i<length;i++){
    const left=i/length,right=(i+1)/length,cld=[0xc9bfab,0xbebaa9,0xb8b6a9,0xc5c0ad][(i*13+j*83+area.s0|0)&3];
    tile(a+(b-a)*left+.011,s+.017,a+(b-a)*right-.011,to-.028,
        yard?[0xaeb0aa,0xaaaead,0xb6b4a4,0xb9b6a8][(i*9+j*111)&3]:cld,
        courtY+.011,[A+(B-A)*left+.011,A+(B-A)*right-.011]);
   }
   if(yard){
    // Faded boundary stripe, intentionally no arrows, hazard chevrons, or chase colours.
    tile(a+.25,s+.04,a+.304,to-.04,0xceb996,courtY+.024,[A+.25,A+.304]);
    tile(b-.304,s+.04,b-.25,to-.04,0xceb996,courtY+.024,[B-.304,B-.25]);
   }
  }
 }
 // Working bays and wheel tracks in the infield. Interrupted runs separate a parked load from an active path.
 for(const [x,s,w] of serviceSills){
  tile(x-w*.5,s-3.05,x+w*.5,s+3.1,0xa1a090,courtY+.022);
  for(let z of [s-2.8,s+2.78]){
   tile(x-w*.5,z,x+w*.5,z+.075,amber,courtY+.029);
   for(let a of [-1,1])tile(x+a*(w*.5-.17),z-1.0,x+a*(w*.5-.10),z+1.0,0xd4c298,courtY+.028);
  }
 }
 // Existing gantry feet now stand on two continuous concrete load strips, with bogie rails and expansion cuts.
 const {box}=place;
 for(const [x,s] of basins)for(const side of [-1,1]){
  const u=x+side*4.256;
  const len=s===54?12.0:18.5;
  box(gray,u,courtY,s,1.64,.108,len,0,false);
  box(iron,u,courtY+.069,s,.175,.061,len+.06,0,false);
  box(0x9a9d93,u,courtY+.102,s,.077,.021,len+.05,0,false);
  for(let t=s-len/2+.5;t<s+len/2-.28;t+=1.22)box(slat,u,courtY+.054,t,1.3,.031,.079,0,false);
 }
 for(const [x,s,w] of serviceSills){
  for(const a of [-1,1]){
   box(deck,x+a*w*.46,courtY-.012,s-3.0,.49,.13,.17,0,false);
   box(deckDust,x+a*w*.46,courtY-.012,s+3.0,.49,.13,.17,0,false);
  }
 }
 // A disconnected static queue is visible from the air; it cannot be confused with the signed approach laneline.
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cl,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({name:'入场港区 · 混凝土装卸铺面',color:0xf1ebe2,roughness:.94,vertexColors:true,
   map}));
 // Existing asphalt phototexture provides fine mineral grain, considerably desaturated on this separate concrete layer.
 m.material.onBeforeCompile=(shader)=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
    vec4 grain=texture2D(map,vMapUv);
    float q=dot(grain.rgb,vec3(.2126,.7152,.0722));
    diffuseColor.rgb*=.84+q*.42;
  #endif`);
 };
 m.material.customProgramCacheKey=()=>'tidal-r44-concrete-grain';
 terrainMaterial(m.material,'road');m.receiveShadow=true;m.name='潮汐货港 · 同原高程的箱区待转坪';scene.add(m);return {mesh:m,physicalTop};
}
function transformPart(o){
 const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(),out=new T.BufferGeometry();
 for(const [k,n] of [['position',3],['normal',3],['uv',2]]){
  const a=g.attributes[k],size=g.attributes.position.count;
  const v=new Float32Array(size*n);
  if(a)for(let i=0;i<size;i++)for(let c=0;c<n;c++)v[i*n+c]=a.getComponent(i,c);
  out.setAttribute(k,new T.BufferAttribute(v,n));
 }
 out.applyMatrix4(o.matrixWorld);g.dispose();return out;
}
export async function addFreightCourt(scene,tex,place){
 const paving=layoutPaving(scene,tex,place),staticMeshes=[];
 const pose=new T.Object3D(),loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 for(const [key,src] of Object.entries({handler,long,short})){
  const model=(await loader.parseAsync(embeddedBytes(src),'')).scene;
  model.updateMatrixWorld(true);
  const options=placements.filter(o=>o.kind===key),m=new Map();
  model.traverse(o=>{
   if(!o.isMesh)return;
   if(!m.has(o.material))m.set(o.material,[]);
   m.get(o.material).push(transformPart(o));
  });
  let faces=0;
  for(const [mat,list] of m){
   const merged=mergeGeometries(list);list.forEach(g=>g.dispose());
   faces+=merged.attributes.position.count/3;
   if(mat.transparent)mat.forceSinglePass=true;
   const batch=new T.InstancedMesh(merged,mat,options.length);
   batch.name='潮汐货港 · '+key;
   for(let i=0;i<options.length;i++){
    const o=options[i];pose.position.set(o.x,courtY-donor[key].min[1]*o.scale,-o.s);
    pose.rotation.y=o.yaw;pose.scale.setScalar(o.scale);pose.updateMatrix();batch.setMatrixAt(i,pose.matrix);
   }
   batch.computeBoundingBox();batch.computeBoundingSphere();
   batch.castShadow=true;batch.receiveShadow=true;
   scene.add(batch);staticMeshes.push({mesh:batch,kind:key});
  }
  if(faces!==donor[key].triangles)throw Error('R44 donor triangle count changed: '+key+' '+faces);
 }
 return {paving,staticMeshes};
}
