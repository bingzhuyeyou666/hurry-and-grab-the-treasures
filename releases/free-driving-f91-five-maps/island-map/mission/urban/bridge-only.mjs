import * as T from 'three';
import struts from './assets/strut-parts.glb';
import {embeddedBytes} from '../../embedded-assets.mjs';

// Strict reader for the four known accessor types our adaptation tool writes.
// Third-party binaries are not parsed here. Generic glTF export remains available for editors.
function readLibrary(data){
 const raw=embeddedBytes(data), h=new DataView(raw),n=h.getUint32(12,true);
 if(h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(16,true)!==0x4e4f534a)throw Error('urban GLB contract');
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,n)));
 const ac=(id,type,count)=>{
  const a=d.accessors[id],v=d.bufferViews[a.bufferView],f=type===5126?Float32Array:Uint16Array;
  if(a.componentType!==type||v.byteStride||a.sparse||a.normalized||v.buffer||v.byteLength!==a.count*count*f.BYTES_PER_ELEMENT)throw Error('unexpected urban GLB accessor');
  return new f(raw,28+n+(v.byteOffset||0),a.count*count)
 };
 return new Map(d.meshes.map(({name,primitives:[p]})=>[name,{p:ac(p.attributes.POSITION,5126,3),c:ac(p.attributes.COLOR_0,5126,3),ix:ac(p.indices,5123,1)}]));
}
export function urbanArt(scene,mat){
 const banks=readLibrary(struts);
 const batch=()=>({p:[],c:[],ix:[],k:[]});
 const bridgeBatches=new Map();
 let portals=[],bases=[];
 function chunk(map,tile){if(!map.has(tile))map.set(tile,batch());return map.get(tile)}
 function put(b,a,x,y,z,sw,sh,sd,angle,tint=1){
  const u=Math.cos(angle),v=Math.sin(angle),old=b.p.length/3,m=a.p.length;
  for(let i=0;i<m;i+=3){
   let X=a.p[i]*sw, Z=a.p[i+2]*sd;
   b.p.push(x+X*u+Z*v,y+a.p[i+1]*sh,z+Z*u-X*v);
   b.c.push(a.c[i]*tint,a.c[i+1]*tint,a.c[i+2]*tint);
   b.k.push(5.1); // neutral solid; no road marks or terrain moss on roofs
  }
  for(const j of a.ix)b.ix.push(old+j)
 }
 function solid(b,name){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
  g.setAttribute('kind',new T.Float32BufferAttribute(b.k,1));
  g.setIndex(new T.Uint32BufferAttribute(b.ix,1));g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.name=name;return mesh;
 }
 function foundation(x,z,angle,scale,road){
  const tile=road;
  put(chunk(bridgeBatches,tile),banks.get('CofferBase'),x,0,z,scale,1,1,angle);
  bases.push([x,z,angle,scale]);
 }
 function portal(x,z,angle,scale,road){
  const tile=road;
  put(chunk(bridgeBatches,tile),banks.get('RivetPortal'),x,0,z,scale,1,1,angle);
  portals.push([x,z,angle,scale,road]);
 }
 function finish(){
  let bridge=0;
  for(const [key,b] of bridgeBatches){
   bridge+=b.ix.length/3; scene.add(solid(b,'CC BY Bridge Portal and Cofferdam '+key))
  }
  return {portals,bases,bridgeTris:bridge};
 }
 return {portal,foundation,finish}
}
