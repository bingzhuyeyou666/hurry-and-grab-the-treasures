/** Run: node island-map/mission/audit-parked.mjs path/to/clearance.json
 * Reconstruct this one terminal pose. Ignore spinning wheels (phase not logged).
 * A strict segment-through-face hit proves non-coplanar triangle intersection.
 * A miss cannot certify that wheels, coplanar faces, or other moments are clear.
 */
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {strict as A} from 'node:assert';
const {centres}=JSON.parse(readFileSync(process.argv[2],'utf-8'));
const d=readFileSync(new URL('./fleet/pickup-v04.glb',import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength),'');
const meshes=centres.map(p=>{
 A.equal(p.kind,2);
 scene.scale.setScalar(.394);scene.position.set(p.x,p.y,p.z);scene.rotation.set(0,p.h+Math.PI,0,'YXZ');
 scene.updateMatrixWorld(true);
 const tris=[];
 scene.traverse(o=>{
  if(!o.isMesh||/alloy_rim/.test(o.name))return;
  const {index,attributes:{position}}=o.geometry;
  for(let i=0;i<(index?.count??position.count);i+=3){
   const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(o.matrixWorld));
   const box=new T.Box3().setFromPoints(v);
   tris.push({name:o.name,box,v,i:i/3})
  }
 });
 return tris
});
const limits=meshes.map(rows=>rows.reduce((box,t)=>box.union(t.box),new T.Box3()));
const [a,b]=meshes.map((rows,i)=>rows.filter(t=>t.box.intersectsBox(limits[1-i])));
function pierced(test,face){
 const v=test.v,r=new T.Ray(),at=new T.Vector3(),tri=new T.Triangle(...face.v);
 for(let i=0;i<3;++i){
  const start=v[i],end=v[(i+1)%3];
  r.origin.copy(start);r.direction.copy(end).sub(start).normalize();
  if(!r.intersectTriangle(...face.v,false,at))continue;
  if(at.distanceTo(start)<=1e-7||at.distanceTo(start)>=end.distanceTo(start)-1e-7)continue;
  const bary=tri.getBarycoord(at,new T.Vector3());
  if(!bary||Math.min(...bary.toArray())<1e-6)continue;
  return {edgeOf:[test.name,test.i,i],face:[face.name,face.i],point:at.toArray(),bary:bary.toArray()}
 }
}
let count=0,first;
for(const x of a)for(const y of b){
 if(!x.box.intersectsBox(y.box))continue;
 const hit=pierced(x,y)||pierced(y,x);
 if(hit){++count;first??=hit}
}
console.log(JSON.stringify({sample:'Straight two-pickup end pose; static shells only, wheels omitted',trianglesInOtherShellBounds:[a.length,b.length],nonCoplanarTrianglePairs:count,first},null,2))
