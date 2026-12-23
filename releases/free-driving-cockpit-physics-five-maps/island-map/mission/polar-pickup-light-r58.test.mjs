import test from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {lampCenters58,makePickupFrame58,posePickupLamps58,lampsEnabled58,makeRoadReceiver58} from './polar/pickup-light-r58.mjs';
import {point} from './polar/routes.mjs';
const O=()=>new T.Group();
test('R58 both emission origins exactly trace the immutable original pickup lamp geometry',()=>{
 const raw=readFileSync(new URL('./fleet/pickup-v04.glb',import.meta.url)),size=raw.readUInt32LE(12),g=JSON.parse(raw.subarray(20,20+size));
 const B=raw.subarray(size+28);
 const p=g.meshes[0].primitives.find(o=>g.materials[o.material].name==='cyan guide lamps');
 const a=g.accessors[p.attributes.POSITION],b=g.bufferViews[a.bufferView],ii=(a.byteOffset||0)+(b.byteOffset||0);
 const samples=[[],[]],group=O();group.scale.setScalar(.394);
 for(let i=0;i<a.count;i++){
  const data=[0,1,2].map(j=>B.readFloatLE(ii+i*(b.byteStride||12)+j*4));
  samples[data[0]<0?0:1].push(data);
 }
 for(let i=0;i<2;i++){
  A.equal(samples[i].length,70);
  const center=samples[i].reduce((p,a)=>p.add(new T.Vector3(...a)),new T.Vector3()).divideScalar(samples[i].length);
  A.ok(center.distanceTo(new T.Vector3(...lampCenters58[i]))<.000001);
 }
 for(const d of [105,124,138,150,167]){
  const p=point('scenic',d),f=makePickupFrame58();
  group.position.set(p.x,p.y,p.z);group.rotation.set(p.pitch,p.yaw,0,'YXZ');posePickupLamps58(f,group,'land','run');
  A.equal(f.active,true);
  const ahead=new T.Vector3(-Math.sin(p.yaw),0,-Math.cos(p.yaw)),center=group.position;
  A.ok(f.emit[0].clone().sub(center).dot(ahead)>1.00);
  A.ok(f.emit[0].distanceTo(f.emit[1])>.593);
  A.ok(f.dirs[0].dot(new T.Vector3(0,0,-1).transformDirection(group.matrixWorld))>.995);
 }
});
test('R58 existing transfer/pause/render stages authorize only on-road light; no directional emission to the boat, air staging or end-state',()=>{
 const frame=makePickupFrame58(),truck=O();
 for(const ph of ['ready','air','apron','dock','sea','lost','won'])A.equal(posePickupLamps58(frame,truck,ph,'run').active,false);
 A.equal(lampsEnabled58('land','paused'),true);
 A.equal(lampsEnabled58('land','run'),true);
 for(const menu of ['ready','lost','won'])A.equal(lampsEnabled58('land',menu),false);
 const overlay=makeRoadReceiver58(),mat=new T.MeshStandardMaterial();
 overlay.patch(mat);
 const fake={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <lights_fragment_end>'};
 mat.onBeforeCompile(fake);A.ok(fake.fragmentShader.includes('reflectedLight.directDiffuse'));
 A.ok(fake.vertexShader.includes('instanceMatrix*receiver58'));
 posePickupLamps58(frame,truck,'land','run');overlay.update(frame);A.equal(fake.uniforms.pickupLampActive58.value,1);
 overlay.update(null);A.equal(fake.uniforms.pickupLampActive58.value,0);
});
