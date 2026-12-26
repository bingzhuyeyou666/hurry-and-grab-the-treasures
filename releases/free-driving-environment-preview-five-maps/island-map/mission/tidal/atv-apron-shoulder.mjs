import * as T from 'three';
import {V,deck} from './routes.mjs';
import {portSlabVertical,runwaySlab} from './approach-art.mjs';
const must=(v,m)=>{if(!v)throw Error(m);};
// The connected ATV may turn around on the rear apron outside the narrow
// original road mesh. Its concrete slab already exists below that edge.
// This is a visible paved shoulder, not a new support extent: same mesh
// vertices/indices enter the renderer and the existing Rapier floor.
export function installATVApronShoulder(R,r,art){
 const baseline=deck(),road=art?.roadMesh,g0=road?.geometry;
 const p=g0?.attributes?.position?.array,i=g0?.index?.array;
 must(road?.isMesh&&p?.length===baseline.position.length&&i?.length===baseline.index.length&&p.every((v,k)=>v===baseline.position[k])&&i.every((v,k)=>v===baseline.index[k]),'ATV apron: actual draw road differs from support source');
 const lo=portSlabVertical.centre+portSlabVertical.height*.5;
 const [cx,cs,w,d]=runwaySlab,range={xmin:cx-w/2,xmax:cx+w/2,zmin:-cs-d/2,zmax:-cs+d/2};
 const rows=new Map();
 for(let i=0;i<baseline.position.length;i+=3){
  const x=baseline.position[i],y=baseline.position[i+1],z=baseline.position[i+2];if(z<-1||z>100)continue;
  must(Math.abs(y-V)<.000001,'ATV apron: unexpected original road height');let row=rows.get(z);
  if(!row)rows.set(z,row=[Infinity,-Infinity]);row[0]=Math.min(row[0],x);row[1]=Math.max(row[1],x);
 }
 const zRows=[...rows].sort((a,b)=>a[0]-b[0]);
 must(zRows.length===203&&zRows[0][0]===-1&&zRows.at(-1)[0]===100,'ATV apron: incomplete original paved edge');
 const verts=[],idx=[],uv=[];let probes=0;
 function put(x,y,z){
  must(x>=range.xmin-.000001&&x<=range.xmax+.000001&&z>=range.zmin-.000001&&z<=range.zmax+.000001,'ATV apron: shoulder cannot extend visible slab');
  const t=r.floor.castRay(new R.Ray({x,y:5,z:z===range.zmax?z-.00005:z},{x:0,y:-1,z:0}),8,true);
  must(t!==null&&t>=0&&5-t>=lo-.00001&&5-t<=V+.00001,'ATV apron: missing original support');probes++;
  const id=verts.length/3;verts.push(x,y,z);uv.push(x/5,-z/5);return id;
 }
 function tri(a,b,c){
  const A=new T.Vector3(...verts.slice(a*3,a*3+3)),B=new T.Vector3(...verts.slice(b*3,b*3+3)),C=new T.Vector3(...verts.slice(c*3,c*3+3));
  const n=B.sub(A).cross(C.sub(A));if(n.lengthSq()<1e-14)return;
  idx.push(a,...(n.y>0?[b,c]:[c,b]));
 }
 for(const side of [-1,1]){
  let prev=null;
  for(const [z,ext] of zRows){
   const x=side<0?ext[0]:ext[1],blend=Math.max(0,Math.min(1,z+1));
   const row=[put(x,V,z),put(x+side*1.25*blend,blend>0?lo:V,z)];
   if(prev){tri(prev[0],prev[1],row[0]);tri(prev[1],row[1],row[0]);}
   prev=row;
  }
 }
 // The original slab ends at z=101. Close the rear apron shoulder on
 // its existing top so neither a new floating strip nor a new edge exists.
 const [left,right]=zRows.at(-1)[1],xs=[left-1.25,left,right,right+1.25],ys=[lo,V,V,lo];
 const e0=xs.map((x,i)=>put(x,ys[i],100)),e1=xs.map(x=>put(x,lo,range.zmax));
 for(let i=0;i<3;i++){tri(e0[i],e0[i+1],e1[i]);tri(e0[i+1],e1[i+1],e1[i]);}
 const g=new T.BufferGeometry(),pv=new Float32Array(verts),pi=new Uint32Array(idx);
 g.setAttribute('position',new T.BufferAttribute(pv,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(pi,1));g.computeVertexNormals();
 const mesh=new T.Mesh(g,road.material);mesh.name='潮港 · 原跑道真实接缝肩带';mesh.receiveShadow=true;
 const prev=r.floor.shape;must(prev.vertices&&prev.indices,'ATV apron: existing floor is not a triangle mesh');
 const start=prev.vertices.length/3,mergedV=new Float32Array(prev.vertices.length+pv.length),mergedI=new Uint32Array(prev.indices.length+pi.length);
 mergedV.set(prev.vertices);mergedV.set(pv,prev.vertices.length);mergedI.set(prev.indices);
 for(let i=0;i<pi.length;i++)mergedI[prev.indices.length+i]=start+pi[i];
 try{
  r.floor.setShape(new R.TriMesh(mergedV,mergedI,R.TriMeshFlags.FIX_INTERNAL_EDGES));
  const now=r.floor.shape;
  must(now.vertices.subarray(prev.vertices.length).every((v,i)=>v===g.attributes.position.array[i])&&now.indices.subarray(prev.indices.length).every((v,i)=>v-start===g.index.array[i]),'ATV apron: visible and physical mesh differ');
  art.scene.add(mesh);
 }catch(e){mesh.removeFromParent();g.dispose();r.floor.setShape(prev);throw e;}
 return Object.freeze({mesh,triangles:pi.length/3,vertices:pv.length/3,oldTriangles:prev.indices.length/3,combinedTriangles:mergedI.length/3,oldSupportProbes:probes});
}
export function removeATVApronShoulder(record){
 if(!record)return;record.mesh.removeFromParent();record.mesh.geometry.dispose();
}
// The original tyre visual travel comes from the centre ray. A real tyre
// contact can instead sit on the upper edge of a supported concrete tile.
// Only limit *negative* cosmetic droop by its actual local collider witness.
// Invalid distant triangle witnesses cannot control the visible tyre.
export function validATVFloorContact(col,floor,provided=null){
 const c=provided??col.contactCollider(floor,.05);if(!c||!Number.isFinite(c.distance)||c.normal1.y>-.70)return null;
 const p=c.point1,q=c.point2,n=c.normal1,v=col.translation();
 const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,projection=dx*n.x+dy*n.y+dz*n.z;
 if(Math.hypot(dx,dy,dz)>Math.abs(c.distance)+.0025||Math.abs(projection-c.distance)>.0015||Math.hypot(p.x-v.x,p.y-v.y,p.z-v.z)>.27)return null;
 return c;
}
export function limitATVVisualDroop(r){
 for(const t of r.atv.cols.filter(x=>x.wheel!==undefined)){
  const data=r.atv.support[t.wheel];if(!data||data.travel>=0)continue;
  const c=validATVFloorContact(t.c,r.floor);if(!c)continue;
  const allowed=Math.max(0,(c.distance-.0007)/Math.abs(c.normal1.y));
  data.travel=Math.max(data.travel,-allowed);
 }
}
