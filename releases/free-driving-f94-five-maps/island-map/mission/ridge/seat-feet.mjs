import {Vector3} from 'three';
import {bindDockBoots} from '../dock-boot-fit.mjs';

// Only after the already validated stern touchdown. The neutral leg endpoints
// are both at the original hull's moulded graphite/slate footwells, below
// the old air gap. Use the identical leg rotation in the static riding model.
export const ridgeSeatFit=Object.freeze({outer:.067,down:.152,forward:.008,leftAt:.60,rightAt:.66});
const get=(a,i,d)=>[a.getX,a.getY,a.getZ,a.getW][d].call(a,i);
export function buildRidgeFootwellSeat(rig,baked){
 let skinned,staticBody;
 rig.traverse(o=>{if(o.isSkinnedMesh)skinned=o;});
 baked.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)staticBody=o;});
 if(!skinned||!staticBody||!rig.hasOwnProperty('clip'))return null;
 const old=staticBody.geometry,src=skinned.geometry.attributes,dst=old.attributes;
 if(!src.color||!dst.color||src.color.count!==dst.color.count||src.position.count!==dst.position.count||
    !src.normal||!dst.normal||!src.skinIndex||!src.skinWeight)return null;
 if(src.color.array.length!==dst.color.array.length||!src.color.array.every((v,i)=>v===dst.color.array[i]))return null;
 // Identify the complete descendant sets, so adjacent weighted material
 // triangles move together and no geometry in the hands/torso is repainted.
 const thighs=new Set([rig.getObjectByName('ThighL'),rig.getObjectByName('ThighR')]);
 if(thighs.has(undefined))return null;
 const ids=new Set();
 skinned.skeleton.bones.forEach((b,j)=>{
  for(let p=b;p&&p!==rig;p=p.parent)if(thighs.has(p)){ids.add(j);break;}
 });
 const indices=[];
 for(let i=0;i<src.position.count;i++){
  for(let k=0;k<4;k++)if(get(src.skinWeight,i,k)>1e-6&&ids.has(get(src.skinIndex,i,k))){
   indices.push(i);break;
  }
 }
 if(!indices.length||indices.length>src.position.count*.52)return null;
 const fit=bindDockBoots(rig,ridgeSeatFit);
 if(!fit.restore)return null;
 const wasVisible=rig.visible;
 const a=new Vector3(),b=new Vector3(),n=new Vector3();
 rig.clip('RideSki',0);
 rig.updateMatrixWorld(true);baked.updateMatrixWorld(true);skinned.skeleton.update();
 const vertex=(i,out)=>{
  skinned.getVertexPosition(i,out).applyMatrix4(skinned.matrixWorld);
  return staticBody.worldToLocal(out);
 };
 const base=new Float32Array(indices.length*3);
 for(let j=0;j<indices.length;j++){
  const i=indices[j];
  vertex(i,a);b.fromBufferAttribute(dst.position,i);
  // Original assets have the same authored riding pose and topology; fail
  // closed if replaced or wrapped in a different coordinate system.
  if(a.distanceTo(b)>.00035){rig.visible=wasVisible;return null;}
  a.toArray(base,j*3);
 }
 if(!fit(1)){rig.visible=wasVisible;return null;}
 skinned.skeleton.update();
 const g=old.clone(),pos=g.attributes.position,normal=g.attributes.normal;
 for(let j=0;j<indices.length;j++){
  const i=indices[j];vertex(i,a);b.fromArray(base,j*3);
  const dep=a.clone().sub(b);a.fromBufferAttribute(dst.position,i).add(dep);
  pos.setXYZ(i,a.x,a.y,a.z);
  // Apply the same exact linear skin map to the normal direction, then
  // recollect it in the static player's geometry space.
  a.fromBufferAttribute(src.position,i);n.fromBufferAttribute(src.normal,i).add(a);
  skinned.applyBoneTransform(i,a);skinned.applyBoneTransform(i,n);
  a.applyMatrix4(skinned.matrixWorld);n.applyMatrix4(skinned.matrixWorld);
  staticBody.worldToLocal(a);staticBody.worldToLocal(n);
  n.sub(a).normalize();normal.setXYZ(i,n.x,n.y,n.z);
 }
 pos.needsUpdate=normal.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 staticBody.geometry=g;
 fit.restore();rig.visible=wasVisible;
 return fit;
}
