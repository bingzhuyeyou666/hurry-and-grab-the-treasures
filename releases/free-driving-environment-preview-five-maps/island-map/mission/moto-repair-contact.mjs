import * as T from 'three';
import {motoWheelAngle,motoWheelDistance} from './world-bike.mjs';
const vec=()=>new T.Vector3(),box=()=>new T.Box3();
const angle=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x));
const mix=(x,y,t)=>x+(y-x)*t;
export function repairCasePose(spec,tick){
 const seconds=tick/60;
 return {yaw:seconds*.96,y:.175+Math.sin(seconds*3+spec.s)*.042};
}
// Precomputed triangle trees of the original local stock meshes. World
// bounds reject distant approaches; local tree queries only transform
// nearby leaf triangles. No new pickup radius or simplified visual body.
function tree(items){
 const bounds=box();for(const i of items)bounds.union(i.bounds);
 if(items.length<=12)return {bounds,items};
 const size=bounds.getSize(vec()),k=size.x>=size.y&&size.x>=size.z?'x':size.y>=size.z?'y':'z';
 items.sort((a,b)=>a.bounds.min[k]+a.bounds.max[k]-b.bounds.min[k]-b.bounds.max[k]);
 const half=items.length>>1;
 return {bounds,left:tree(items.slice(0,half)),right:tree(items.slice(half))};
}
function compile(root){
 const rows=[];root.traverseVisible(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position)return;
  const g=m.geometry,pa=g.attributes.position,ix=g.index,v=[];
  for(let i=0;i<pa.count;i++)v.push(m.getVertexPosition(i,vec()).clone());
  const tris=[];
  for(let i=0;i+2<(ix?.count??pa.count);i+=3){const ids=[ix?ix.getX(i):i,ix?ix.getX(i+1):i+1,ix?ix.getX(i+2):i+2];
   tris.push({ids,bounds:box().setFromPoints(ids.map(j=>v[j]))})}
  if(tris.length)rows.push({m,v,tree:tree(tris),count:tris.length});
 });return rows;
}
const maxRadius=b=>Math.hypot(Math.max(Math.abs(b.min.x),Math.abs(b.max.x)),Math.max(Math.abs(b.min.y),Math.abs(b.max.y)),Math.max(Math.abs(b.min.z),Math.abs(b.max.z)));
export function makeMotoRepairContact(motoSource,caseSource){
 const moto=motoSource.clone(true),piece=caseSource.clone(true),itemRoot=new T.Group();
 moto.visible=piece.visible=true;itemRoot.add(piece);piece.scale.setScalar(.99);
 const front=moto.getObjectByName('FrontWheel'),rear=moto.getObjectByName('RearWheel');
 if(!front||!rear)throw Error('Original motorcycle wheel pivots unavailable');
 const bikeRows=compile(moto),caseRows=compile(piece);moto.position.set(0,0,0);moto.rotation.set(0,0,0);moto.updateMatrixWorld(true);
 piece.position.set(0,0,0);itemRoot.updateMatrixWorld(true);
 // Conservative 3D broad radius, not a collection condition. Additional
 // allowance covers rotation around the actual original wheel pivots.
 const reach=maxRadius(box().setFromObject(moto,true))+maxRadius(box().setFromObject(piece,true))+.18;
 const metrics={bikeTriangles:bikeRows.reduce((a,b)=>a+b.count,0),caseTriangles:caseRows.reduce((a,b)=>a+b.count,0),reach,
  sweeps:0,poses:0,broadRejected:0,maxBikeCandidates:0,maxCaseCandidates:0,maxPairVisits:0,maxRayPairs:0,maxTreeNodes:0};
 const worldBounds=rows=>{const all=box();for(const row of rows)all.union(row.tree.bounds.clone().applyMatrix4(row.m.matrixWorld));return all};
 function query(rows,clip,counters){
  const out=[];for(const row of rows){
   if(!row.tree.bounds.clone().applyMatrix4(row.m.matrixWorld).intersectsBox(clip))continue;
   const local=clip.clone().applyMatrix4(row.m.matrixWorld.clone().invert()),transformed=new Map();
   const vertex=i=>{if(!transformed.has(i))transformed.set(i,row.v[i].clone().applyMatrix4(row.m.matrixWorld));return transformed.get(i)};
   const walk=node=>{counters.nodes++;if(!node.bounds.intersectsBox(local))return;
    if(node.items)for(const t of node.items){if(!t.bounds.intersectsBox(local))continue;const tri=t.ids.map(vertex),bounds=box().setFromPoints(tri);if(bounds.intersectsBox(clip))out.push({tri,bounds,name:row.m.name})}
    else{walk(node.left);walk(node.right)}
   };walk(row.tree);
  }return out
 }
 const ray=new T.Ray(),direction=vec(),point=vec();
 function cross(a,b){for(let j=0;j<3;j++){
  direction.subVectors(a[(j+1)%3],a[j]);const d=direction.length();if(d<1e-9)continue;
  ray.set(a[j],direction.multiplyScalar(1/d));const hit=ray.intersectTriangle(b[0],b[1],b[2],false,point);
  if(hit&&hit.distanceToSquared(a[j])<=d*d+1e-10)return hit.toArray()
 }return null}
 const near=(p,item)=>item?.type==='repair'&&Math.hypot(p.x-item.x,p.z-item.z)<=reach+.08&&Math.abs(p.visualY-3)<1.1;
 function at(p,item,tick){
  if(!near(p,item)||![p.x,p.z,p.visualY,p.h,p.pitch,p.roll,p.wheel,p.signedTravel,item.x,item.z,item.s,item.h,tick].every(Number.isFinite)){metrics.broadRejected++;return null}
  metrics.poses++;
  moto.position.set(p.x,p.visualY,p.z);moto.rotation.set(p.pitch,p.h+Math.PI,p.roll,'YXZ');
  front.rotation.set(motoWheelAngle(p,0),p.wheel,front.rotation.z,'YXZ');
  rear.rotation.set(motoWheelAngle(p,1),0,rear.rotation.z,'YXZ');moto.updateMatrixWorld(true);
  const q=repairCasePose(item,tick);itemRoot.position.set(item.x,3.041,item.z);itemRoot.rotation.y=item.h+Math.PI;
  piece.rotation.y=q.yaw;piece.position.y=q.y;itemRoot.updateMatrixWorld(true);
  const counters={nodes:0},itemBounds=worldBounds(caseRows),bikeBounds=worldBounds(bikeRows);
  if(!itemBounds.intersectsBox(bikeBounds)){metrics.broadRejected++;return null}
  const bike=query(bikeRows,itemBounds,counters);if(!bike.length){metrics.maxTreeNodes=Math.max(metrics.maxTreeNodes,counters.nodes);return null}
  const clip=box();for(const row of bike)clip.union(row.bounds);
  const itemTris=query(caseRows,clip,counters);
  metrics.maxBikeCandidates=Math.max(metrics.maxBikeCandidates,bike.length);metrics.maxCaseCandidates=Math.max(metrics.maxCaseCandidates,itemTris.length);
  metrics.maxTreeNodes=Math.max(metrics.maxTreeNodes,counters.nodes);let pairs=0,tests=0,hit=null;
  // A second small, world-space tree covers only the already localized
  // case triangles. It bounds pair work even for a close non-contact pass.
  const itemTree=itemTris.length?tree(itemTris):null;
  const match=(node,b)=>{
   if(!node.bounds.intersectsBox(b.bounds))return null;
   if(!node.items)return match(node.left,b)||match(node.right,b);
   for(const a of node.items){pairs++;if(!a.bounds.intersectsBox(b.bounds))continue;
    tests++;const point=cross(a.tri,b.tri)||cross(b.tri,a.tri);
    if(point)return {vehicle:b.name,item:a.name,point}
   }return null
  };
  if(itemTree)for(const b of bike){hit=match(itemTree,b);if(hit)break}
  metrics.maxPairVisits=Math.max(metrics.maxPairVisits,pairs);metrics.maxRayPairs=Math.max(metrics.maxRayPairs,tests);
  return hit;
 }
 function sweep(a,b,item,tick){
  metrics.sweeps++;
  if(!near(a,item)&&!near(b,item)){metrics.broadRejected++;return null}
  const d=Math.hypot(b.x-a.x,b.z-a.z),yaw=angle(a.h,b.h);
  if(d>.4||Math.abs(yaw)>.35)return at(b,item,tick);
  const parts=Math.max(1,Math.ceil(d/.018),Math.ceil(Math.abs(yaw)/.035),Math.ceil(Math.abs(b.roll-a.roll)/.035),Math.ceil(Math.abs(b.wheel-a.wheel)/.035));
  for(let j=0;j<=parts;j++){
   const t=j/parts,p={x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),h:a.h+yaw*t,visualY:mix(a.visualY,b.visualY,t),pitch:mix(a.pitch,b.pitch,t),roll:mix(a.roll,b.roll,t),wheel:mix(a.wheel,b.wheel,t),signedTravel:mix(a.signedTravel,b.signedTravel,t),wheelTravel:[0,1].map(i=>mix(motoWheelDistance(a,i),motoWheelDistance(b,i),t))};
   const hit=at(p,item,tick-1+t);if(hit)return {...hit,tick:tick-1+t,pose:p};
  }return null
 }
 return {at,sweep,near,stats:()=>({...metrics})};
}
