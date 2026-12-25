import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import {createScenarioRearHold,stockPickupRearPose,vehicleCameraKeys} from './truck-view.mjs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';
function owner(enabled=true){
 let state=false,allowed=true;
 return {definition:{rearHold:enabled},read:()=>state,allowed:x=>allowed=x,
  holdRearCheck(on){if(!allowed||!on)return false;state=true;return true;},
  closeRearCheck(){const old=state;state=false;return old;}};
}
test('Temporary scenario rear view belongs to one current session and physical hold; repeat or mismatched release cannot change it',()=>{
 const v=createScenarioRearHold(),a=owner(),b=owner(),old=owner(false);
 A(!v.begin(old,'KeyC'));A(v.begin(a,'KeyC'));A(a.read());A(!v.begin(a,'KeyC'));A(!v.begin(b,'KeyM'));
 A(!v.end('KeyM'));A(a.read());A(v.end('KeyC'));A(!a.read()&&!v.active());A(!v.end('KeyC'));
 A(v.begin(b,'pointer:7'));A(v.end());A(!b.read());A(!v.active());
});
test('Temporary rear view owner rejects unqualified motion and releases an already closed camera cleanly',()=>{
 const v=createScenarioRearHold(),a=owner();a.allowed(false);A(!v.begin(a,'KeyC'));A(!v.active());
 a.allowed(true);A(v.begin(a,'KeyC'));a.closeRearCheck();A(!v.end('KeyC'));A(!v.active()&&!a.read());
});
test('Stock rear camera attaches to actual vehicle origin and looks toward its rear at both signed headings, without touching body pose',()=>{
 for(const yaw of [-.85,.92]){
  const t=new T.Object3D();t.position.set(4,26.6,-8);t.rotation.set(.10,yaw,0,'YXZ');t.scale.setScalar(.394);t.updateMatrixWorld(true);
  const before=t.matrixWorld.clone(),eye=new T.Vector3(),aim=new T.Vector3(),camera=new T.PerspectiveCamera();
  stockPickupRearPose(t,eye,aim,camera,()=>26.6);
  const want=t.localToWorld(new T.Vector3(0,2.73,2.09));A(eye.distanceTo(want)<1e-8);
  const back=new T.Vector3(0,0,1).applyQuaternion(t.quaternion).setY(0).normalize();
  A(aim.clone().sub(eye).normalize().dot(back)>.98);A(camera.near===.035&&camera.fov===64);A(before.equals(t.matrixWorld));
 }
});
test('Rear hold uses a distinct currently unused camera key even when driving and earlier camera keys are rebound',()=>{
 const g=createBindings({storage:null}),v=createVehicleBindings(g,{storage:null});
 A(g.bind('weather',{code:'KeyV'}).ok);A(g.bind('help',{code:'KeyC'}).ok);A(v.bind('pickup','left',{code:'KeyB'}).ok);
 const keys=vehicleCameraKeys(k=>v.actionFor('pickup',k));A.equal(keys.view,'KeyM');A.equal(keys.rear,'KeyN');
 A(!v.actionFor('pickup',keys.rear));A.equal(v.actionFor('pickup','KeyB'),'left');A.equal(v.actionFor('pickup','KeyS'),'brake');
});
