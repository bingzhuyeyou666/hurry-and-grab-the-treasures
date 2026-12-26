import {test} from 'node:test';
import A from 'node:assert/strict';
import {Vector3,PerspectiveCamera} from 'three';
import {alignFlightChase} from './game-flight-pointer.mjs';
import {meshHeight} from './ridge/terrain-data.mjs';

// Two measured poses at the legitimate free-flight recovery from the real
// south-facing visible slope. These are camera-only presentation fixtures,
// not teleport-based physical or native-browser gameplay tests.
const cases=[
 {p:[-12.849304778375233,10.209696309138792,350.64658808101115],heading:1.0360502033511056,pitch:1.0191666666666668},
 {p:[-12.685894770338507,9.325529642472123,351.55700078931386],heading:.9631614533511028,pitch:1.075}
];
const framing={distance:13.4,height:7.02,lead:23,aimHeight:-3.23};
const neutral={noseFollow:true,yaw:0,pitch:0};
const actualTerrain=(x,z)=>meshHeight(x,-z);
const view=(c,on,ground,obs=neutral,aspect=16/9)=>{
 const p=new Vector3(...c.p),eye=new Vector3(),aim=new Vector3();
 alignFlightChase(eye,aim,p,c.heading,c.pitch,{...framing,keepHullFramed:on},obs,ground);
 A.deepEqual(p.toArray(),c.p);
 const cam=new PerspectiveCamera(56,aspect,.04,1000);cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld(true);
 return {eye:eye.toArray(),aim:aim.toArray(),center:p.clone().project(cam).toArray(),forward:cam.getWorldDirection(new Vector3()).toArray()};
};
test('Ridge real measured terrain-constrained climb keeps the real hull centre in frame without lowering or moving the camera through ground',()=>{
 for(const c of cases){
  const old=view(c,false,actualTerrain),fixed=view(c,true,actualTerrain),ideal=view(c,true,()=>-100);
  A.ok(old.center[1]<-1,'previous actual centre is cropped');
  A.deepEqual(fixed.eye,old.eye);
  A.ok(fixed.eye[1]>=actualTerrain(fixed.eye[0],fixed.eye[2])+.89999999);
  A.ok(Math.abs(fixed.center[1]-ideal.center[1])<1e-10);
  A.ok(Math.abs(fixed.center[0]-ideal.center[0])<1e-10);
  A.ok(fixed.forward[1]>0.35,'the camera still looks upwards while the game hull climbs');
  A.ok(Math.abs(Math.atan2(fixed.forward[0],fixed.forward[2])-c.heading)<1e-10);
 }
});
test('unchanged unconstrained chase, retained old mode, independent observation, and floor continuity',()=>{
 for(const c of cases){
  A.deepEqual(view(c,true,()=>-100),view(c,false,()=>-100));
  for(const obs of [{noseFollow:true,observing:true,yaw:.42,pitch:-.21},{noseFollow:true,observing:true,yaw:0,pitch:0}])
   A.deepEqual(view(c,true,actualTerrain,obs),view(c,false,actualTerrain,obs));
  const un=view(c,true,()=>-100),floor=un.eye[1]-.9,delta=1e-5;
  const before=view(c,true,()=>floor-delta),after=view(c,true,()=>floor+delta);
  A.ok(Math.hypot(...after.forward.map((x,i)=>x-before.forward[i]))<1e-4);
  A.ok(Math.abs(after.center[1]-before.center[1])<1e-9);
 }
});
