import test from 'node:test';import A from 'node:assert/strict';import * as T from 'three';import R from '@dimforge/rapier3d-compat';
import {TidalATVPractice,Race,initPhysics} from './tidal/sim.mjs';
import {makeScenario} from './maps/session.mjs';
import {DT,LIMIT,deck} from './tidal/routes.mjs';
import {validATVFloorContact,limitATVVisualDroop} from './tidal/atv-apron-shoulder.mjs';import {portSlabVertical,runwaySlab} from './tidal/approach-art.mjs';
await initPhysics();
const options={atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true};
function art(){
 const scene=new T.Scene(),slabs=[runwaySlab,[-11,116,61,214],[37,119,32,116],[3,229,69,28]];
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),slabs.length);
 for(const [i,[x,s,w,d]] of slabs.entries()) mesh.setMatrixAt(i,new T.Matrix4().compose(new T.Vector3(x,portSlabVertical.centre,-s),new T.Quaternion(),new T.Vector3(w,portSlabVertical.height,d)));
 scene.add(mesh);
 const road=deck(),roadG=new T.BufferGeometry();roadG.setAttribute('position',new T.BufferAttribute(road.position,3));roadG.setAttribute('uv',new T.BufferAttribute(road.uv,2));roadG.setIndex(new T.BufferAttribute(road.index,1));const roadMesh=new T.Mesh(roadG,new T.MeshBasicMaterial());scene.add(roadMesh);
 const y=portSlabVertical.centre+portSlabVertical.height/2+.011,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([14,y,18,14,y,20,16,y,18],3));const paving=new T.Mesh(g,new T.MeshBasicMaterial());scene.add(paving);
 const box=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1);box.setMatrixAt(0,new T.Matrix4().compose(new T.Vector3(16,2.2,-7),new T.Quaternion(),new T.Vector3(1,1.2,1)));scene.add(box);
 return {scene,roadMesh,slabs,proceduralMeshes:[mesh,box],paving:{mesh:paving,physicalTop:[0]},freightMeshes:[],warehouseRoots:[],streetRoot:null,gantryBed:null};
}
const ray=(r,x,z)=>{const d=r.floor.castRay(new R.Ray({x,y:12,z},{x:0,y:-1,z:0}),25,true);return d===null||d<0?null:12-d;};
test('Free ATV only: authored continuous supports, real outer edge and registered static fixture, no duplicate registry after reset',async()=>{
 let race;class Actual extends Race{static atvPracticeClass(){const P=super.atvPracticeClass();return class extends P{constructor(...a){super(...a);race=this;}}}}
 const s=art();let calls=0;
 const game=await makeScenario({domElement:{},renderLists:{dispose(){}}},{id:'tidal-port',practiceMode:'atv',Race:Actual,initPhysics,step:DT,limit:LIMIT,options,controls:u=>u,project:r=>({atvLand:!!r.atvPracticeLand}),assemble:async()=>({paint(){}}),buildWorld:async()=>({physicalPracticeLand:()=>{calls++;return s;}})});
 try{
  const beforeRef=race.refs.size,beforeCount=race.world.colliders.len();
  game.start(null);const initialRecord=race.atvPracticeLand,n=race.world.colliders.len(),refs=race.refs.size;
  A(initialRecord);A.equal(calls,1);A.equal(refs,beforeRef+1);A(n>beforeCount);
  A(Math.abs(ray(race,19,88)-(portSlabVertical.centre+portSlabVertical.height/2))<.00005);
  A.equal(ray(race,24,88),null);A.equal(game.result(),null);
  game.start(null);A.notEqual(race.atvPracticeLand,initialRecord);A.equal(calls,2);A.equal(race.refs.size,refs);A.equal(race.world.colliders.len(),n);
  race.reset();A.equal(race.atvPracticeLand,null);A.equal(race.refs.size,beforeRef);A.equal(race.world.colliders.len(),beforeCount);A.equal(ray(race,19,88),null);
 }finally{game.dispose();}
});
test('ATV directed lesson retains exact original course even if static source exists; legacy direct practice remains compatible',()=>{
 const source=art();const r=new TidalATVPractice(options);try{
  const before=r.refs.size;r.startPractice({lesson:true,land:source});A(r.atvLesson);A.equal(r.atvPracticeLand,undefined);A.equal(r.refs.size,before);A.equal(ray(r,19,88),null);
  r.reset();r.startPractice();A.equal(r.atvPracticeLand,undefined);A.equal(r.refs.size,before);A.equal(ray(r,19,88),null);
 }finally{r.free();}
});
test('Formal connected ATV is separate opt-in, registers only during real land ownership and releases every reset or dock',()=>{
 const r=new Race(options),source=art(),before=r.refs.size,colliders=r.world.colliders.len();
 try{
  A.equal(r.formalATVConnected,false);A.equal(r.setFormalATVConnected(true,()=>source),false);
  A.equal(r.setLandVehicle('trail_atv'),true);A.equal(r.setFormalATVConnected(true,null),false);
  let calls=0;A.equal(r.setFormalATVConnected(true,()=>{calls++;return source}),true);
  A(r.formalATVConnected);A.equal(calls,0);A.equal(r.refs.size,before);
  r.step({});A.equal(r.setFormalATVConnected(false),false);
  r.enter('land');const record=r.formalATVLand;A(record);A.equal(calls,1);
  const shoulder=r.formalATVShoulder;A(shoulder);A.equal(shoulder.triangles,812);A.equal(shoulder.oldSupportProbes,820);A.equal(shoulder.mesh.parent,source.scene);A.equal(shoulder.mesh.material,source.roadMesh.material);
  const sh=r.floor.shape,mesh=shoulder.mesh.geometry,pos=mesh.attributes.position.array,idx=mesh.index.array;const v0=sh.vertices.length-pos.length,i0=sh.indices.length-idx.length;
  A.deepEqual(sh.vertices.subarray(v0),pos);A.deepEqual(Array.from(sh.indices.subarray(i0),x=>x-v0/3),Array.from(idx));A.equal(ray(r,24,88),null);
  const wheel=r.atv.cols.find(c=>c.wheel===0),priorPos=r.body.translation(),groundContact=validATVFloorContact(wheel.c,r.floor);A(groundContact);r.atv.support[0].travel=-.012;limitATVVisualDroop(r);A(r.atv.support[0].travel>-.012&&r.atv.support[0].travel<=0);A.deepEqual(r.body.translation(),priorPos);
  A.equal(validATVFloorContact(wheel.c,r.floor,{...groundContact,point2:{x:50,y:2,z:50}}),null);
  A.equal(r.refs.size,before+1);A(Math.abs(ray(r,19,88)-(portSlabVertical.centre+portSlabVertical.height/2))<.00005);
  r.enter('dock');A.equal(r.formalATVLand,null);A.equal(r.formalATVShoulder,null);A.equal(shoulder.mesh.parent,null);A.equal(r.refs.size,before);A.equal(ray(r,19,88),null);
  r.enter('sea');A(!r.formalATVLand);r.reset();A.equal(r.formalATVConnected,false);A.equal(r.formalATVLandSource,null);A.equal(r.world.colliders.len(),colliders);
  r.setLandVehicle('trail_atv');r.enter('land');A(!r.formalATVLand);A.equal(ray(r,19,88),null);A.equal(calls,1);
  r.reset();r.setLandVehicle('trail_atv');r.setFormalATVConnected(true,()=>source);r.enter('land');A(r.formalATVLand);A(r.formalATVShoulder);r.enter('lost');A(r.formalATVLand);r.reset();A.equal(r.refs.size,before);A.equal(r.world.colliders.len(),colliders);A.equal(r.formalATVLand,null);A.equal(r.formalATVShoulder,null);
 }finally{r.free();}
});

test('Formal ATV shoulder refuses nonmatching visible road and restores original ground rather than registering a hidden ramp',()=>{
 const r=new Race(options),source=art(),before=r.refs.size;
 try{
  A(r.setLandVehicle('trail_atv'));A(r.setFormalATVConnected(true,()=>({...source,roadMesh:new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial())})));
  A.throws(()=>r.enter('land'),/actual draw road differs/);A.equal(r.formalATVLand,null);A(!r.formalATVShoulder);A.equal(r.refs.size,before);A.equal(ray(r,19,88),null);
 }finally{r.free();}
});
