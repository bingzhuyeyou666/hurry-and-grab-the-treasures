import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {mirrorFrustum,reflectEye,rearSampleDue} from './truck-mirror-optics.mjs';
const V=(...p)=>new T.Vector3(...p);
test('cropped real rear projection maps each mirror edge and clips volumes behind the pane',()=>{
 const c=new T.PerspectiveCamera(),eye=V(.66,.36,1.1),center=V(0,0,0),right=V(1,0,0),up=V(0,1,0),normal=V(0,0,1);
 assert.ok(mirrorFrustum(c,{eye,center,right,up,normal,width:.6,height:.4}));
 assert.deepEqual(c.position.toArray(),[.66,.36,-1.1]);
 for(const x of [-1,1])for(const y of [-1,1]){
  const v=V(.3*x,.2*y,0).project(c);assert.ok(Math.abs(v.x+x)<1e-8);assert.ok(Math.abs(v.y-y)<1e-8)
 }
 assert.ok(V(0,0,-.01).project(c).z<-1);assert.ok(V(0,0,.03).project(c).z>-1);
 assert.equal(mirrorFrustum(c,{eye:V(1,1,-1),center,right,up,normal,width:.6,height:.4}),false);
});
test('angled mounted pane rays really reflect, independent of world rotation/driver position',()=>{
 const center=V(5,-.5,-2),normal=V(.31,.110,.95).normalize(),eye=center.clone().add(normal).add(V(.65,.25,.72));
 for(const p of [center,center.clone().add(V(0,1,0).cross(normal).multiplyScalar(.20))]){
  const proposed=p.clone().sub(eye).normalize().reflect(normal);
  const actual=p.clone().sub(reflectEye(eye,center,normal)).normalize();
  assert.ok(proposed.distanceTo(actual)<1e-9)
 }
});
test('a traffic reflection still renews even if the cockpit is stationary',()=>{
 assert.equal(rearSampleDue(106,100,7,false),false);
 assert.equal(rearSampleDue(107,100,7,false),true);
 assert.equal(rearSampleDue(120,100,7,true),false);
 assert.equal(rearSampleDue(121,100,7,true),true);
 assert.equal(rearSampleDue(0,100,7,true),true);
});
