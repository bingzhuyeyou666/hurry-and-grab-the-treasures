import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {atvEyes,ATV_LENS} from './tidal/atv-eyes.mjs';
import {atvClusterReading,bindATVCluster,ATV_CLUSTER} from './tidal/atv-physical-cluster.mjs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';
import {vehicleCameraKeys} from './truck-view.mjs';

test('real ATV screen uses ground magnitude and actual reverse motion only; fitted bracket stays below its face',()=>{
 const calls=[],ctx=new Proxy({},{get(o,k){return o[k]??((...v)=>{calls.push([k,...v])})}});
 const doc={createElement:()=>({getContext:()=>ctx})},machine=new T.Group,cluster=bindATVCluster(machine,doc);
 assert(cluster.screen.isMesh);
 // Lateral travel is part of ground speed; signed traction alone is not.
 cluster.update(true,{planarSpeed:5},-.6);
 assert.deepEqual(cluster.read(),{speed:18,number:'18',backing:true,powered:true});
 assert.deepEqual(calls.filter(q=>q[0]==='fillText').slice(-2).map(q=>q[1]),['18','KM/H · REV']);
 const count=calls.length;
 cluster.update(true,{planarSpeed:5.01},-.6);
 assert.equal(calls.length,count);
 cluster.update(true,{planarSpeed:0},0);
 assert.deepEqual(calls.filter(q=>q[0]==='fillText').slice(-2).map(q=>q[1]),['0','KM/H']);
 assert.equal(atvClusterReading({planarSpeed:0},0).backing,false);
 cluster.update(false,null,0);
 assert.equal(cluster.read().powered,false);
 const support=cluster.root.getObjectByName('ATV console support at stock housing');
 const p=new T.Vector3(...ATV_CLUSTER.center),n=new T.Vector3(0,Math.sin(ATV_CLUSTER.tilt),Math.cos(ATV_CLUSTER.tilt));
 for(let i=0;i<support.geometry.attributes.position.count;i++){
  const q=new T.Vector3().fromBufferAttribute(support.geometry.attributes.position,i);
  assert(n.dot(q.sub(p))<=-ATV_CLUSTER.thickness+.00051);
 }
});
test('ATV instrument glance preserves the actual eye and normal direction and only changes viewing pitch',()=>{
 const machine=new T.Group;machine.position.set(4,2,-9);machine.rotation.y=.61;
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
 atvEyes(a,b,machine);atvEyes(c,d,machine,true);
 assert.deepEqual(a.toArray(),c.toArray());
 assert.equal(b.x,d.x);assert.equal(b.z,d.z);
 assert(Math.abs(a.y-b.y-ATV_LENS.drop*ATV_LENS.look)<1e-9);
 assert(Math.abs(c.y-d.y-Math.tan(35*Math.PI/180)*ATV_LENS.look)<1e-9);
});
test('ATV inspect shortcut is genuinely independent of the active vehicle custom motion binding',()=>{
 const bindings=createBindings({storage:null}),vehicle=createVehicleBindings(bindings,{storage:null});
 const keys=()=>vehicleCameraKeys(k=>vehicle.actionFor('atv',k)||vehicle.cameraConflict?.('atv',k));
 const initial=keys();
 assert(initial.inspect&&!vehicle.actionFor('atv',initial.inspect));
 assert(vehicle.bind('atv','right',{code:initial.inspect}).ok);
 const changed=keys();assert.notEqual(changed.inspect,initial.inspect);
 assert.equal(vehicle.actionFor('atv',initial.inspect),'right');
 assert(!vehicle.actionFor('atv',changed.inspect));assert.notEqual(changed.inspect,changed.view);assert.notEqual(changed.inspect,changed.rear);
});
