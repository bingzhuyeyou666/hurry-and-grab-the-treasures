/* Hero-D / AR_pickup-v04. Original mesh only. Pure render pose; no simulation or effects.
   v04 established axes: metres, +Y up, -Z forward, +Z tail. */
import * as T from 'three';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const S=x=>{x=clamp(x);return x*x*(3-2*x);};
const H=.0016;
// The cabin, seat, doors, other hulls and wheel contact are outside both regions.
function warp(x,y,z){
 const rf=S((x-.16)/.63)*S((y-.66)/.25)*S((z-2.31)/.39)*(1-.25*S((y-1.30)/.21));
 const diagonal=S((x-.55)/.40+.7*(1.15-y));
 // The exposed rear panel buckles toward the bed, never behind the
 // old sill. Keep the existing wheel, seat and cargo nodes intact.
 const crease=S((z-2.35)/.34)*S((y-.68)/.65)*
     (1-S((Math.abs(x-.33)-.34)/.32));
 const lip=S((z-2.51)/.23)*S((y-1.11)/.31)*S((x+.11)/.67);
 return [-rf*(.074+.044*diagonal)-.024*lip,
         -rf*(.048+.083*diagonal)-.26*crease-.093*lip,
         -rf*(.175+.112*diagonal)-.15*crease-.07*lip];
}
const bodyMaterials=new Set(['graphite','slate','ash','basalt','ivory','chalk','warm','shadow','blue trim',
                              'pit','orange','sun','oxide','cyan guide lamps','vermillion tail']);
const brokenTailDark='#333239';
const bodyBranch=(node,originalRoot)=>{
 for(let p=node;p&&p!==originalRoot;p=p.parent){
  if(/^(front[LR]|rear[LR]|door_driver_hinge|Mirror.?[- ]?[01])$/.test(p.name))return false;
 }
 return true;
};
function morph(g){
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 const vox=new Float32Array(p.count*3),nn=new Float32Array(p.count*3);
 const v=new T.Vector3(),j=new T.Matrix3();
 let changes=0,max=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=warp(x,y,z);
  if(w[0]===0&&w[1]===0&&w[2]===0)continue;
  vox.set(w,i*3);changes++;max=Math.max(max,Math.hypot(...w));
  if(!n)continue;
  const u=warp(x+H,y,z),f=warp(x-H,y,z),r=warp(x,y+H,z),k=warp(x,y-H,z),s=warp(x,y,z+H),q=warp(x,y,z-H);
  const dx=u.map((u,i)=>(u-f[i])/(2*H)),dy=r.map((r,i)=>(r-k[i])/(2*H)),dz=s.map((s,i)=>(s-q[i])/(2*H));
  j.set(1+dx[0],dy[0],dz[0],dx[1],1+dy[1],dz[1],dx[2],dy[2],1+dz[2]).invert().transpose();
  v.fromBufferAttribute(n,i).applyMatrix3(j).normalize().sub(new T.Vector3().fromBufferAttribute(n,i));
  v.toArray(nn,i*3);
 }
 if(!changes)return null;
 const g1=g.clone();
 g1.morphTargetsRelative=true;
 g1.morphAttributes.position=[new T.BufferAttribute(vox,3)];
 if(n)g1.morphAttributes.normal=[new T.BufferAttribute(nn,3)];
 g1.computeBoundingSphere();
 return {g1,changes,max};
}
function splitTail(source,mutant){
 const pos=source.getAttribute('position'),index=source.index;
 const left=[],right=[];
 for(let i=0;i<(index?.count??pos.count);i+=3){
  const a=index?.getX(i)??i,b=index?.getX(i+1)??i+1,c=index?.getX(i+2)??i+2;
  const x=[pos.getX(a),pos.getX(b),pos.getX(c)];
  if(x.some(v=>!Number.isFinite(v))||Math.min(...x)*Math.max(...x)<=0)return null;
  (x[0]>0?right:left).push(a,b,c);
 }
 if(!left.length||!right.length)return null;
 // Both use the original attributes and original triangle indices; no added duplicate visible faces.
 const rightG=mutant.clone();
 mutant.setIndex(left);rightG.setIndex(right);
 return {left,right,rightG};
}

