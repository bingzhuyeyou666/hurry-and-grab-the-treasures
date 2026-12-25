import test from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import {Race,initPhysics} from './tidal/sim.mjs';
import {DT,LIMIT,V} from './tidal/routes.mjs';
import {runwaySlab,portSlabVertical} from './tidal/approach-art.mjs';
import {makeScenario} from './maps/session.mjs';
import {registerPickupPracticeLand} from './tidal/physical-land-registry.mjs';
await initPhysics();
function sourceScene(){
 // Unit fixture for original declarative concrete plus explicit static
 // ownership. It is not the ordinary full rendered port; that production
 // scene, all true GLBs and real input trajectories are verified separately.
 const scene=new T.Scene(),slabs=[runwaySlab,[-11,116,61,214],[37,119,32,116],[3,229,69,28]];
 const g=new T.BoxGeometry(1,1,1),m=new T.MeshBasicMaterial();
 const procedural=new T.InstancedMesh(g,m,5);
 for(const [i,[x,s,w,d]]of slabs.entries()){
  const pose=new T.Matrix4().compose(new T.Vector3(x,portSlabVertical.centre,-s),new T.Quaternion(),new T.Vector3(w,portSlabVertical.height,d));
  procedural.setMatrixAt(i,pose);
 }
 // A declared isolated fixed test volume; no invented volume is installed
 // in production by this fixture. It retains its exact visible boundary.
 procedural.setMatrixAt(4,new T.Matrix4().compose(new T.Vector3(16,2.15,-7),new T.Quaternion(),new T.Vector3(1,1.2,1)));
 scene.add(procedural);
 const top=portSlabVertical.centre+portSlabVertical.height/2+.011;
 const p=new T.BufferGeometry();p.setAttribute('position',new T.Float32BufferAttribute([14,top,18,14,top,20,16,top,18],3));
 const paving=new T.Mesh(p,m);scene.add(paving);
 // A non-owner moving display object and an alpha plane owned by a static
 // scene subtree must not become invisible collision walls.
 const dynamic=new T.Mesh(new T.BoxGeometry(2,2,2),m);dynamic.position.set(-16,2,12);scene.add(dynamic);
 const street=new T.Group(),decal=new T.Mesh(new T.PlaneGeometry(3,2),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
 decal.position.set(18,2,-7);street.add(decal);scene.add(street);
 return {scene,slabs,proceduralMeshes:[procedural],paving:{mesh:paving,physicalTop:[0]},freightMeshes:[],warehouseRoots:[],streetRoot:street,gantryBed:null};
}
test('Explicit static port practice ownership: real slab extensions and declared triangles only, no moving display or alpha plane physics',()=>{
 const r=new Race({atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true});try{
  const art=sourceScene(),before=r.refs.size;
  const record=registerPickupPracticeLand(R,r,art);
  A.equal(record.actualPaving,1);A.equal(record.groundTriangles,record.baseTris+9);A.equal(record.excluded.decorative,1);
  A.equal(record.stats.objects,1);A.equal(r.refs.size,before+1);
  const ray=(x,z)=>r.floor.castRay(new R.Ray({x,y:10,z},{x:0,y:-1,z:0}),20,true);
  A(Math.abs(10-ray(18,90)-(portSlabVertical.centre+portSlabVertical.height/2))<.00005);
  A(ray(18,103)<0||ray(18,103)===null);
  r.world.step(); // refresh the actual spatial query pipeline after registration
  const selected=c=>r.refs.get(c.handle)?.type==='visual-exact-static';
  const contact=x=>r.world.castRay(new R.Ray({x,y:2.0,z:10},{x:0,y:0,z:-1}),25,false,undefined,undefined,undefined,undefined,selected);
  A(contact(16));A.equal(contact(-16),null);A.equal(contact(18),null);
 }finally{r.free();}
});
test('Only actual optional pickup practice consumes provided static source, resets preserve single world registry and old scoring',async()=>{
 let body;class Actual extends Race{static physicalPickupPracticeClass(){const P=super.physicalPickupPracticeClass();return class extends P{constructor(...x){super(...x);body=this}}}}
 const art=sourceScene();const game=await makeScenario({domElement:{},renderLists:{dispose(){}}},{id:'tidal-port',practiceMode:'physical-pickup',Race:Actual,initPhysics,step:DT,limit:LIMIT,
  options:{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},controls:u=>u,project:r=>({practicePickup:{fell:r.pickupFell,wheels:r.pickupPose?.groundCount??0}}),assemble:async()=>({paint(){}}),
  buildWorld:async()=>({physicalPracticeLand:()=>art})});
 try{
  game.start(null);const identity=body.landPhysics,n=body.world.colliders.len();A(identity);A.equal(body.pickupPose.groundCount,4);
  game.start(null);A.equal(body.landPhysics,identity);A.equal(body.world.colliders.len(),n);A.equal(body.pickupPose.groundCount,4);A.equal(game.result(),null);
 }finally{game.dispose();}
});

test('Formal optional pickup: actual land owner activates at land only, stays on dock, restores exact floor before sea and on failed retry',()=>{
 const r=new Race({atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true});
 const art=sourceScene();let calls=0;const src=()=>{calls++;return art;};
 const count=()=>[...r.refs.values()].filter(o=>o.type==='visual-exact-static').length;
 const ray=()=>r.floor.castRay(new R.Ray({x:18,y:10,z:90},{x:0,y:-1,z:0}),20,true);
 const original=ray();const handle=r.floor.handle;
 try{
  A(r.setFormalRapierPickup(true,src));A.equal(calls,0);A.equal(count(),0);A.equal(ray(),original);
  r.enter('land');A.equal(calls,1);A.equal(count(),1);A(r.formalPickupLand);A.equal(r.pickupPose.groundCount,4);A.notEqual(ray(),original);
  const identity=r.formalPickupLand;r.enter('dock');A.equal(r.formalPickupLand,identity);A.equal(count(),1);
  r.enter('sea');A.equal(count(),0);A.equal(r.formalPickupLand,null);A.equal(r.floor.handle,handle);A.equal(ray(),original);A.equal(r.pickupPose,null);
  r.reset();A.equal(r.formalPickupLandSource,null);A(r.setFormalRapierPickup(true,src));r.enter('land');A.equal(count(),1);
  r.enter('lost');A.equal(count(),1); // actual frozen terminal until retry/dispose
  r.reset();A.equal(count(),0);A.equal(r.formalPickupLand,null);A.equal(ray(),original);A.equal(r.pickupPose,null);
  A(r.setFormalRapierPickup(false,src));r.enter('land');A.equal(calls,2);A.equal(count(),0);A.equal(ray(),original);
  r.reset();A(r.setLandVehicle('trail_atv'));A.equal(r.setFormalRapierPickup(true,src),false);r.enter('land');A.equal(calls,2);A.equal(count(),0);
 }finally{r.free();}
});
