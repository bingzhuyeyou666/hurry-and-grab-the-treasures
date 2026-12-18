import test from 'node:test';
import A from 'node:assert/strict';
import {Bone,Group,Vector3} from 'three';
import {bindDockBoots,legSolution} from './dock-boot-fit.mjs';

test('two-bone landing solves a reachable point without stretching either link',()=>{
 const a=new Vector3(0,.5,0),b=new Vector3(.11,.29,.04),c=new Vector3(0,.17,-.1),d=new Vector3(.05,.10,-.08);
 const x=legSolution(a,b,c,d);
 A.ok(x&&x.ankle.distanceTo(d)<1e-10);
 A.ok(Math.abs(x.knee.distanceTo(a)-b.distanceTo(a))<1e-10);
 A.ok(Math.abs(x.knee.distanceTo(x.ankle)-b.distanceTo(c))<1e-10);
 const y=legSolution(a,b,c,new Vector3(10,2,0));A.ok(y.ankle.distanceTo(a)<a.distanceTo(b)+b.distanceTo(c));
});
test('boat end-pose correction preserves the root and is exactly reversible before paused/resized repaint',()=>{
 const o=new Group(),hips=new Bone();o.add(hips);hips.position.set(0,.62,.08);
 for(const sign of [-1,1]){
  const side=sign<0?'L':'R',a=new Bone(),b=new Bone(),c=new Bone();
  [a.name,b.name,c.name]=['Thigh','Shin','Foot'].map(x=>x+side);
  hips.add(a);a.add(b);b.add(c);
  a.position.set(sign*.14,0,0);b.position.set(0,-.27,-.21);c.position.set(0,-.20,.205);
 }
 const apply=bindDockBoots(o),at=o.getObjectByName('FootL');
 const get=()=>at.getWorldPosition(new Vector3()).toArray(),before=get();
 A.equal(apply(.69),false);A.deepEqual(get(),before);
 A.equal(apply(1),true);const after=get();A.ok(after[1]<before[1]);A.ok(after[0]<before[0]);A.deepEqual(hips.position.toArray(),[0,.62,.08]);
 apply.restore();A.deepEqual(get(),before);
 apply(1);A.deepEqual(get(),after);
 apply.restore();A.deepEqual(get(),before);
});
