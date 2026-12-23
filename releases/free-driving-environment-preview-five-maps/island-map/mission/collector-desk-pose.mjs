import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion();
const smooth=x=>{x=Math.min(Math.max(x,0),1);return x*x*(3-2*x)};
const unit=(x,y,z)=>V(x,y,z).normalize();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const W=o=>o.getWorldPosition(V()), WQ=o=>o.getWorldQuaternion(Q());
function restoreTransform(loc,t){loc.position.copy(t.p);loc.quaternion.copy(t.q);}
function setWorldQ(b,q){b.quaternion.copy(WQ(b.parent).invert().multiply(q));b.updateWorldMatrix(true,true);}
function aimBone(b,c,d){
 const u=W(c).sub(W(b)).normalize(),i=d.clone().sub(W(b)).normalize();
 setWorldQ(b,Q().setFromUnitVectors(u,i).multiply(WQ(b)));
}
function solveArm(upper,lower,hand,wrist,pole,wq){
 const start=W(upper),l1=start.distanceTo(W(lower)),l2=W(lower).distanceTo(W(hand));
 const axis=wrist.clone().sub(start),raw=axis.length(),d=clamp(raw,.032,l1+l2-.000002);
 axis.multiplyScalar(1/raw);
 const t=(l1*l1-l2*l2+d*d)/(2*d),s=Math.sqrt(Math.max(0,l1*l1-t*t));
 const outward=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
 const joint=start.clone().addScaledVector(axis,t).addScaledVector(outward,s);
 aimBone(upper,lower,joint);
 aimBone(lower,hand,start.clone().addScaledVector(axis,d));
 setWorldQ(hand,wq);
 const arrow=W(hand).sub(W(lower)).normalize(), finger=V(0,-1,0).applyQuaternion(wq);
 return {raw,l1,l2,error:W(hand).distanceTo(wrist),flex:arrow.angleTo(finger)*180/Math.PI,elbowW:joint.toArray()};
}
export function buildHandoff(actor,clips,item,{x=-2.83,z=-2.265,top=.725,heading=0}={}){
 const mix=new T.AnimationMixer(actor),idle=mix.clipAction(clips.find(c=>c.name==='Idle'));
 idle.play();idle.paused=true;idle.time=.01;mix.update(0);
 actor.updateMatrixWorld(true);
 let mesh;actor.traverse(o=>{if(o.isSkinnedMesh&&o.material?.name==='FacetedSportswear')mesh=o;});
 if(!mesh)throw Error('actual Hero-D body mesh missing');
 mesh.skeleton.update();
 const bones=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name,b]));
 const rest=Object.fromEntries(Object.entries(bones).map(([n,b])=>[n,{p:b.position.clone(),q:b.quaternion.clone()}]));
 const pickGeometry=names=>{
  const ids=new Set(names.map(k=>mesh.skeleton.bones.indexOf(bones[k])));
  const a=mesh.geometry.attributes;
  return Array.from({length:a.position.count},(_,i)=>i).filter(i=>[0,1,2,3].some(j=>ids.has(a.skinIndex.getComponent(i,j))&&a.skinWeight.getComponent(i,j)>.73));
 };
 const vert=i=>mesh.getVertexPosition(i,V()).applyMatrix4(mesh.matrixWorld);
 const hands=['L','R'].map((side,j)=>{
  const sign=j?1:-1,h=bones['Hand'+side],upper=bones['UpperArm'+side],lower=bones['Forearm'+side];
  const ids=pickGeometry(['Hand'+side,'Fingers'+side,'Tips'+side]);
  const want=V(-sign*.043,-.081,0.001);
  const candidates=ids.map(i=>[i,h.worldToLocal(vert(i))]).sort((a,b)=>a[1].distanceToSquared(want)-b[1].distanceToSquared(want));
  const [anchor,local]=candidates[0];
  return {side,sign,h,upper,lower,ids,anchor,local};
 });
 const foots=['L','R'].map(side=>pickGeometry(['Foot'+side]));
 const p=item.position, objectBounds=new T.Box3().setFromObject(item,true),objPad=.0025;
 const fit=(a,j,fallback)=>Array.isArray(a)?a[j]:a??fallback;
 const start=V(x-.16,top+.0475,-2.765);
 
 const ray=new T.Raycaster();
 function hitLocal(sign,hy,hz){
  ray.set(V(p.x+sign*.68,p.y+hy,p.z+hz),V(-sign,0,0));
  const row=ray.intersectObject(item,true)[0];if(!row)return null;return Object.assign(row.point,{material:row.object.material.name.split('|').at(-1).trim()});
 }
 function score(h,idx,pose,inspect){
  const hit=pose.hit;
  const a=vert(h.anchor);
  if(!inspect)return {anchorError:a.distanceTo(hit),...pose.reach};
  let depth=0,n=0, min=Infinity, handTable=0,touch=0,near=[];
  for(const i of h.ids){
   const q=vert(i);
   if(q.y<top-.002&&q.z<-2.535&&q.z> -3.485&&Math.abs(q.x-x)<.75)handTable++;
   const bx=q.x-p.x,by=q.y-p.y,bz=q.z-p.z;
   if(bx<objectBounds.min.x-objPad||bx>objectBounds.max.x+objPad||by<objectBounds.min.y-objPad||by>objectBounds.max.y+objPad||bz<objectBounds.min.z-objPad||bz>objectBounds.max.z+objPad)continue;
   const h0=hitLocal(h.sign,q.y-p.y,q.z-p.z);
   if(!h0)continue;
   const d=(q.x-h0.x)*h.sign;min=Math.min(min,Math.abs(d));if(Math.abs(d)<.004){touch++;near.push([q.y-p.y,q.z-p.z,h0.material]);}
   if(d<-.0025){
    const h1=hitLocal(-h.sign,q.y-p.y,q.z-p.z);
    if(h1&&(q.x-h1.x)*h.sign>0){depth=Math.max(depth,-d);n++;}
   }
  }
  return {anchorError:a.distanceTo(hit),minimumMeshRayDistance:min,depth,penetrating:n,handTable,touch,near,...pose.reach};
 }
 return {sample(t,opt={},inspect=true){
  for(const [n,b] of Object.entries(bones))restoreTransform(b,rest[n]);
  actor.position.set(x+(opt.stanceX??-.045),.019,z+(opt.stanceZ??0));actor.rotation.set(0,heading,0);actor.updateMatrixWorld(true);mesh.skeleton.update();
  const rj=t=>smooth(t);
  const pressIn=rj((t-.12)/.64),fade=1-rj((t-2.23)/.53),poseWeight=pressIn*fade;
  const move=rj((t-1.09)/.64),lift=rj((t-.83)/.31)*(1-rj((t-1.76)/.38));
  const contact=t>=.785&&t<=2.165;
  const together=(rj((t-.18)/.605)*(1-rj((t-2.165)/.53)));
  p.copy(start).add(V((opt.moveX??.351)*move,(opt.lift??.145)*lift-.0475*rj((t-1.76)/.38),(opt.moveZ??-.040)*move));
  item.updateMatrixWorld(true);
  const restQ=bones.Spine.quaternion;
  restQ.multiply(Q().setFromEuler(new T.Euler((opt.lean??-.44)*poseWeight,(opt.yaw??-.13)*(2*move-1)*poseWeight,(opt.roll??.015)*poseWeight,'YZX')));
  actor.updateMatrixWorld(true);mesh.skeleton.update();
  const log=hands.map((h,j)=>{
   const height=fit(opt.gripY,j,.215),depth=fit(opt.gripZ,j,.026);
   const hit=hitLocal(h.sign,height,depth);
   if(!hit)throw Error('no production glass/metal shell at the selected grip');
   const localQ=WQ(h.h);
   const desireQ=Q().setFromEuler(new T.Euler(fit(opt.wrist,j,1.19),h.sign*fit(opt.handYaw,j,.03),h.sign*fit(opt.handRoll,j,0),'XYZ'));
   const readyGrip=rj((t-.16)/.42)*(1-rj((t-2.32)/.36));
   const useQ=localQ.clone().slerp(desireQ,readyGrip);
   const liftOff=h.local.clone().applyQuaternion(desireQ),goal=hit.clone().sub(liftOff);
   goal.x+=h.sign*(opt.gaps?.[j]??opt.gap??.0005)+(1-together)*h.sign*.1;
   goal.y+=(1-together)*.039;
   const target=W(h.h).lerp(goal,together);
   // Approach from outside each side; separate back out before returning to idle.
   target.x+=h.sign*(opt.approach??.11)*Math.sin(Math.PI*together);
   target.z+=(opt.approachZ??.032)*Math.sin(Math.PI*together);
   return {hit,reach:solveArm(h.upper,h.lower,h.h,target,V(h.sign*(opt.elbowOut??.96),opt.elbowDown??-.68,opt.elbowForward??.40),useQ)};
  });
  actor.updateMatrixWorld(true);mesh.skeleton.update();
  const footFloor=inspect?foots.map(a=>Math.min(...a.map(i=>vert(i).y))-.019):null;
  return {t,contact,bottom:p.y-top,at:p.toArray(),arms:hands.map((h,i)=>score(h,i,log[i],inspect)),footFloor,holdW:together};
 }};
}
