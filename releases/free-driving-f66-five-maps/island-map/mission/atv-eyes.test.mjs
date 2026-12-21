import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {ATV_EYE,ATV_LENS,atvEyes} from './tidal/atv-eyes.mjs'
import {SLOT_TOP} from './tidal/atv-course.mjs'
import {SCALE} from './tidal/atv-physics.mjs'
import {V} from './tidal/routes.mjs'
const loaded=async id=>{
 const a=await readFile(new URL('./tidal/assets/'+id+'.glb',import.meta.url));
 return (await new GLTFLoader().parseAsync(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength),'')).scene;
}
test('actual mounted rider does not mask the road and the real grips/body cross the image at the foot',async()=>{
 const car=await loaded('trail-atv'),rider=await loaded('hero-atv');
 car.position.y=V;car.scale.setScalar(SCALE);
 const scene=new T.Scene;scene.add(car,rider);
 const seat=car.getObjectByName('seat_driver');
 rider.position.copy(seat.getWorldPosition(new T.Vector3())).add(new T.Vector3(0,.013,0));rider.scale.setScalar(SCALE);
 scene.updateMatrixWorld(true);
 const camera=new T.PerspectiveCamera(ATV_LENS.fov,16/9,ATV_LENS.near,1850);
 const eye=new T.Vector3(),aim=new T.Vector3();atvEyes(eye,aim,car);
 assert.ok(eye.y-V<SLOT_TOP-.20);
 assert.equal(eye.x,0);assert.ok(aim.z<eye.z);
 camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld(true);
 const ray=new T.Raycaster(),forward=camera.getWorldDirection(new T.Vector3());
 const dot=p=>p.clone().sub(eye).dot(forward);let personPixels=0,vehicleLow=0,coveredUpper=0;
 for(let yi=0;yi<46;yi++)for(let xi=0;xi<82;xi++){
  const x=(xi+.5)/41-1,y=(yi+.5)/23-1;ray.setFromCamera(new T.Vector2(x,y),camera);
  const hits=ray.intersectObjects([car,rider],true).find(h=>dot(h.point)>=ATV_LENS.near&&dot(h.point)<=1.25);
  if(!hits)continue;
  let owner=hits.object;
  while(owner.parent!==scene)owner=owner.parent;
  if(owner===rider)personPixels++;
  if(owner===car&&y<-.30)vehicleLow++;
  if(y>-.25&&Math.abs(x)<.75)coveredUpper++;
 }
 assert.ok(vehicleLow>40,'actual vehicle not visible in lower view');
 assert.ok(coveredUpper<18,'face or car masks forward road: '+coveredUpper);
 console.log('Actual visible ATV lower pixels:',vehicleLow,'mesh rider pixels:',personPixels,'central forward blocked:',coveredUpper);
});
test('camera neither banks with the scene nor automatically looks behind in reverse',()=>{
 const m=new T.Group();m.position.set(12,1.44,-90);m.scale.setScalar(.64);m.rotation.y=.31;
 const e=new T.Vector3(),a=new T.Vector3();atvEyes(e,a,m);
 const flow=a.clone().sub(e);assert.ok(flow.z<-4);
 assert.ok(Math.abs(flow.y+ATV_LENS.drop*ATV_LENS.look)<1e-9);
 assert.deepEqual(m.position.toArray(),[12,1.44,-90]);assert.equal(m.rotation.y,.31);
 assert.ok(ATV_EYE[1]>.94)
});
