import * as T from 'three';
import source from './assets/hf-repair-works.glb';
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
export const LOT={x:532.5,z:343.5,yaw:Math.PI-.19,width:7.21,depth:6.11};
export function replacedHFPlot(x,z){return Math.abs(x-LOT.x)<6.4&&Math.abs(z-LOT.z)<4.35}
export function putRepairWorks(scene,mat,surface,plinth,adoptShadow){
 const a=readLibrary(source).get('HarborRepairWorks');
 if(!a)throw Error('Missing HF repairworks mesh');
 const {x,z,yaw,width,depth}=LOT,u=Math.cos(yaw),v=Math.sin(yaw);
 const loc=(X,Z)=>[x+X*u+Z*v,z-X*v+Z*u];
 const samples=[];
 for(const X of [-width*.5,0,width*.5])for(const Z of [-depth*.5,0,depth*.5]){
  const [xx,zz]=loc(X,Z);samples.push(surface(xx,zz))
 }
 const ceiling=Math.max(...samples),base=Math.min(...samples),y=ceiling+.015;
 plinth(x,base-.07,z,width,ceiling-base+.075,depth,0x8b8580,yaw);
 const geo=new T.BufferGeometry(),kind=new Float32Array(a.p.length/3).fill(5.1),p=new Float32Array(a.p.length);
 for(let i=0;i<a.p.length;i+=3){
  const [xx,zz]=loc(a.p[i],a.p[i+2]);p[i]=xx;p[i+1]=a.p[i+1]+y;p[i+2]=zz;
 }
 geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(a.c,3));geo.setAttribute('kind',new T.BufferAttribute(kind,1));geo.setIndex(new T.BufferAttribute(a.ix,1));geo.computeBoundingSphere();
 const m=new T.Mesh(geo,mat);m.name='CC0 Poly Haven | Harbor Repair Works | Harbor Route HF';scene.add(m);
 for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){const [xx,zz]=loc(i,j);adoptShadow(xx,y+4.64,zz)}
 return {x,z,y,yaw,footprint:[width,depth],lowSurface:base,highSurface:ceiling,triangles:a.ix.length/3,vertices:a.p.length/3};
}
