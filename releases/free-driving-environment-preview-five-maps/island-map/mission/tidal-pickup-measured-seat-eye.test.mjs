import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CAB_EYE,CAB_LENS} from './truck-view.mjs';
import {createTidalPickupFaceEye,bindTidalPickupCab,bindMeasuredTidalPickupCab} from './tidal/tidal-pickup-cab.mjs';
globalThis.self=globalThis;
globalThis.ProgressEvent??=class extends Event {};
globalThis.createImageBitmap=async()=>({width:8,height:8,close(){}});
const loader=new GLTFLoader(),load=async file=>{
 const b=readFileSync(new URL('./fleet/'+file,import.meta.url));
 return (await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;
};
const [standing,actor,truck,cluster]=await Promise.all(['hero.glb','hero-car.glb','pickup-v04.glb','pickup-cab-cluster.glb'].map(load));
const createDoc={createElement(){return {getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>{o[k]=v;return true;}})}}}};
function independentFacePoint(){
 standing.updateMatrixWorld(true);actor.updateMatrixWorld(true);
 const from=standing.getObjectByName('Hero_D'),to=actor.getObjectByName('Hero_D');
 A.equal(from.geometry.attributes.position.count,21306);A.equal(to.geometry.attributes.position.count,21306);
 const f=from.geometry.attributes.position,t=to.geometry.attributes.position,v=i=>new T.Vector3().fromBufferAttribute(f,i),w=i=>new T.Vector3().fromBufferAttribute(t,i),eye=new T.Vector3();
 for(const x of [-.018,.018]){
  const hit=new T.Raycaster(new T.Vector3(x,1.65,-1),new T.Vector3(0,0,1),0,2).intersectObject(from,false)[0];
  A(hit);const ids=[hit.face.a,hit.face.b,hit.face.c],beta=new T.Vector3();
  T.Triangle.getBarycoord(from.worldToLocal(hit.point.clone()),...ids.map(v),beta);
  eye.addScaledVector(to.localToWorld(new T.Vector3().addScaledVector(w(ids[0]),beta.x).addScaledVector(w(ids[1]),beta.y).addScaledVector(w(ids[2]),beta.z)),.5);
 }
 return eye;
}
function mount(){
 const s=truck.getObjectByName('seat_driver'),q=s.getWorldQuaternion(new T.Quaternion());
 actor.position.copy(s.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.013,0).applyQuaternion(q)));
 actor.quaternion.copy(q);actor.scale.setScalar(truck.scale.x);actor.updateMatrixWorld(true);
}
test('real Tide Port seated face reader tracks the same actual mounted mesh through rotated, pitched and translated vehicle; invalid mesh falls back',()=>{
 const measured=createTidalPickupFaceEye(actor);A(measured);
 A.equal(createTidalPickupFaceEye(new T.Group()),null);
 truck.scale.setScalar(.394);
 for(const rotation of [[0,0,0],[.15,-.72,-.06],[-.1,.8,.08]]){
  truck.position.set(7,1.44,-24);truck.rotation.set(...rotation,'YXZ');truck.updateMatrixWorld(true);mount();
  const actual=independentFacePoint(),out=measured(new T.Vector3());A(actual.distanceTo(out)<1e-9);
  const old=truck.localToWorld(new T.Vector3(...CAB_EYE));A.ok(old.distanceTo(out)>.075);
 }
});
test('Tide-only anatomical cockpit view uses one original near distance forward of actual face, original direction, same lens and actual actors unchanged',()=>{
 const cab=bindMeasuredTidalPickupCab(truck,cluster,actor,createDoc),eye=new T.Vector3(),aim=new T.Vector3(),cam=new T.PerspectiveCamera();
 const oldDir=new T.Vector3(0,-.175*5.6,-5.6).applyQuaternion(truck.getWorldQuaternion(new T.Quaternion())).normalize();
 const transforms=JSON.stringify([truck.position,truck.quaternion,truck.scale,actor.position,actor.quaternion,actor.scale]);
 for(const lens of ['normal','wide']){
  cab.pose(eye,aim,cam,lens);const actual=independentFacePoint();
  A.ok(Math.abs(eye.distanceTo(actual)-CAB_LENS.near)<1e-9);
  A.ok(eye.clone().sub(actual).normalize().distanceTo(new T.Vector3(0,0,-1).applyQuaternion(truck.getWorldQuaternion(new T.Quaternion())))<1e-9);
  A.ok(aim.clone().sub(eye).normalize().distanceTo(oldDir)<1e-9);
  A.equal(cam.near,.024);A.equal(cam.fov,lens==='normal'?65:73);
 }
 A.equal(JSON.stringify([truck.position,truck.quaternion,truck.scale,actor.position,actor.quaternion,actor.scale]),transforms);
});
