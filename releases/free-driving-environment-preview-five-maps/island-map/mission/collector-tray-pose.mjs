import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),W=o=>o.getWorldPosition(V()),WQ=o=>o.getWorldQuaternion(Q());
const smooth=x=>{x=Math.min(Math.max(x,0),1);return x*x*(3-2*x)};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function setWorldQ(b,q){b.quaternion.copy(WQ(b.parent).invert().multiply(q));b.updateWorldMatrix(true,true)}
function aimBone(b,c,d){
 const from=W(c).sub(W(b)).normalize(),to=d.clone().sub(W(b)).normalize();
 setWorldQ(b,Q().setFromUnitVectors(from,to).multiply(WQ(b)));
}
// Same fixed-length two-joint construction as the original collector pose.
// Only rotations of actual bones change; the original body and limbs are
// never rescaled. The front edges of the real transport clamps guide the hands.
function solveLimb(upper,lower,hand,wrist,pole,wq){
 const start=W(upper),l1=start.distanceTo(W(lower)),l2=W(lower).distanceTo(W(hand));
 const axis=wrist.clone().sub(start),raw=axis.length(),d=clamp(raw,.032,l1+l2-.000002);
 axis.multiplyScalar(1/raw);const t=(l1*l1-l2*l2+d*d)/(2*d),s=Math.sqrt(Math.max(0,l1*l1-t*t));
 const side=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
 const joint=start.clone().addScaledVector(axis,t).addScaledVector(side,s);
 aimBone(upper,lower,joint);aimBone(lower,hand,start.clone().addScaledVector(axis,d));setWorldQ(hand,wq);
 const arrow=W(hand).sub(W(lower)).normalize(),finger=V(0,-1,0).applyQuaternion(wq);
 return {raw,l1,l2,error:W(hand).distanceTo(wrist),flex:arrow.angleTo(finger)*180/Math.PI};
}
export const receivingTable=Object.freeze({x:-2.83,z:-1.78,top:.96,wide:1.12,depth:.82,slab:.06});
export function makeReceivingTable(){
 const root=new T.Group();root.name='Open receiving table — true clear knee space';
 const M=new T.MeshStandardMaterial({color:0x375358,roughness:.54,metalness:.24}),rim=new T.MeshStandardMaterial({color:0x25323a,roughness:.46,metalness:.48});
 const add=(name,mat,x,y,z,w,h,l)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,l),mat);o.name=name;o.position.set(x,y,z);root.add(o)};
 const s=receivingTable;add('Receiving surface',M,s.x,s.top-s.slab/2,s.z,s.wide,s.slab,s.depth);
 // Four structural legs connect the real tabletop underside to the actual
 // chart-room floor. Leave the center free for the existing adult's knees.
 for(const X of [-3.33,-2.33])for(const Z of [-2.13,-1.43])add('Floor-supported steel leg',rim,X,.4595,Z,.06,.881,.06);
 return root;
}
export function buildTrayHandoff(actor,clips,tray){
 const mixer=new T.AnimationMixer(actor),idle=mixer.clipAction(clips.find(c=>c.name==='Idle'));
 idle.play();idle.paused=true;idle.time=.01;mixer.update(0);actor.updateMatrixWorld(true);
 let mesh;actor.traverse(o=>{if(o.isSkinnedMesh&&o.material?.name==='FacetedSportswear')mesh=o});
 if(!mesh||mesh.skeleton.bones.length!==19)throw Error('Original collector skeleton unavailable');
 mesh.skeleton.update();
 const bones=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name,b]));
 const rest=Object.fromEntries(Object.entries(bones).map(([n,b])=>[n,{p:b.position.clone(),q:b.quaternion.clone()}]));
 const vert=i=>mesh.getVertexPosition(i,V()).applyMatrix4(mesh.matrixWorld);
 const a=mesh.geometry.attributes,desired=Q().setFromEuler(new T.Euler(1.57,0,0,'XYZ')),ray=new T.Raycaster();
 const hands=['L','R'].map((side,j)=>{
  const sign=j?1:-1,h=bones['Hand'+side],upper=bones['UpperArm'+side],lower=bones['Forearm'+side];
  const ids=new Set(['Hand','Fingers','Tips'].map(n=>mesh.skeleton.bones.indexOf(bones[n+side])));
  const points=Array.from({length:a.position.count},(_,i)=>i).filter(i=>[0,1,2,3].some(k=>ids.has(a.skinIndex.getComponent(i,k))&&a.skinWeight.getComponent(i,k)>.73))
    .map(i=>{const local=h.worldToLocal(vert(i));return {i,local,z:local.clone().applyQuaternion(desired).z}}).sort((p,q)=>p.z-q.z);
  const clampMesh=tray.children.slice(2).find(o=>Math.sign(o.position.x)===sign&&o.position.z>0);
  if(!points.length||!clampMesh)throw Error('Original front clamp grip missing');
  return {h,upper,lower,sign,anchor:points[0].i,local:points[0].local,clampMesh};
 });
 const origin=V(receivingTable.x,receivingTable.top+.0865,-1.63);
 return {sample(t){
  for(const [n,b] of Object.entries(bones)){b.position.copy(rest[n].p);b.quaternion.copy(rest[n].q)}
  actor.position.set(receivingTable.x,.019,-1.11);actor.rotation.set(0,0,0);actor.updateMatrixWorld(true);mesh.skeleton.update();
  const poseWeight=smooth((t-.12)/.64)*(1-smooth((t-2.23)/.53));
  const move=smooth((t-1.09)/.64),together=smooth((t-.18)/.605)*(1-smooth((t-2.165)/.53));
  // There is *no* lifting or imaginary grasp of the actual treasure.
  // Its original normalized cargo base remains on the same real plank.
  tray.position.copy(origin).add(V(0,0,-.17*move));tray.updateMatrixWorld(true);
  // Preserve the feet's original world support and bone lengths exactly.
  const feet=['L','R'].map(side=>({thigh:bones['Thigh'+side],shin:bones['Shin'+side],foot:bones['Foot'+side],target:W(bones['Foot'+side]),q:WQ(bones['Foot'+side])}));
  for(const f of feet)solveLimb(f.thigh,f.shin,f.foot,f.target,V(0,0,-1),f.q);
  bones.Spine.quaternion.multiply(Q().setFromEuler(new T.Euler(-.36*poseWeight,0,.015*poseWeight,'YZX')));
  actor.updateMatrixWorld(true);mesh.skeleton.update();
  const arms=hands.map(h=>{
   // The ray meets the actual front face of the original metal corner
   // clamp, not a point placed outside the jewelry or a guessed grip.
   const world=W(h.clampMesh);
   ray.set(V(world.x,tray.position.y-.026,tray.position.z+.68),V(0,0,-1));
   const hit=ray.intersectObject(h.clampMesh,true)[0]?.point;if(!hit)throw Error('Actual clamp face unavailable');
   const ready=smooth((t-.16)/.42)*(1-smooth((t-2.32)/.36));
   const handQ=WQ(h.h).slerp(desired,ready),goal=hit.clone().sub(h.local.clone().applyQuaternion(desired));
   goal.z+=.0006+(1-together)*.10;goal.y+=(1-together)*.039;
   const target=W(h.h).lerp(goal,together);
   target.z+=.12*Math.sin(Math.PI*together);target.x+=h.sign*.025*Math.sin(Math.PI*together);
   return {hit,reach:solveLimb(h.upper,h.lower,h.h,target,V(h.sign*.96,-.68,.40),handQ)};
  });
  actor.updateMatrixWorld(true);mesh.skeleton.update();
  return {t,move,at:tray.position.toArray(),arms:arms.map((r,i)=>({...r.reach,anchorError:vert(hands[i].anchor).distanceTo(r.hit)}))};
 }};
}
