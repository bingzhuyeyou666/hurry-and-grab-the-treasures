// Original fictional motorcycle and existing fixed valley cargo only.
// Precompute regions directly from the actual rendered meshes. A wheel's
// local swept bounds cover every spin at its actual steering pivot; the
// other twenty stock mesh groups retain their individual bounding boxes.
// The old road, player steering, support, damage and rival rules stay put.
import * as T from 'three';
import {motoVisualFit} from './world-bike.mjs';
import {OBSTACLES} from './course.mjs';

export function makeMotoValleyCargoContact(source,hazard){
 const spec=OBSTACLES.find(q=>q.id==='valley-crates');
 if(!source||!hazard||hazard.name!=='hazard:'+spec.id)return null;
 const model=source.clone(true);model.visible=true;model.position.set(0,0,0);model.rotation.set(0,0,0);model.updateMatrixWorld(true);
 const front=model.getObjectByName('FrontWheel'),rear=model.getObjectByName('RearWheel');
 if(!front||!rear)return null;
 const wheels=[front,rear],frontZ=front.rotation.z,rearZ=rear.rotation.z,rows=[];
 model.traverseVisible(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position)return;
  for(let a=m;a;a=a.parent)if(wheels.includes(a))return;
  m.geometry.computeBoundingBox();rows.push({mesh:m,bounds:m.geometry.boundingBox.clone()});
 });
 if(!rows.length)return null;
 const v=new T.Vector3(),mx=new T.Matrix4();
 for(const wheel of wheels){
  const local=wheel.matrixWorld.clone().invert();let min=Infinity,max=-Infinity,radius=0;
  wheel.traverseVisible(m=>{
   if(!m.isMesh||!m.geometry?.attributes.position)return;
   mx.multiplyMatrices(local,m.matrixWorld);
   for(let i=0;i<m.geometry.attributes.position.count;i++){
    m.getVertexPosition(i,v).applyMatrix4(mx);
    min=Math.min(min,v.x);max=Math.max(max,v.x);radius=Math.max(radius,Math.hypot(v.y,v.z));
   }
  });
  if(!(radius>0)||!Number.isFinite(min)||!Number.isFinite(max))return null;
  rows.push({mesh:wheel,bounds:new T.Box3(new T.Vector3(min,-radius,-radius),new T.Vector3(max,radius,radius))});
 }
 // The authored solid's actual scene transform and mesh bounds must fit
 // the existing X/Z collision envelope. Keep that envelope, with the
 // observed .7345u visible height and a small conservative top allowance.
 hazard.updateMatrixWorld(true);
 const inverse=hazard.matrixWorld.clone().invert(),art=new T.Box3(),b=new T.Box3();
 hazard.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry?.attributes.position)return;
  o.geometry.computeBoundingBox();
  mx.multiplyMatrices(inverse,o.matrixWorld);art.union(b.copy(o.geometry.boundingBox).applyMatrix4(mx));
 });
 if(art.isEmpty()||art.min.x<-spec.halfWidth-.001||art.max.x>spec.halfWidth+.001||
    art.min.z<-spec.halfLength-.001||art.max.z>spec.halfLength+.001||
    art.min.y<-.001||art.max.y>.77)return null;
 const target=new T.Box3(new T.Vector3(-spec.halfWidth,0,-spec.halfLength),
                         new T.Vector3(spec.halfWidth,.77,spec.halfLength)).expandByScalar(.002);
 // The actual fixed-step lean can change by at most 3.2/60 rad on
 // collision (less while moving). Sample its conservative local interval
 // with 0.002u between-sample margin and the same actual wheel support.
 // No geometry scan or new scene mesh in the narrow query.
 const stats={calls:0,samples:0,partCount:rows.length,maxRows:0};
 function contact(p,ground,obstacle,wheel){
  if(obstacle?.id!==spec.id||![p?.x,p?.z,p?.h,p?.roll,ground?.front,ground?.back,wheel].every(Number.isFinite))return null;
  stats.calls++;
  for(const lean of [p.roll-.054,p.roll,p.roll+.054]){
   const fit=motoVisualFit({front:ground.front,back:ground.back,lean,wheel});
   model.position.set(p.x,fit.y,p.z);model.rotation.set(fit.pitch,p.h+Math.PI,lean,'YXZ');
   front.rotation.set(0,wheel,frontZ,'YXZ');rear.rotation.set(0,0,rearZ,'YXZ');model.updateMatrixWorld(true);
   stats.samples++;let n=0;
   for(const row of rows){
    n++;mx.multiplyMatrices(inverse,row.mesh.matrixWorld);
    if(b.copy(row.bounds).applyMatrix4(mx).intersectsBox(target)){stats.maxRows=Math.max(stats.maxRows,n);return true;}
   }
   stats.maxRows=Math.max(stats.maxRows,n);
  }
  return false;
 }
 contact.stats=()=>({...stats});
 return contact;
}
