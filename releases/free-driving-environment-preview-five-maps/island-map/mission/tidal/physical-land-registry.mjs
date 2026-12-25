// Optional Tide Port real pickup land stage: practice and formal trial. Exact original visible
// static sources, continuous concrete surfaces and existing physical
// geometry share one authority. No route driver, invisible wall or gameplay
// scoring is introduced. Geometry arrays are generated only on entry.
import * as T from 'three';
import {deck,axis,width,V} from './routes.mjs';
import {portSlabVertical} from './approach-art.mjs';
const registeredLand=new WeakMap();
export function registerPickupPracticeLand(R,r,art){
 const source=deck(),verts=Array.from(source.position),indices=Array.from(source.index),baseTris=indices.length/3;
 if(!art?.scene||art.slabs?.length!==4||!art.proceduralMeshes?.length||!art.paving?.physicalTop?.length)throw Error('Actual complete port practice static sources required');
 const visualScene=art.scene;visualScene.updateMatrixWorld(true);
 // Verify the four shared source box transforms against actual instances.
 // No nominal rectangle invents support beyond its visible concrete face.
 const slabMatches=new Map();
 for(const m of art.proceduralMeshes){
  if(m.geometry.type!=='BoxGeometry')continue;
  const mat=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();
  for(let i=0;i<m.count;i++){
   m.getMatrixAt(i,mat);mat.premultiply(m.matrixWorld);mat.decompose(p,q,scale);
   for(const [n,[x,s,w,d]]of art.slabs.entries()){
    if(Math.abs(p.x-x)>1e-5||Math.abs(p.y-portSlabVertical.centre)>1e-5||Math.abs(p.z+s)>1e-5||
      Math.abs(scale.x-w)>1e-5||Math.abs(scale.y-portSlabVertical.height)>1e-5||Math.abs(scale.z-d)>1e-5||Math.abs(q.w)<.999999)continue;
    if(slabMatches.has(n))throw Error('duplicate concrete source instance');
    slabMatches.set(n,{x0:x-w/2,x1:x+w/2,z0:-s-d/2,z1:-s+d/2});
   }
  }
 }
 if(slabMatches.size!==art.slabs.length)throw Error('actual concrete support declaration differs from draw geometry');
 const rectangles=art.slabs.map((_,i)=>slabMatches.get(i));
 const supportTop=portSlabVertical.centre+portSlabVertical.height/2;
 const pad=1.30;
 const domain=b=>rectangles.some(q=>b.min.x<=q.x1+pad&&b.max.x>=q.x0-pad&&b.min.z<=q.z1+pad&&b.max.z>=q.z0-pad)||
  [b.min.z,b.max.z,(b.min.z+b.max.z)*.5].some(z=>{
   const s=-z;if(s<0||s>242)return false;
   return ['bank','yard'].some(id=>b.min.x<=axis(id,s)+width(id,s)+pad&&b.max.x>=axis(id,s)-width(id,s)-pad);
  });
 const push=(buf,p)=>{const n=buf.v.length/3;for(const a of p)buf.v.push(a.x,a.y,a.z);buf.i.push(n,n+1,n+2);};
 const topMesh={v:verts,i:indices};
 for(const q of rectangles){
  const a=new T.Vector3(q.x0,supportTop,q.z0),b=new T.Vector3(q.x0,supportTop,q.z1),c=new T.Vector3(q.x1,supportTop,q.z0),d=new T.Vector3(q.x1,supportTop,q.z1);
  push(topMesh,[a,b,c]);push(topMesh,[c,b,d]);
 }
 const tiles=art.paving.mesh;
 visualScene.updateMatrixWorld(true);
 let actualPaving=0,servicePaving=0,lowPhysicalSupport=0,gantryPhysicalSupport=0,streetPhysicalSupport=0;
 const P=tiles.geometry.attributes.position;
 for(const i of art.paving.physicalTop){
  const t=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(P,i+j).applyMatrix4(tiles.matrixWorld));
  const y=t[0].y;
  if(!t.every(a=>(Math.abs(a.y-(supportTop+.011))<.00002||Math.abs(a.y-(supportTop+.022))<.00002)&&rectangles.some(q=>a.x>=q.x0-.00001&&a.x<=q.x1+.00001&&a.z>=q.z0-.00001&&a.z<=q.z1+.00001)))throw Error('concrete paving must be supported by the same visible slab');
  push(topMesh,t);if(Math.abs(y-(supportTop+.011))<.00002)actualPaving++;else servicePaving++;
 }
 if(actualPaving+servicePaving!==art.paving.physicalTop.length)throw Error('incomplete concrete source');
 
 const old=[];
 for(const [h,o] of r.refs){
  const c=r.world.getCollider(h);if(!c?.isEnabled()||!o.center||!o.half||o.type==='gate')continue;
  const p=c.translation(),rot=c.rotation(),q=new T.Quaternion(rot.x,rot.y,rot.z,rot.w);
  const b=new T.Box3(new T.Vector3(-o.half.x,-o.half.y,-o.half.z),new T.Vector3(o.half.x,o.half.y,o.half.z));
  b.applyMatrix4(new T.Matrix4().compose(new T.Vector3(p.x,p.y,p.z),q,new T.Vector3(1,1,1)));
  const inv=q.clone().invert(),cc=new T.Vector3(p.x,p.y,p.z),half=o.half;
  const contains=v=>{const local=new T.Vector3(v.x,v.y,v.z).sub(cc).applyQuaternion(inv);return Math.abs(local.x)<=half.x+.00003&&Math.abs(local.y)<=half.y+.00003&&Math.abs(local.z)<=half.z+.00003;};
  old.push({c,b,contains});
 }
 const groups=new Map(),counts={},excluded={alreadyCovered:0,decorBelow:0,decorative:0,nonStatic:0},stats={objects:0,triangles:0,uniqueBuckets:0};
 // Explicit scene ownership. A static-source reference list is returned
 // by the actual production builders. No vehicle, rival, player, dynamic
 // gate, trees/sprites, ocean, FX, or arbitrary scene-name search is admitted.
 const staticOwners=new Map();
 for(const m of art.proceduralMeshes)staticOwners.set(m,'original-procedural');
 for(const p of art.freightMeshes)staticOwners.set(p.mesh,'潮汐货港 · '+p.kind);
 art.streetRoot?.traverse(m=>{if(m.isMesh)staticOwners.set(m,'actual-dock-street');});
 for(const root of art.warehouseRoots)root.traverse(m=>{if(m.isMesh)staticOwners.set(m,'actual-warehouse');});
 if(art.gantryBed)staticOwners.set(art.gantryBed,'gantry-support');
 const tmp=new T.Matrix4(),center=new T.Vector3();let duplicateTris=0;
 function collect(m,matrix,kind){
  const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox.clone().applyMatrix4(matrix);
  if(!domain(b)){excluded.decorBelow++;return;}
  // The R57 gantry has a merged, genuinely constructed concrete load
  // bed; take its own upward faces, not the decorative rail paint or a
  // guessed bounding plane. These thin structural slabs overlap the
  // existing hard quay at their authored elevations.
  if(kind==='gantry-support'||kind==='actual-dock-street'&&m.userData?.portPracticeSupport===true){
   const pa=g.attributes.position,ix=g.index,n=ix?ix.count:pa.count;
   for(let j=0;j<n;j+=3){
    const t=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pa,ix?ix.getX(j+k):j+k).applyMatrix4(matrix));
    const y=t[0].y,normal=new T.Vector3().subVectors(t[1],t[0]).cross(new T.Vector3().subVectors(t[2],t[0]));
    if(normal.y>.000001&&y>supportTop+(kind==='gantry-support'?.012:.005)&&y<=1.60&&t.every(v=>Math.abs(v.y-y)<.00005&&rectangles.some(q=>v.x>=q.x0-.001&&v.x<=q.x1+.001&&v.z>=q.z0-.001&&v.z<=q.z1+.001))){
     push(topMesh,t);if(kind==='gantry-support')gantryPhysicalSupport++;else streetPhysicalSupport++;
    }
   }
  }
  // Actual shallow concrete/metal top surfaces connected to a verified slab.
  // Paint and decals (<0.035 height) never acquire load-bearing status.
  const low=m.isInstancedMesh&&kind==='original-procedural'&&m.geometry.type==='BoxGeometry'&&
   b.min.y>=supportTop-.18&&b.min.y<=V+.06&&b.max.y>supportTop+.025&&b.max.y<=1.60&&b.max.y-b.min.y>.038&&b.max.x-b.min.x>.12&&b.max.z-b.min.z>.12&&
   rectangles.some(q=>b.min.x>=q.x0-.001&&b.max.x<=q.x1+.001&&b.min.z>=q.z0-.001&&b.max.z<=q.z1+.001);
  if(low){
   const p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count;
   for(let j=0;j<n;j+=3){
    const t=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,ix?ix.getX(j+k):j+k).applyMatrix4(matrix));
    if(t.every(v=>Math.abs(v.y-b.max.y)<.00005)){push(topMesh,t);lowPhysicalSupport++;}
   }
  }
  if(b.max.y<1.59||b.min.y>3.60){excluded.decorBelow++;return;}
  const near=old.filter(o=>o.b.intersectsBox(b));
  const corners=[b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].flatMap(y=>[b.min.z,b.max.z].map(z=>({x,y,z}))));
  if(near.some(o=>corners.every(p=>o.contains(p)))){excluded.alreadyCovered++;return;}
  b.getCenter(center);
  // Spatial grouping retains the static triangles, not an AABB or invisible box.
  const id=kind+':'+Math.floor(center.x/12)+':'+Math.floor(center.z/16);
  let group=groups.get(id);if(!group)groups.set(id,group={v:[],i:[],objects:0});
  const pa=g.attributes.position,ix=g.index,n=ix?ix.count:pa.count;
  let added=0;
  for(let j=0;j<n;j+=3){
   const t=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pa,ix?ix.getX(j+k):j+k).applyMatrix4(matrix));
   if(Math.max(...t.map(p=>p.y))<1.57||Math.min(...t.map(p=>p.y))>3.60)continue;
   if(near.some(o=>t.every(v=>o.contains(v)))){duplicateTris++;continue;}
   if(new T.Vector3().subVectors(t[1],t[0]).cross(new T.Vector3().subVectors(t[2],t[0])).lengthSq()<1e-12)continue;
   push(group,t);added++;
  }
  if(added){stats.objects++;stats.triangles+=added;group.objects++;counts[kind]??={objects:0,triangles:0};counts[kind].objects++;counts[kind].triangles+=added;}
 }
 visualScene.traverseVisible(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position)return;
  const family=staticOwners.get(m);if(!family){excluded.nonStatic++;return;}
  const materials=Array.isArray(m.material)?m.material:[m.material];
  if(m.geometry.type==='PlaneGeometry'||materials.every(mat=>mat&&(mat.alphaTest>0||mat.transparent&&mat.depthWrite===false))){
   excluded.decorative++;return;
  }
  if(m.isInstancedMesh)for(let i=0;i<m.count;i++){m.getMatrixAt(i,tmp);tmp.premultiply(m.matrixWorld);collect(m,tmp,family);}
  else collect(m,m.matrixWorld,family);
 });
 const handles=[];
 for(const [id,g] of groups){
  if(!g.i.length)continue;
  const col=r.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(g.v),new Uint32Array(g.i),R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.25));
  r.refs.set(col.handle,{id:'actual-visual-'+id,type:'visual-exact-static'});handles.push(col.handle);stats.uniqueBuckets++;
 }
 r.floor.setShape(new R.TriMesh(new Float32Array(verts),new Uint32Array(indices),R.TriMeshFlags.FIX_INTERNAL_EDGES));
 const record=Object.freeze({rectangles:Object.freeze(rectangles),baseTris,groundTriangles:indices.length/3,
  actualPaving,servicePaving,lowPhysicalSupport,gantryPhysicalSupport,streetPhysicalSupport,oldColliders:old.length,duplicateTris,
  stats:Object.freeze(stats),counts:Object.freeze(counts),excluded:Object.freeze(excluded)});
 registeredLand.set(record,{owner:r,handles,source});
 return record;
}
// The formal truck alone owns this additional land registration. Remove the
// actual added colliders once, restore the exact original deck on the same
// floor handle, and leave all original and current non-land fixtures alone.
export function releasePickupLand(R,r,record){
 const q=registeredLand.get(record);if(!q)return false;
 if(q.owner!==r)throw Error('Port land registration owner mismatch');
 for(const h of q.handles){
  const col=r.world.getCollider(h);
  if(!col||r.refs.get(h)?.type!=='visual-exact-static')throw Error('Port land registration collider mismatch');
 }
 for(const h of q.handles){r.world.removeCollider(r.world.getCollider(h),true);r.refs.delete(h);}
 r.floor.setShape(new R.TriMesh(q.source.position,q.source.index,R.TriMeshFlags.FIX_INTERNAL_EDGES));
 registeredLand.delete(record);return true;
}
