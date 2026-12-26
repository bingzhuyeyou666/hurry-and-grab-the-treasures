// Actual visible base terrain of the original fictional islands. Every
// indexed triangle comes from the displayed terrain tiles, including any
// original drain cuts. No added ground, route, or enclosing proxy.
// The bounded lazy buckets refer to existing mesh indices; no per-frame
// scan of the island-wide terrain or render passes.
import {Matrix4} from 'three';
import {terrainTriangle,makeVisibleAirTerrainShell} from './maps/air-visible-terrain-contact.mjs';
const minmax=(p,a,b,c)=>[
 Math.min(p[a],p[b],p[c]),Math.max(p[a],p[b],p[c]),
 Math.min(p[a+1],p[b+1],p[c+1]),Math.max(p[a+1],p[b+1],p[c+1]),
 Math.min(p[a+2],p[b+2],p[c+2]),Math.max(p[a+2],p[b+2],p[c+2])
];
const intersects=(b,a)=>b.minX<=a.maxX&&b.maxX>=a.minX&&b.minZ<=a.maxZ&&b.maxZ>=a.minZ&&b.minY<=a.maxY;
const evict=(m,limit)=>{while(m.size>limit)m.delete(m.keys().next().value);};
function lookup(m,k){if(!m.has(k))return null;const v=m.get(k);m.delete(k);m.set(k,v);return v;}
export function makeIslandsVisibleGroundField(meshes){
 if(!Array.isArray(meshes)||!meshes.length||new Set(meshes).size!==meshes.length)throw Error('original visible base terrain tiles missing');
 const tiles=meshes.map((mesh,id)=>{
  mesh.updateMatrixWorld(true);
  const p=mesh.geometry?.attributes?.position?.array,idx=mesh.geometry?.index?.array;
  if(!p||!idx||idx.length%3||!mesh.matrixWorld.equals(new Matrix4()))throw Error('original visible ground tile differs');
  mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
  return {id,p,idx,minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z};
 });
 const binCache=new Map(),triCache=new Map();
 function buckets(t){
  let v=lookup(binCache,t.id);if(v)return v;
  const ox=Math.floor(t.minX),oz=Math.floor(t.minZ),nx=Math.max(1,Math.ceil(t.maxX)-ox),nz=Math.max(1,Math.ceil(t.maxZ)-oz),counts=new Uint32Array(nx*nz);
  const {p,idx}=t;
  function visit(f){
   const a=idx[f]*3,b=idx[f+1]*3,c=idx[f+2]*3;
   const [loX,hiX,loY,hiY,loZ,hiZ]=minmax(p,a,b,c);if(hiY<=0)return;
   const dx=p[b]-p[a],dz=p[b+2]-p[a+2],ex=p[c]-p[a],ez=p[c+2]-p[a+2];
   if(dx*ez-dz*ex===0){
    const dy=p[b+1]-p[a+1],ey=p[c+1]-p[a+1];
    if(Math.abs(dy*ez-ey*dz)>1e-10||Math.abs(dx*ey-ex*dy)>1e-10)throw Error('original terrain contains a non-heightfield face');
    return; // truly zero rendered triangle area, no ground surface
   }
   return [Math.max(0,Math.floor(loX)-ox),Math.min(nx-1,Math.ceil(hiX)-1-ox),
    Math.max(0,Math.floor(loZ)-oz),Math.min(nz-1,Math.ceil(hiZ)-1-oz)];
  }
  for(let f=0;f<idx.length;f+=3){
   const b=visit(f);if(!b)continue;const [x0,x1,z0,z1]=b;
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)counts[z*nx+x]++;
  }
  const starts=new Uint32Array(counts.length+1);
  for(let j=0;j<counts.length;j++)starts[j+1]=starts[j]+counts[j];
  const faces=new Uint32Array(starts.at(-1)),write=starts.slice(0,-1);
  for(let f=0;f<idx.length;f+=3){
   const b=visit(f);if(!b)continue;const [x0,x1,z0,z1]=b;
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)faces[write[z*nx+x]++]=f;
  }
  v={ox,oz,nx,nz,starts,faces};binCache.set(t.id,v);evict(binCache,16);return v;
 }
 function candidates(box){
  const out=[];
  for(const t of tiles){
   if(!intersects(box,t))continue;
   const {ox,oz,nx,nz,starts,faces}=buckets(t);
   const xa=Math.max(0,Math.floor(box.minX-1e-8)-ox),xb=Math.min(nx-1,Math.floor(box.maxX+1e-8)-ox),
    za=Math.max(0,Math.floor(box.minZ-1e-8)-oz),zb=Math.min(nz-1,Math.floor(box.maxZ+1e-8)-oz);
   const seen=new Set(),p=t.p,idx=t.idx;
   for(let z=za;z<=zb;z++)for(let x=xa;x<=xb;x++){
    const k=z*nx+x;
    for(let j=starts[k];j<starts[k+1];j++){
     const f=faces[j];if(seen.has(f))continue;seen.add(f);
     const a=idx[f]*3,b=idx[f+1]*3,c=idx[f+2]*3,[minX,maxX,minY,maxY,minZ,maxZ]=minmax(p,a,b,c);
     if(!intersects(box,{minX,maxX,minY,maxY,minZ,maxZ})||maxY<=0)continue;
     const key=t.id+':'+f;let tri=lookup(triCache,key);
     if(!tri){const v=i=>[p[i],p[i+1],p[i+2]];tri=terrainTriangle(v(a),v(b),v(c),[t.id,f/3]);triCache.set(key,tri);evict(triCache,4096);}
     out.push(tri);
    }
   }
  }
  return out;
 }
 // No directed runway exclusion is needed in the original free-air mode.
 // Its pre-existing protected centre height and separate landing routines
 // remain; only actual base dry triangles can add a shell constraint.
 return Object.freeze({north:-Infinity,candidates,stats:Object.freeze({meshes:tiles.length,triangles:tiles.reduce((n,t)=>n+t.idx.length/3,0),storedVertices:tiles.reduce((n,t)=>n+t.p.length/3,0),maxIndexedTiles:16,maxCachedTriangles:4096})});
}
export const makeIslandsAirTerrainShell=(root,meshes)=>makeVisibleAirTerrainShell(root,makeIslandsVisibleGroundField(meshes));

