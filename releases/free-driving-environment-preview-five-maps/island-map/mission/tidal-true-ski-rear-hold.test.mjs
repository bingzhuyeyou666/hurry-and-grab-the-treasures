import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {trueSkiRearSeat,trueSkiRearSpeed,createTidalTrueSkiRearView} from './tidal/true-ski-rear-view.mjs';
import {createScenarioRearHold,vehicleCameraKeys} from './truck-view.mjs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class{};globalThis.createImageBitmap??=async()=>({width:16,height:16,close(){}});
const trueRun=()=>({stage:'sea',done:false,formalRigidSki:true,skiPose:{speed:1.1,signed:-1.0,yaw:0}});
test('Rear hold is restricted to the actual optional true boat, stationary/astern ground speed, and never automatic terminal/counter or fast sideways travel',()=>{
 const r=trueRun();A(trueSkiRearSeat(r)&&trueSkiRearSpeed(r));
 A(trueSkiRearSeat({...r,formalRigidSki:null,practiceMode:'physical-ski'}));
 for(const mut of [{stage:'dock'},{done:true},{formalRigidSki:null},{skiPose:null},{physicalRecovery:{contact:{}}}])A(!trueSkiRearSeat({...r,...mut}));
 for(const skiPose of [{speed:4,signed:-1},{speed:1,signed:.5},{speed:NaN,signed:0},{speed:1,signed:NaN}])A(!trueSkiRearSpeed({...r,skiPose}));
 A(trueSkiRearSpeed({...r,skiPose:{speed:0,signed:0}}));
});
test('A dynamic hold owner releases exactly once, and the true boat rear key moves when its own gas key is rebound',()=>{
 const global=createBindings({storage:null}),v=createVehicleBindings(global,{storage:null});
 const keys=()=>vehicleCameraKeys(k=>v.actionFor('boat',k)||v.cameraConflict?.('boat',k));
 A.equal(keys().rear,'KeyC');A.equal(v.bind('boat','gas',{code:'KeyC'}).code,'camera-key');A(global.bind('help',{code:'KeyC'}).ok);A(v.bind('boat','gas',{code:'KeyB'}).ok);A.equal(keys().rear,'KeyM');A.equal(v.actionFor('boat','KeyB'),'gas');
 let eligible=true,active=false;const owner={definition:{rearHold:false},rearHoldMode:()=>eligible,holdRearCheck(on){return eligible&&(active=on)},closeRearCheck(){const was=active;active=false;return was}};
 const hold=createScenarioRearHold();A(hold.begin(owner,'KeyB'));A(active);A(!hold.begin(owner,'KeyB'));A(!hold.end('KeyC'));A(active);A(hold.end('KeyB'));A(!active);
 eligible=false;A(!hold.begin(owner,'KeyB'));
});
test('Actual stock stern socket gives a real back-facing observation and registered solid can reject every bounded candidate without moving the rigid ski',async()=>{
 await R.init();
 const bytes=readFileSync(new URL('./fleet/water-ski.glb',import.meta.url)),loader=new GLTFLoader();
 const jet=(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
 jet.scale.setScalar(.64);jet.position.set(2,.025,-250);jet.rotation.y=-.38;
 const scene=new T.Scene;scene.add(jet);
 // Independent simple actor exclusion fixture; production uses its actual seated GLB.
 const rider=new T.Mesh(new T.BoxGeometry(.24,.48,.3));rider.position.set(2,.72,-250);scene.add(rider);
 scene.updateMatrixWorld(true);
 const world=new R.World({x:0,y:0,z:0}),body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(2,.025,-250));const r={...trueRun(),world,body,refs:new Map(),skiPose:{...trueRun().skiPose,yaw:-.38}};
 const view=createTidalTrueSkiRearView(scene),camera=new T.PerspectiveCamera(),eye=new T.Vector3(),aim=new T.Vector3(),original=jet.matrixWorld.clone();
 try {
  A(view.place(r,jet,rider,eye,aim,camera));
  const back=new T.Vector3(Math.sin(-.38),0,Math.cos(-.38));
  A(aim.clone().sub(eye).setY(0).normalize().dot(back)>.9999);A(camera.fov===74&&camera.near===.035);A(jet.matrixWorld.equals(original));
  const blocker=world.createCollider(R.ColliderDesc.cuboid(1,1,1).setTranslation(eye.x,eye.y+.2,eye.z));r.refs.set(blocker.handle,{id:'fixture-real-camera-obstacle'});world.step();
  A(!view.place(r,jet,rider,eye,aim,camera));A(jet.matrixWorld.equals(original));A.deepEqual({...body.translation()},{x:2,y:.02500000037252903,z:-250});
 }finally{world.free();}
});
