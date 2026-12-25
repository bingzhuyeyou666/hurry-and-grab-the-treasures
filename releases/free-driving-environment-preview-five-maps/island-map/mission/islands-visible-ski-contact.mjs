// Actual selected in-game lower hulls, not box corners or decorative rider parts.
// The original scene/wooden post colliders and all mass and drive state stay intact.
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
const STOCK=new Set(['graphite','slate','ash','basalt','ivory','chalk','warm','shadow','orange','sun','oxide','pit','blue trim']);
const TIDE=new Set(['graphite.001','Surfboard-style perimeter rub rail','Brushed marine aluminium','slate.001','ivory.001','chalk.001','Panel reveal matte elastomer','sun','Molded soft deck','Fine textured overmould','blue trim']);
export function collectIslandsSkiShell(root){
 root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert(),p=new T.Vector3(),vertices=[],seen=new Set(),parts=new Set(),bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]},tag=root.userData.tidemarkB03?'Tidemark':'stock';
 const scale=root.scale.x;if(Math.abs(scale-.64)>1e-8||root.scale.y!==scale||root.scale.z!==scale)throw Error('原三岛艇模型比例不符');
 root.traverse(mesh=>{if(!mesh.isMesh||mesh.isSkinnedMesh||!mesh.geometry?.attributes.position)return;
  const named=tag==='Tidemark'?mesh.parent?.name==='Tidemark_|_Fixed_Body':mesh.parent?.name==='AR_water-skibatched_shell',allowed=tag==='Tidemark'?TIDE:STOCK;
  if(!named||!allowed.has(mesh.material?.name))return;
  const a=mesh.geometry.attributes.position,world=inv.clone().multiply(mesh.matrixWorld);parts.add(mesh.material.name);
  for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(world);if(p.y>.80)continue;
   const q=p.toArray().map(v=>Math.round(v*scale*1e5)/1e5),id=q.join(':');if(seen.has(id))continue;seen.add(id);vertices.push(...q);q.forEach((v,j)=>{bounds.min[j]=Math.min(bounds.min[j],v);bounds.max[j]=Math.max(bounds.max[j],v)});
  }
 });
 if(vertices.length<900||bounds.min[2]>-1.10||bounds.max[2]<1.03||bounds.max[0]<.41)throw Error('实际艇下壳无法形成真实碰撞样本');
 return {tag,vertices:new Float32Array(vertices),bounds,parts:[...parts]};
}
// Bits 2 and 4 stay reserved for the already verified actual timber-post pair.
// Neither new shell participates in bed/post collisions, and the old bare
// buoy/bed pair no longer collides with the other craft's buoy.
const groups=(a,b)=>(((a&0xffff)<<16)|(b&0xffff))>>>0;
const BED=1,PRIMARY=8,SHELL_A=16,SHELL_B=32;
const massRead=b=>{
 const p=b.localCom(),i=b.principalInertia(),q=b.principalInertiaLocalFrame();const {x,y,z,w}=q;
 const axes=[[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
 const d=[i.x,i.y,i.z],c=(a,b)=>axes.reduce((n,u,k)=>n+d[k]*u[a]*u[b],0);
 return [b.mass(),p.x,p.y,p.z,c(0,0),c(1,1),c(2,2),c(0,1),c(0,2),c(1,2)];
};
export function installIslandsVisibleContactPair(world,bed,p,e,shells,lift){
 if(shells?.length!==2||shells.some(s=>!(s?.vertices instanceof Float32Array)))throw Error('缺少真实原三岛两艇对应下壳');
 const desc=shells.map(s=>R.ColliderDesc.convexHull(s.vertices));if(desc.some(x=>!x))throw Error('原三岛可见艇壳凸包无效');
 const old=[bed,p.collider,e.collider].map(x=>x.collisionGroups());
 // Only the known original bed and primary craft pair may be remapped.
 if(old.some(g=>(g>>>0)!==0xffffffff&&(g>>>0)!==0x00010001))throw Error('原三岛海面实际碰撞层不符');
 const bodies=[p.hull,e.hull];bodies.forEach(b=>b.recomputeMassPropertiesFromColliders());const before=bodies.map(massRead),newColliders=[];
 try{
  bed.setCollisionGroups(groups(BED,PRIMARY));p.collider.setCollisionGroups(groups(PRIMARY,BED));e.collider.setCollisionGroups(groups(PRIMARY,BED));
  for(const [i,actor]of [p,e].entries())newColliders.push(world.createCollider(desc[i].setTranslation(0,-lift,0).setMass(0)
    .setFriction(actor.collider.friction()).setRestitution(actor.collider.restitution()).setCollisionGroups(i===0?groups(SHELL_A,SHELL_B):groups(SHELL_B,SHELL_A)),actor.hull));
  bodies.forEach(b=>b.recomputeMassPropertiesFromColliders());const after=bodies.map(massRead);
  if(before.some((v,i)=>v.some((n,j)=>Math.abs(n-after[i][j])>1e-6)))throw Error('可见实碰层不允许改原质量惯量');
  return {own:newColliders[0],other:newColliders[1],checks:{before,after,shapePoints:shells.map(s=>s.vertices.length/3),groups:[bed,p.collider,e.collider,...newColliders].map(o=>o.collisionGroups())}};
 }catch(err){for(const c of newColliders)world.removeCollider(c,true);[bed,p.collider,e.collider].forEach((c,i)=>c.setCollisionGroups(old[i]));throw err;}
}
