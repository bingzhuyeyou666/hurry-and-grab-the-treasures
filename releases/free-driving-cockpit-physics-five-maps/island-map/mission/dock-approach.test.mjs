import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PerspectiveCamera,Vector3,Raycaster,MeshBasicMaterial,DoubleSide} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DOCK_ENTRY_FRAMES,dockApproach,latchDockApproach} from './dock-approach.mjs'
import {CAB_EYE,CAB_LENS} from './truck-view.mjs'
const v=(...x)=>new Vector3(...x);
const unit=(x,a)=>a.clone().sub(x).normalize();
function sample(f,t,end,aim){
 const e=end.clone(),a=aim.clone(),result=dockApproach(f,t,e,a);
 return {e,a,result};
}
test('starts at the actual eye and lens, ends at the original moving camera, with no position or aim jump',()=>{
 const cam=new PerspectiveCamera(65);cam.position.set(752.327,3.785,424.645);
 const before=v(757.085,3.59,427.599),end=v(751.98,3.84,431.925),aim=v(749.48,2.83,434.405);
 const f=latchDockApproach(cam,before,3.052);
 const zero=sample(f,0,end,aim);assert.ok(zero.e.distanceTo(cam.position)<1e-9&&zero.a.distanceTo(before)<1e-9);
 assert.equal(zero.result.fov,65);
 const full=sample(f,DOCK_ENTRY_FRAMES,end,aim);assert.ok(full.e.distanceTo(end)<1e-9&&full.a.distanceTo(aim)<1e-9);
 assert.equal(full.result.fov,55);
 let prior=zero,maxD=0,maxA=0,maxZoom=0;
 for(let k=1;k<=DOCK_ENTRY_FRAMES;k++){
  const q=sample(f,k,end,aim);
  maxD=Math.max(maxD,q.e.distanceTo(prior.e));maxA=Math.max(maxA,Math.acos(unit(q.e,q.a).dot(unit(prior.e,prior.a)))*180/Math.PI);
  maxZoom=Math.max(maxZoom,Math.abs(q.result.fov-prior.result.fov));prior=q;
 }
 assert.ok(maxD<.37&&maxD>.08);assert.ok(maxA<4.5&&maxA>1.6);
 assert.ok(maxZoom<.31);
 // Time is an input; paused redraws at identical tick do not creep.
 assert.deepEqual(sample(f,22,end,aim),sample(f,22,end,aim));
});
test('camera exits through the actual pickup open area and clears the unchanged GLB, including a .035u tube',async()=>{
 const bytes=await readFile(new URL('./fleet/pickup-v04.glb',import.meta.url));
 const truck=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
 const cam=new PerspectiveCamera(CAB_LENS.fov),scale=.394;
 truck.scale.setScalar(scale);truck.updateWorldMatrix(true,true);
 const opaque=new MeshBasicMaterial({side:DoubleSide});
 truck.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(()=>opaque):opaque;});
 cam.position.copy(v(...CAB_EYE).multiplyScalar(scale));
 const look=cam.position.clone().add(v(0,CAB_LENS.pitch*CAB_LENS.lead,-CAB_LENS.lead));
 const f=latchDockApproach(cam,look,0);
 const eye=v(-3.6,1.13,-3.3),aim=v(-5,.71,-5);
 const ray=new Raycaster();const r=.035;let total=0;
 const offsets=[v(0,0,0),v(r,0,0),v(-r,0,0),v(0,r,0),v(0,-r,0),v(0,0,r),v(0,0,-r)];
 for(const jitter of offsets){
  let prior=cam.position.clone().add(jitter);
  for(let i=1;i<=DOCK_ENTRY_FRAMES;i++){
   const now=sample(f,i,eye,aim).e.add(jitter),axis=now.clone().sub(prior),d=axis.length();
   if(d>1e-7){
    ray.set(prior,axis.normalize());ray.far=d+.000001;ray.near=.0000001;
    assert.equal(ray.intersectObject(truck,true).length,0,'swept lens hit the real pickup at +'+i+' '+jitter.toArray());
    total++;
   }
   prior=now;
  }
 }
 assert.ok(total>400);
});
