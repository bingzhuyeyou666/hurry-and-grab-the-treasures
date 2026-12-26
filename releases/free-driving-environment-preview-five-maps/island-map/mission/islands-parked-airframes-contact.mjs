// Same original parked game scene meshes, not invisible proxy rectangles.
// Only outside the two actually parked aircraft we skip with a cheap bound.
// Static and vehicle-local triangle trees are prepared lazily for close contact;
// the existing world driver's fixed-step movement and collision response remain.
import * as T from 'three';
import {MOTO_RADII,motoVisualFit} from './world-bike.mjs';
import {canopyAngle} from './transfer.mjs';
const vec=()=>new T.Vector3(),box=()=>new T.Box3();
const wheels=['FrontWheel','RearWheel','frontL','frontR','rearL','rearR'];
function tree(items){
 const bounds=box();for(const i of items)bounds.union(i.bounds);
 if(items.length<=12)return {bounds,items};
 const extent=bounds.getSize(vec()),axis=extent.x>=extent.y&&extent.x>=extent.z?'x':extent.y>=extent.z?'y':'z';
 items.sort((a,b)=>a.bounds.min[axis]+a.bounds.max[axis]-b.bounds.min[axis]-b.bounds.max[axis]);
 const mid=items.length>>1;return {bounds,left:tree(items.slice(0,mid)),right:tree(items.slice(mid))};
}
function meshRows(root,world=false){
 const rows=[];root.traverseVisible(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position)return;
  const g=m.geometry,pa=g.attributes.position,ix=g.index,vs=[];
  for(let i=0;i<pa.count;i++){const p=m.getVertexPosition(i,vec());if(world)p.applyMatrix4(m.matrixWorld);vs.push(p);}
  const tris=[];for(let i=0;i+2<(ix?.count??pa.count);i+=3){
   const ids=[ix?ix.getX(i):i,ix?ix.getX(i+1):i+1,ix?ix.getX(i+2):i+2],tri=ids.map(k=>vs[k]);
   tris.push({ids,tri,bounds:box().setFromPoints(tri),name:m.name});
  }
  if(tris.length)rows.push({mesh:m,vertices:vs,triangles:tris,count:tris.length});
 });
 return rows;
}
function radius(b){
 return Math.hypot(...['x','y','z'].map(k=>Math.max(Math.abs(b.min[k]),Math.abs(b.max[k]))));
}
function vehicleProbe(source,kind){
 const root=source.clone(true);root.visible=true;root.position.set(0,0,0);root.rotation.set(0,0,0,'YXZ');
 const steer=wheels.map(n=>root.getObjectByName(n)).filter(Boolean);
 if(root.getObjectByName('door_driver_hinge'))root.getObjectByName('door_driver_hinge').rotation.y=0;
 for(const w of steer){w.rotation.x=0;w.rotation.y=0;}
 root.updateMatrixWorld(true);const broad=radius(box().setFromObject(root,true))+.28;
 return {root,kind,steer,broad,rows:null};
}
function placeTruck(v,p,g,c){
 const {root,steer}=v;root.position.set(p.x,g.y+.032,p.z);root.rotation.set(0,p.h+Math.PI,c.roll??0,'YXZ');
 for(const w of steer){
  if(w.name==='frontL'||w.name==='frontR'){w.rotation.order='YXZ';w.rotation.y=c.wheel??0;}
  const k=['frontL','frontR','rearL','rearR'].indexOf(w.name),r=w.userData.rollingRadius;
  if(k>=0&&Number.isFinite(r)&&r>0)w.rotation.x=-(c.wheelTravel?.[k]??0)/r;
 }
}
function placeBike(v,p,g,c){
 const {root,steer}=v,roll=c.roll??p.roll??0,wheel=c.wheel??0;
 const fit=motoVisualFit({front:g.front,back:g.back,lean:roll,wheel});
 root.position.set(p.x,fit.y,p.z);root.rotation.set(fit.pitch,p.h+Math.PI,roll,'YXZ');
 for(const w of steer){
  w.rotation.order='YXZ';const front=w.name==='FrontWheel';
  w.rotation.y=front?wheel:0;w.rotation.x=-(c.signedTravel??0)/MOTO_RADII[front?0:1];
 }
}
function parkedProbe(source,pose){
 const root=source.clone(true);root.visible=true;root.position.copy(pose.p);
 root.rotation.set(pose.pitch??0,pose.heading+Math.PI,pose.roll??0,'YXZ');
 const gear=root.getObjectByName('LandingGear'),canopy=root.getObjectByName('canopy_hinge');
 if(gear)gear.visible=true;if(canopy)canopy.rotation.x=pose.canopyOpen?canopyAngle(1):0;
 root.updateMatrixWorld(true);
 return {root,bounds:box().setFromObject(root,true),index:pose.index,tree:null};
}
const ray=new T.Ray(),delta=vec(),point=vec();
function crossing(a,b){
 for(let i=0;i<3;i++){
  delta.subVectors(a[(i+1)%3],a[i]);const len=delta.length();if(len<1e-9)continue;
  ray.set(a[i],delta.multiplyScalar(1/len));const at=ray.intersectTriangle(b[0],b[1],b[2],false,point);
  if(at&&at.distanceToSquared(a[i])<=len*len+1e-10)return at.toArray();
 }return null;
}
function walkTree(t,bounds,onItem,counters){
 counters.nodes++;
 if(!t.bounds.intersectsBox(bounds))return null;
 if(t.items){
  for(const x of t.items)if(x.bounds.intersectsBox(bounds)){const ans=onItem(x);if(ans)return ans;}
  return null;
 }
 return walkTree(t.left,bounds,onItem,counters)||walkTree(t.right,bounds,onItem,counters);
}
export function makeParkedAirframeContactFactory(models){
 if(!models?.[0]?.[0]?.isObject3D||!models?.[1]?.[0]?.isObject3D||
    !models?.[0]?.[1]?.isObject3D||!models?.[0]?.[2]?.isObject3D)return null;
 // Snapshot the approved stock mesh hierarchy before cockpit-only visibility
 // changes or door animation in a later use. These CPU-only clones share
 // the existing mesh data and never join the scene; there is no new model.
 const stockPlanes=[models[0][0].clone(true),models[1][0].clone(true)];
 const stockVehicles={1:models[0][1].clone(true),2:models[0][2].clone(true)};
 // Keep reusable local vehicle trees only, never an actor or world pose.
 const vehicles=new Map();
 return poses=>{
  if(poses?.length!==2)return null;
  const parked=poses.map(a=>parkedProbe(stockPlanes[a.index],a));
  const metrics={calls:0,broadRejected:0,poseQueries:0,staticBuilds:0,vehicleBuilds:0,
   maxPlaneTriangles:0,maxVehiclePairs:0,maxRayPairs:0,maxTreeNodes:0};
  function at(p,kind,ground,control={}){
   metrics.calls++;
   if(!(kind===1||kind===2)||![p.x,p.z,p.h,ground?.y].every(Number.isFinite))return null;
   if(!vehicles.has(kind))vehicles.set(kind,vehicleProbe(stockVehicles[kind],kind));
   const v=vehicles.get(kind),r=v.broad;
   const nearby=parked.filter(a=>p.x>=a.bounds.min.x-r&&p.x<=a.bounds.max.x+r&&p.z>=a.bounds.min.z-r&&p.z<=a.bounds.max.z+r);
   if(!nearby.length){metrics.broadRejected++;return null;}
   if(kind===1){if(![ground.front,ground.back].every(Number.isFinite))return null;placeBike(v,p,ground,control);}
   else placeTruck(v,p,ground,control);
   v.root.updateMatrixWorld(true);const vehicleBounds=box().setFromObject(v.root);
   const touching=nearby.filter(a=>a.bounds.intersectsBox(vehicleBounds));
   if(!touching.length){metrics.broadRejected++;return null;}
   metrics.poseQueries++;
   if(!v.rows){v.rows=meshRows(v.root).map(x=>({mesh:x.mesh,vertices:x.vertices,tree:tree(x.triangles),count:x.count}));metrics.vehicleBuilds++;}
   const rows=v.rows.map(row=>({row,world:row.tree.bounds.clone().applyMatrix4(row.mesh.matrixWorld),inverse:row.mesh.matrixWorld.clone().invert(),transformed:new Map()}));
   for(const a of touching){
    if(!a.tree){a.tree=tree(meshRows(a.root,true).flatMap(m=>m.triangles));metrics.staticBuilds++;}
    const counts={nodes:0,plane:0,pairs:0,rays:0};
    const hit=walkTree(a.tree,vehicleBounds,t=>{
     counts.plane++;
     for(const item of rows){
      if(!item.world.intersectsBox(t.bounds))continue;
      const row=item.row,clip=t.bounds.clone().applyMatrix4(item.inverse);
      const vertex=i=>{
       if(!item.transformed.has(i))item.transformed.set(i,row.vertices[i].clone().applyMatrix4(row.mesh.matrixWorld));
       return item.transformed.get(i);
      };
      const h=walkTree(row.tree,clip,local=>{
       counts.pairs++;
       const tri=local.ids.map(vertex);if(!box().setFromPoints(tri).intersectsBox(t.bounds))return null;
       counts.rays++;const pt=crossing(t.tri,tri)||crossing(tri,t.tri);
       return pt?{id:a.index===0?'parked-player-airframe':'parked-rival-airframe',point:pt,vehicle:row.mesh.name,plane:t.name,index:a.index}:null;
      },counts);
      if(h)return h;
     }
     return null;
    },counts);
    metrics.maxPlaneTriangles=Math.max(metrics.maxPlaneTriangles,counts.plane);
    metrics.maxVehiclePairs=Math.max(metrics.maxVehiclePairs,counts.pairs);
    metrics.maxRayPairs=Math.max(metrics.maxRayPairs,counts.rays);
    metrics.maxTreeNodes=Math.max(metrics.maxTreeNodes,counts.nodes);
    if(hit)return hit;
   }
   return null;
  }
  // Same parked triangle data as physical contact; camera only reads.
  // Broad phase avoids all geometry work outside the actual local models.
  function cameraNear(points,pad=.8){
   const bounds=box().setFromPoints(points).expandByScalar(pad);
   return parked.some(a=>a.bounds.intersectsBox(bounds));
  }
  function cameraRay(from,to,sweep=false){
   const dir=to.clone().sub(from),len=dir.length();if(len<1e-8)return null;
   const bounds=box().setFromPoints([from,to]);
   const r=new T.Ray(from,dir.multiplyScalar(1/len)),pt=vec(),counts={nodes:0};
   let best=null;
   for(const a of parked){
    if(!a.bounds.intersectsBox(bounds))continue;
    if(!a.tree){a.tree=tree(meshRows(a.root,true).flatMap(m=>m.triangles));metrics.staticBuilds++;}
    walkTree(a.tree,bounds,t=>{
     const hit=r.intersectTriangle(t.tri[0],t.tri[1],t.tri[2],false,pt);
     if(hit){
      const d=hit.distanceTo(from),near=sweep?.001:.025,end=sweep?.001:.02;
      if(d>near&&d<len-end&&(!best||d<best.distance))best={index:a.index,mesh:t.name,point:hit.toArray(),distance:d};
     }
     return null;
    },counts);
   }
   return best;
  }
  return Object.freeze({at,cameraNear,cameraRay,stats:()=>({...metrics})});
 };
}
