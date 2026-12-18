import {Quaternion,Vector3} from 'three';
const sides=['L','R'],clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
// Measured along the actual two moulded footwell strips of water-ski.glb.
// Offsets in the original rig metres; no vehicle motion or floor/collider change.
export const dockBootFit=Object.freeze({outer:.067,down:.139,forward:.008,leftAt:.70,rightAt:.76});
export function legSolution(hip,knee,ankle,goal){
 const a=hip.distanceTo(knee),b=knee.distanceTo(ankle),delta=goal.clone().sub(hip);
 if(delta.lengthSq()<1e-10||a<1e-5||b<1e-5)return null;
 const d=clamp(delta.length(),Math.abs(a-b)+.0007,a+b-.0007),axis=delta.normalize();
 const plane=knee.clone().sub(hip);plane.addScaledVector(axis,-plane.dot(axis));
 if(plane.lengthSq()<1e-8)return null;
 const along=(a*a-b*b+d*d)/(2*d);
 return {knee:hip.clone().addScaledVector(axis,along).addScaledVector(plane.normalize(),Math.sqrt(Math.max(0,a*a-along*along))),
  ankle:hip.clone().addScaledVector(axis,d)};
}
export function bindDockBoots(rig){
 const legs=sides.map(s=>['Thigh','Shin','Foot'].map(part=>rig.getObjectByName(part+s)));
 if(legs.some(row=>row.some(x=>!x)))return ()=>false;
 const p0=new Vector3(),p1=new Vector3(),p2=new Vector3(),goal=new Vector3();
 const base=new Quaternion(),ankleRotation=new Quaternion(),parent=new Quaternion(),b=new Quaternion();
 const ux=new Vector3(),vy=new Vector3();
 function aim(joint,from,to){
  ux.copy(from).normalize();vy.copy(to).normalize();
  joint.getWorldQuaternion(base);joint.parent.getWorldQuaternion(parent).invert();
  joint.quaternion.copy(b.setFromUnitVectors(ux,vy).multiply(base).premultiply(parent));
  joint.updateMatrixWorld(true);
 }
 const saved=legs.map(row=>row.map(()=>new Quaternion()));let changed=false;
 const fit=(u)=>{
  if(u<=dockBootFit.leftAt)return false;
  let moved=false;
  legs.forEach((row,i)=>row.forEach((bone,j)=>saved[i][j].copy(bone.quaternion)));
  rig.updateMatrixWorld(true);
  for(let i=0;i<2;i++){
   const start=i?dockBootFit.rightAt:dockBootFit.leftAt,w=ease((u-start)/(1-start));
   if(w<=0)continue;
   const [hip,knee,foot]=legs[i];
   hip.getWorldPosition(p0);knee.getWorldPosition(p1);foot.getWorldPosition(p2);
   foot.getWorldQuaternion(ankleRotation);
   const sign=i?1:-1;
   rig.worldToLocal(goal.copy(p2));
   goal.x+=sign*dockBootFit.outer*w;goal.y-=dockBootFit.down*w;goal.z-=dockBootFit.forward*w;
   rig.localToWorld(goal);
   const solve=legSolution(p0,p1,p2,goal);if(!solve)continue;
   aim(hip,p1.clone().sub(p0),solve.knee.clone().sub(p0));
   const shinAt=knee.getWorldPosition(p1),footAt=foot.getWorldPosition(p2);
   aim(knee,footAt.clone().sub(shinAt),solve.ankle.clone().sub(shinAt));
   knee.getWorldQuaternion(parent).invert();
   foot.quaternion.copy(ankleRotation.premultiply(parent));foot.updateMatrixWorld(true);
   moved=true;
  }
  changed=moved;return moved;
 };
 // The animation mixer can skip writing its same-tick cached values. Restore
 // before sampling another pose, including repeat paints while paused.
 fit.restore=()=>{if(changed){legs.forEach((row,i)=>row.forEach((bone,j)=>bone.quaternion.copy(saved[i][j])));changed=false}};
 return fit;
}