export function bindRivalPickupArt(root){
 const registry=[];
 let active=false,filled=false,activity=0,lamps=0,changed=0,maxShift=0,broken=null,which=null,color0=null,emit0=null;
 let e0=0,r0=0,triangles=0;
 const dark=new T.Color(brokenTailDark);
 const mount=root?.getObjectByName?.('AR_pickup-v04');
 function prepare(){
  if(filled)return;
  filled=true;
  if(!mount)return;
  const subjects=[];
  mount.traverse(o=>{
   if(o.isMesh&&bodyBranch(o,mount)&&bodyMaterials.has(o.material?.name)&&o.geometry?.getAttribute('position'))
     subjects.push(o);
  });
  for(const o of subjects){
   const g=o.geometry,res=morph(g);
   if(!res)continue;
   const {g1,changes,max}=res;
   changed+=changes;maxShift=Math.max(maxShift,max);
   const row={o,g,g1};
   registry.push(row);
   if(o.material.name!=='vermillion tail'||broken)continue;
   const split=splitTail(g,g1);
   if(!split)continue;
   const mat=o.material.clone();
   color0=o.material.color.clone();emit0=o.material.emissive.clone();
   e0=o.material.emissiveIntensity;r0=o.material.roughness;
   broken=new T.Mesh(split.rightG,mat);
   broken.name='RivalArtworkRearLensR';broken.visible=false;
   broken.matrixAutoUpdate=o.matrixAutoUpdate;
   if(o.matrixAutoUpdate){broken.position.copy(o.position);broken.quaternion.copy(o.quaternion);broken.scale.copy(o.scale);}
   else broken.matrix.copy(o.matrix);
   broken.castShadow=o.castShadow;broken.receiveShadow=o.receiveShadow;
   broken.layers.mask=o.layers.mask;broken.renderOrder=o.renderOrder;
   o.parent.add(broken);
   which=o;triangles=split.right.length/3;
  }
 }
 function set(pose,power=pose){
  const u=clamp(Number.isFinite(pose)?pose:0);
  if(u>0&&!filled)prepare();
  const lamp=clamp(Number.isFinite(power)?power:0);
  if(u===activity&&lamp===lamps)return;
  activity=u;lamps=lamp;
  if(!registry.length)return;
  if(u>0&&!active){
   for(const {o,g1} of registry){o.geometry=g1;o.updateMorphTargets();}
   if(broken)broken.visible=true;
   active=true;
  }else if(u===0&&active){
   for(const {o,g} of registry){o.geometry=g;o.updateMorphTargets();}
   if(broken)broken.visible=false;
   active=false;
  }
  if(!active)return;
  for(const {o} of registry)o.morphTargetInfluences[0]=u;
  if(broken){
   broken.morphTargetInfluences[0]=u;
   const t=lamp,m=broken.material;
   m.color.copy(color0).lerp(dark,t);
   m.emissive.copy(emit0).multiplyScalar(1-.96*t);
   m.emissiveIntensity=e0*(1-t);
   m.roughness=r0+(Math.max(r0,.83)-r0)*t;
  }
 }
 function stats(){return {active,amount:activity,lamp:lamps,primitives:registry.length,changed,maxShift_m:maxShift,
  brokenLens:broken?.name??null,brokenTriangles:triangles,leftMesh:which?.name??null,
  rightEmission:broken?.material?.emissiveIntensity??null,normalEmission:e0};}
 function dispose(){
  set(0);
  if(broken){broken.geometry.dispose();broken.material.dispose();broken.removeFromParent();}
  for(const {g1} of registry)g1.dispose();
  filled=true;registry.length=0;
 }
 return {set,stats,prepare,dispose};
}
