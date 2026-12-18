import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {LIMIT,opticalScope,prepareMirror} from './outer-optics.mjs';
test('quay is optical, factory and high camera are not reflected into an unrelated bay',()=>{
 assert.equal(opticalScope(750,.8,446).quay,1);
 assert.equal(opticalScope(532.5,4.25,343.5).quay,0);
 assert.equal(opticalScope(930,1,454).quay,0);
 assert.equal(opticalScope(749,.24,454).valid,true);
 assert.equal(opticalScope(749,.20,454).valid,false);
 assert.equal(opticalScope(749,15,454).valid,false);
 assert.deepEqual([LIMIT.width,LIMIT.draws,LIMIT.triangles],[384,96,38000]);
 let w=1;
 for(let z=470;z<511;z++){const d=opticalScope(749,1,z).quay;assert.ok(d<=w);w=d;}
});
test('scene-plane mirror preserves projected plane and oblique-culls underwater geometry',()=>{
 const a=new T.PerspectiveCamera(55,16/9,.025,6200),m=new T.PerspectiveCamera(),p=new T.Matrix4();
 a.position.set(749,1.27,447.7);a.lookAt(751.8,.39,424.9);a.updateMatrixWorld();
 assert.ok(prepareMirror(a,m,p));assert.ok(Math.abs(m.position.y+1.36)<1e-10);
 const point=(x,y,z,cam)=>new T.Vector4(x,y,z,1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
 const above=point(749,.15,433,m), below=point(749,-.27,433,m);
 assert.ok(above.z+above.w>0);assert.ok(below.z+below.w<0);
 const optical=new T.Vector4(751,-.045,430,1).applyMatrix4(p), projection=point(751,-.045,430,a);
 assert.ok(Math.abs(optical.x/optical.w+projection.x/projection.w)<1e-8);
 assert.ok(Math.abs(optical.y/optical.w-projection.y/projection.w)<1e-8);
});
