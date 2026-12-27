import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {atvRearSeat,atvRearSpeed,ATV_REAR_RADIUS,createATVRearObservation} from './tidal/atv-rear-view.mjs';
import {TidalATVPractice,initPhysics} from './tidal/sim.mjs';
import {createScenarioRearHold,vehicleCameraKeys} from './truck-view.mjs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';
import {SCALE} from './tidal/atv-physics.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class{};globalThis.createImageBitmap??=async()=>({width:16,height:16,close(){}});
const valid=()=>({stage:'land',landVehicle:'trail_atv',atv:{yaw:0,planarSpeed:2.99},v:-2.99});
test('Only the actual mounted land ATV may use stationary/astern external observation, not forward driving, other seats or terminal state',()=>{
 const r=valid();A(atvRearSeat(r)&&atvRearSpeed(r));A(atvRearSpeed({...r,atv:{...r.atv,planarSpeed:0},v:0}));
 for(const change of [{stage:'air'},{stage:'dock'},{stage:'sea'},{done:true},{landVehicle:'pickup'},{atv:null}])A(!atvRearSeat({...r,...change}));
 for(const change of [{v:.121},{v:NaN},{atv:{...r.atv,planarSpeed:3.21}},{atv:{...r.atv,planarSpeed:NaN}}])A(!atvRearSpeed({...r,...change}));
 A(atvRearSeat({...r,practiceMode:'atv',landVehicle:'trail_atv'}));
});
const glb=async(name)=>{const b=readFileSync(new URL('./tidal/assets/'+name,import.meta.url));return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
test('Real stock ATV/seat and original Rapier colliders exclude the too-close rear rack lens, choose a clear lens, and refuse fully blocked lenses without changing the ATV',async()=>{
 await initPhysics();const r=new TidalATVPractice({atvTrial:true});r.startPractice({lesson:true});
 try{
  const [machine,rider]=await Promise.all([glb('trail-atv.glb'),glb('hero-atv.glb')]);const scene=new T.Scene();
  for(const g of [machine,rider]){g.scale.setScalar(SCALE);scene.add(g);}
  function position(){machine.position.set(r.location.x,r.location.y,r.location.z);machine.rotation.y=r.atv.yaw;machine.updateMatrixWorld(true);const s=machine.getObjectByName('seat_driver'),q=s.getWorldQuaternion(new T.Quaternion());rider.position.copy(s.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.013,0).applyQuaternion(q)));rider.quaternion.copy(q);scene.updateMatrixWorld(true)}position();
  const camera=new T.PerspectiveCamera(),eye=new T.Vector3(),aim=new T.Vector3(),view=createATVRearObservation(),identity={x:0,y:0,z:0,w:1},shape=new R.Ball(ATV_REAR_RADIUS),rack=machine.getObjectByName('cargo_anchor').getWorldPosition(new T.Vector3());
  const touches=p=>r.world.intersectionWithShape(p,identity,shape,undefined,undefined,undefined,undefined,c=>c.isEnabled()&&(c.handle===r.floor.handle||r.refs.has(c.handle)||r.atv.cols.some(x=>x.c.handle===c.handle)));
  const tooClose=rack.clone().add(new T.Vector3(0,.435,0));A(touches(tooClose),'old visually empty near camera overlaps real rider collider');
  const before=JSON.stringify(r.snapshot()),pose=machine.matrixWorld.clone();A(view.place(r,{machine,rider},eye,aim,camera));
  A.equal(touches(eye),null);A(new T.Box3().setFromObject(machine).distanceToPoint(eye)>=ATV_REAR_RADIUS);A(new T.Box3().setFromObject(rider).distanceToPoint(eye)>=ATV_REAR_RADIUS);
  A(aim.clone().sub(eye).setY(0).normalize().dot(new T.Vector3(0,0,1))>.9999);A(eye.z>rack.z+.10&&camera.near===.05);A(machine.matrixWorld.equals(pose));A.equal(JSON.stringify(r.snapshot()),before);
  // Test-only actual fixed shape behind the original vehicle; neither a
  // new production wall nor a pose setter. Its Y/Z do not touch the rider.
  const wall=r.world.createCollider(R.ColliderDesc.cuboid(.24,.20,.045).setTranslation(eye.x,rack.y+.48,rack.z+.235));r.refs.set(wall.handle,{id:'test-only-real-rear-camera-obstacle'});r.world.step();position();
  const blocked=JSON.stringify(r.snapshot());A(!view.place(r,{machine,rider},eye,aim,camera));A.equal(JSON.stringify(r.snapshot()),blocked);
 }finally{r.free()}
});
test('Rear observation uses each vehicle independent effective key and same-owner press/release lifetime, preserving other binding scopes',()=>{
 const g=createBindings({storage:null}),v=createVehicleBindings(g,{storage:null});const keys=()=>vehicleCameraKeys(k=>v.actionFor('atv',k)||v.cameraConflict?.('atv',k));
 A.equal(keys().rear,'KeyC');A(g.bind('help',{code:'KeyC'}).ok);A(v.bind('atv','gas',{code:'KeyB'}).ok);A.notEqual(keys().rear,'KeyC');A.notEqual(keys().rear,'KeyB');A.equal(v.actionFor('pickup','KeyB'),null);
 let active=false;const owner={rearHoldMode:()=>true,holdRearCheck:on=>(active=on,true),closeRearCheck:()=>{const was=active;active=false;return was}};const h=createScenarioRearHold();A(h.begin(owner,keys().rear));A(active);A(!h.begin(owner,keys().rear));A(!h.end('KeyC'));A(active);A(h.end(keys().rear));A(!active);
});
