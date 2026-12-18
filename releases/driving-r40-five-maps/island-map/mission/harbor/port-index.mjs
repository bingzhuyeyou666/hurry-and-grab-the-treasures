import {BufferGeometry,Uint32BufferAttribute,Vector3} from 'three';

// Index partition for this static scene only. Keep exact positions, UVs, shared PBR textures,
// and any whole triangle intersecting the selected halfspace. No projected image impostor.
export function splitOpticalIndex(source,world,refraction){
 const points=source.attributes.position,src=source.index,n=src?.count??points.count;if(n<3)return null;
 const point=new Vector3(),ys=Float32Array.from({length:points.count},(_,i)=>point.fromBufferAttribute(points,i).applyMatrix4(world).y);
 const mask=refraction?(a,b,c)=>Math.min(a,b,c)<.30:(a,b,c)=>Math.max(a,b,c)>-.025;
 const g=new BufferGeometry(),idx=[];
 for(const [name,att] of Object.entries(source.attributes))g.setAttribute(name,att);
 const add=(from,size)=>{
  const last=Math.min(n,from+size);for(let i=from;i+2<last;i+=3){
   const a=src?src.getX(i):i,b=src?src.getX(i+1):i+1,c=src?src.getX(i+2):i+2;
   if(mask(ys[a],ys[b],ys[c]))idx.push(a,b,c);
  }
 };
 if(source.groups.length){
  for(const span of source.groups){
   const start=idx.length;add(span.start,span.count);
   if(idx.length>start)g.addGroup(start,idx.length-start,span.materialIndex);
  }
 }else add(0,n);
 if(!idx.length)return null;
 if(idx.length===n)return source;
 g.setIndex(new Uint32BufferAttribute(idx,1));
 if(source.boundingBox)g.boundingBox=source.boundingBox.clone();
 if(source.boundingSphere)g.boundingSphere=source.boundingSphere.clone();
 return g;
}
