// Ridge only: skeletal support through the existing 0.82u water gap.
// The view path, boat Transform, world colliders, inputs and clock stay original.
import {Quaternion,Raycaster,Vector3} from 'three';
import {legSolution} from '../dock-boot-fit.mjs';
import {ease,rampY} from './routes.mjs';
const X=new Vector3(1,0,0), DOWN=new Vector3(0,-1,0);
const cross=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
export function outsoleVertices(mesh,bone){
 const idx=mesh.skeleton.bones.indexOf(bone),g=mesh.geometry,p=g.attributes.position,
  si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
 if(idx<0||!p||!si||!sw)return [];
 const ys=[],sample=(a,i,k)=>[a.getX,a.getY,a.getZ,a.getW][k].call(a,i);
 for(let i=0;i<p.count;i++){
  let w=0;for(let k=0;k<4;k++)if(sample(si,i,k)===idx)w+=sample(sw,i,k);
  if(w>.56)ys.push([i,p.getY(i)]);
 }
 ys.sort((a,b)=>a[1]-b[1]);
 // Include the sole from heel to toe, not just its lowest platform point.
 const selected=new Set(),stride=Math.max(1,Math.floor(ys.length/116));
 for(let i=0;i<ys.length;i+=stride)selected.add(ys[i][0]);
 return [...selected];
}
export function ridgeDockEnvelope(k,reduce=false){
 // Brace against the last dry plank, make one compact weight transfer across
 // the measured gap, and absorb it before continuing into the original seat.
 const push=cross(k,2.978,3.030,3.065,3.131);
 const flight=cross(k,3.073,3.181,3.266,3.443);
 const catchWeight=cross(k,3.352,3.513,3.652,3.788);
 const soften=reduce?.78:1;
 return {
  takeoff:cross(k,2.978,3.022,3.063,3.113),
  air:cross(k,3.056,3.157,3.267,3.493),
  touchdown:catchWeight,
  brace:push, flight:flight*soften, reaching:cross(k,3.111,3.213,3.302,3.511)*soften,
  lean:cross(k,3.043,3.136,3.275,3.555)*soften,
  pelvis:-.097*push + (.081*soften)*cross(k,3.077,3.187,3.210,3.302)
        -.132*cross(k,3.288,3.419,3.615,3.780),
  lead:.062*cross(k,3.086,3.155,3.269,3.470)*soften
 };
}
export function ridgeGapMotion(k){
 // One airborne COM arc between the real last plank and stern; do not
 // inherit the walk/mount clip's in-air braking when the clip switches.
 const t=k-3.074,p=cross(k,3.085,3.119,3.464,3.546);
 return {p,z:-(149.247+1.98*t),y:1.126+.74*t-2.96*t*t};
}
export function bindRidgeDockStep(rig,jet){
 const legs=['L','R'].map(s=>['Thigh','Shin','Foot'].map(x=>rig.getObjectByName(x+s)));
 const spine=rig.getObjectByName('Spine'),hips=rig.getObjectByName('Hips');
 const chin=rig.getObjectByName('Head');
 const arms=['L','R'].map(s=>rig.getObjectByName('UpperArm'+s));
 const elbows=['L','R'].map(s=>rig.getObjectByName('Forearm'+s));
 const joints=[...legs.flat(),spine,hips,...arms,...elbows,...(chin?[chin]:[])];
 if(joints.some(o=>!o))return Object.assign(()=>null,{restore(){}});
 const saved=joints.map(()=>new Quaternion()), initialHip=new Vector3();
 // Freeze the skin selection from the original transfer GLB. Only a few
 // outsole points on the trailing boot are reevaluated at the last ramp.
 let skin;rig.traverse(o=>{if(o.isSkinnedMesh)skin=o;});
 const footSoles=legs.map(leg=>skin?outsoleVertices(skin,leg[2]):[]);
 const samplePoint=new Vector3(), planted=new Vector3(), floorLift=new Vector3();
 function keepBootOnPlank(i){
  const leg=legs[i],sole=footSoles[i];
  if(!sole.length)return;
  const at=leg[2].getWorldPosition(planted);
  if(at.z< -149.227||at.z> -148.30)return;
  skin.skeleton.update();
  let lift=0;
  for(const i of sole){
   skin.getVertexPosition(i,samplePoint).applyMatrix4(skin.matrixWorld);
   const s=-samplePoint.z,n=Math.round((s-140)/.1736),station=140+n*.1736;
   if(n<0||n>=53||Math.abs(samplePoint.x)>.92||Math.abs(s-station)>.08545)continue;
   lift=Math.max(lift,rampY(station)+.001-samplePoint.y);
  }
  if(lift>.00025)reach(leg,floorLift.set(0,lift,0),null,0,null);
 }

 const world=new Quaternion(),parent=new Quaternion(),rotation=new Quaternion();
 const A=new Vector3(),K=new Vector3(),F=new Vector3(),current=new Vector3();
 const takeoff=new Vector3(-.0634,rampY(149.0272)+.097,-149.01406);
 const dryQuat=new Quaternion(.00606,-.0349,.00023,.99937).normalize();
 // The sprung left boot lands on the real aftermarket-free stern deck. Read
 // the top of the existing hull at its toe, rather than build a fake plank.
 const toeRay=new Raycaster(),bowEdge=[];
 // Complete left sole patch on the aft pad: explicitly exclude the
 // neighboring raised side trim. Positions in this map's world units.
 for(const x of [-.177,-.138,-.101])for(const z of [-150.183,-150.204,-150.219]){
  toeRay.set(new Vector3(x,5,z),DOWN);
  const hit=toeRay.intersectObject(jet,true)[0];if(hit)bowEdge.push(hit.point);
 }
 const hull=bowEdge.sort((a,b)=>b.y-a.y)[0];
 const flat=bowEdge.length===9&&hull.y-bowEdge.at(-1).y<.015;
 const heel=flat?new Vector3(-.134,hull.y+.093,-150.109):null;
 const heelQuat=new Quaternion(-.01874,-.01258,-.00042,.99975).normalize();
 let changed=false;
 function turnAboutWorldX(o,angle){
  o.getWorldQuaternion(world);o.parent.getWorldQuaternion(parent).invert();
  o.quaternion.copy(rotation.setFromAxisAngle(X,angle).multiply(world).premultiply(parent));o.updateMatrixWorld(true);
 }
 function aim(o,d0,d1){
  o.getWorldQuaternion(world);o.parent.getWorldQuaternion(parent).invert();
  o.quaternion.copy(rotation.setFromUnitVectors(d0.normalize(),d1.normalize()).multiply(world).premultiply(parent));
  o.updateMatrixWorld(true);
 }
 function reach(leg,delta,landing,weight,flat,tucked,tuckWeight=0){
  const [upper,shin,foot]=leg;
  upper.getWorldPosition(A);shin.getWorldPosition(K);foot.getWorldPosition(F);
  const goal=F.clone().add(delta);if(tucked)goal.lerp(tucked,tuckWeight);if(landing)goal.lerp(landing,weight);
  const orientation=foot.getWorldQuaternion(new Quaternion());
  if(flat)orientation.slerp(flat,weight);
  const rez=legSolution(A,K,F,goal);if(!rez)return;
  aim(upper,K.clone().sub(A),rez.knee.clone().sub(A));
  shin.getWorldPosition(K);foot.getWorldPosition(F);
  aim(shin,F.clone().sub(K),rez.ankle.clone().sub(K));
  shin.getWorldQuaternion(parent).invert();
  foot.quaternion.copy(orientation.premultiply(parent));foot.updateMatrixWorld(true);
 }
 function fit(k,reduce=false){
  if(k<=2.978||k>=3.788)return null;
  const e=ridgeDockEnvelope(k,reduce);
  joints.forEach((o,i)=>saved[i].copy(o.quaternion));initialHip.copy(hips.position);
  changed=true;rig.updateMatrixWorld(true);
  hips.getWorldPosition(current);current.y+=e.pelvis;current.z-=e.lead;
  const trajectory=ridgeGapMotion(k);
  current.y+=(trajectory.y-current.y)*trajectory.p;
  current.z+=(trajectory.z-current.z)*trajectory.p;
  hips.position.copy(hips.parent.worldToLocal(current));hips.updateMatrixWorld(true);
  turnAboutWorldX(hips,-.145*e.lean-.062*e.brace);
  turnAboutWorldX(spine,-.405*e.lean-.225*e.brace);
  if(chin)turnAboutWorldX(chin,.27*e.lean+.09*e.brace);
  // Arms go back as the support leg loads, then lead the trunk toward the
  // boat. No early fake grab: we blend into the original hand targets after
  // the real stern contact, not before entering reach of the bars.
  turnAboutWorldX(arms[0],.90*e.reaching+.24*e.lean-.66*e.brace);
  turnAboutWorldX(arms[1],.74*e.reaching+.25*e.lean-.50*e.brace);
  turnAboutWorldX(elbows[0],.49*e.reaching+.19*e.brace);
  turnAboutWorldX(elbows[1],.55*e.reaching+.17*e.brace);
  const leftAdd=new Vector3(-.028*e.air,.102*e.air,-.188*e.air);
  const rightAdd=new Vector3(.022*e.air,.115*e.air,.114*e.air);
  const pelvis=hips.getWorldPosition(new Vector3());
  const leftTuck=pelvis.clone().add(new Vector3(-.118,-.334,-.262));
  const rightTuck=pelvis.clone().add(new Vector3(.111,-.288,.126));
  if(e.takeoff>e.touchdown)reach(legs[0],leftAdd,takeoff,e.takeoff,dryQuat,leftTuck,e.flight);
  else reach(legs[0],leftAdd,heel,heel?e.touchdown:0,heelQuat,leftTuck,e.flight);
  reach(legs[1],rightAdd,null,0,null,rightTuck,e.flight);
  if(k<3.105){keepBootOnPlank(0);keepBootOnPlank(1);}

  return e;
 }
 fit.restore=()=>{if(changed){joints.forEach((o,i)=>o.quaternion.copy(saved[i]));hips.position.copy(initialHip);changed=false}};
 fit.hull=heel?{surface:hull.toArray(),ankle:heel.toArray(),samples:bowEdge.map(p=>p.toArray())}:null;
 return fit;
}
