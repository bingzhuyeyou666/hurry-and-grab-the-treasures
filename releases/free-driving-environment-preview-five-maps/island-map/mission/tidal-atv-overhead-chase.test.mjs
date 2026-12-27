import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import {TidalATVPractice,initPhysics} from './tidal/sim.mjs';
import {freeATVCameraDistance} from './tidal/atv-physics.mjs';
import {createATVOverheadChase} from './tidal/atv-overhead-chase.mjs';
import {GATE_S,SLOT_X} from './tidal/atv-course.mjs';
import {V} from './tidal/routes.mjs';
await initPhysics();
const identity={x:0,y:0,z:0,w:1};
function eyeAt(s,yaw=0,x=SLOT_X){
 const base=new T.Vector3(x,V+.751,-s);
 const eye=base.clone().add(new T.Vector3(Math.sin(yaw)*3.31,1.01,Math.cos(yaw)*3.31));
 return {base,eye};
}
function touches(r,eye){
 return r.world.intersectionWithShape(eye,identity,new R.Ball(.12),undefined,undefined,undefined,undefined,
  x=>x.isEnabled()&&(r.refs.has(x.handle)||x.handle===r.floor.handle));
}
test('ATV chase fits the actual existing lintel instead of the old abrupt point-ray boom collapse; no world or vehicle writes',()=>{
 const r=new TidalATVPractice({atvTrial:true});r.startPractice({lesson:true});
 try{
  const c=createATVOverheadChase(),before=JSON.stringify(r.snapshot());
  let oldUnsafe=0,newUnsafe=0,oldMin=Infinity,newMin=Infinity,oldJump=0,newJump=0,oldLast=null,newLast=null,adjusted=0;
  // A presentation-only spatial sample of the actual immutable beam and
  // deck; the full normal-menu and driven practice route is independent.
  for(let i=0;i<=250;i++){
   const s=GATE_S-4+i*.04,{base,eye}=eyeAt(s),old=eye.clone();
   old.lerp(base,1-freeATVCameraDistance(r,base,old));
   if(c.adjust(r,base,eye))adjusted++;else eye.lerp(base,1-freeATVCameraDistance(r,base,eye));
   oldUnsafe+=!!touches(r,old);newUnsafe+=!!touches(r,eye);
   oldMin=Math.min(oldMin,base.distanceTo(old));newMin=Math.min(newMin,base.distanceTo(eye));
   if(oldLast){oldJump=Math.max(oldJump,oldLast.distanceTo(old));newJump=Math.max(newJump,newLast.distanceTo(eye));}
   oldLast=old;newLast=eye;
  }
  A(oldUnsafe>0&&oldMin<1.8&&oldJump>1.4);
  A.equal(newUnsafe,0);A(newMin>3.25&&newJump<.1&&adjusted>0);
  A.equal(JSON.stringify(r.snapshot()),before);
 }finally{r.free();}
});
test('The low beam query leaves clear original chase shots untouched and re-resolves the existing collider after retry',()=>{
 const r=new TidalATVPractice({atvTrial:true});r.startPractice({lesson:true});
 try{
  const c=createATVOverheadChase();
  for(const s of [0,GATE_S-7,GATE_S+12]){
   const {base,eye}=eyeAt(s),old=eye.clone();A.equal(c.adjust(r,base,eye),false);A(eye.equals(old));
  }
  const {base,eye}=eyeAt(GATE_S+1.5);A(c.adjust(r,base,eye));A.equal(touches(r,eye),null);
  const same=eyeAt(GATE_S+1.5);A(c.adjust(r,same.base,same.eye));A.deepEqual(same.eye.toArray(),eye.toArray());
  r.reset();const noActor=eyeAt(GATE_S+1.5);
  A.equal(c.adjust(r,noActor.base,noActor.eye),false);
  r.startPractice({lesson:true});const retry=eyeAt(GATE_S+1.5);
  A(c.adjust(r,retry.base,retry.eye));A.deepEqual(retry.eye.toArray(),eye.toArray());
 }finally{r.free();}
});
