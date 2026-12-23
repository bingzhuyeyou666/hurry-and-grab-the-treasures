import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {bindOriginalTidalPickupWheel} from './tidal/tidal-pickup-cab.mjs';

const loader=new GLTFLoader();
function original(){
 const bytes=fs.readFileSync(new URL('./fleet/pickup-v04.glb',import.meta.url));
 return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'').then(a=>a.scene);
}
function triangles(mesh,out, select){
 if(!mesh.isMesh||!select.has(mesh.material?.name))return;
 const a=mesh.geometry.attributes.position,i=mesh.geometry.index;
 const p=new T.Vector3();
 for(let j=0;j<i.count;j+=3){
  const q=[0,1,2].map(k=>p.fromBufferAttribute(a,i.getX(j+k)).applyMatrix4(mesh.matrixWorld).toArray().map(x=>Math.round(x*1e7)).join('/'));
  out.push(mesh.material.name+':'+q.join('|'));
 }
}
test('stock disconnected steering rim and original spokes rotate without losing a neutral triangle or moving the pickup',async()=>{
 const a=await original();a.position.set(17,1.444,-42);a.rotation.y=.6;a.scale.setScalar(.394);a.updateMatrixWorld(true);
 const select=new Set(['slate','graphite']),old=[];
 a.traverse(o=>triangles(o,old,select));
 const w=bindOriginalTidalPickupWheel(a);a.updateMatrixWorld(true);
 A.equal(w.rotor.children[0].geometry.index.count/3,224);
 A.equal(w.rotor.children[1].geometry.index.count/3,48);
 const read=()=>{const b=[];a.traverse(o=>triangles(o,b,select));return b.sort();};
 A.deepEqual(read(),old.sort());A.equal(w.read(),0);
 const initial=a.position.toArray();
 w.set(-.05725);a.updateMatrixWorld(true);A.equal(w.read(),-.229);A.notDeepEqual(read(),old);
 w.set(.041417926);a.updateMatrixWorld(true);A.equal(w.read(),.165671704);A.notDeepEqual(read(),old);
 A.deepEqual(a.position.toArray(),initial);
 w.set(0);a.updateMatrixWorld(true);A.deepEqual(read(),old);
});
test('actual Tide Port driver-seat eligibility excludes air, dock, boat and result; old ATV behavior remains',()=>{
 const s=fs.readFileSync(new URL('./tidal/map.mjs',import.meta.url),'utf8'),a=s.indexOf(' driverView:');
 const fn=Function('ATV','PICKUP','return '+s.slice(a+' driverView:'.length,s.indexOf(' pace:',a)).trim().replace(/,$/,''))('trail_atv','pickup');
 const t={stage:'land',landVehicle:'pickup',truck:{steer:.02},options:{freeTruck:true}};
 A.ok(fn(t));for(const stage of ['air','apron','dock','sea','lost','won'])A.equal(fn({...t,stage}),false);
 A.equal(fn({...t,truck:null}),false);A.ok(fn({...t,landVehicle:'trail_atv',atv:{}}));A.equal(fn({...t,landVehicle:'trail_atv'}),false);
});


test('real host cabin speed and brake HUD is scoped without the ATV-only variable or false label',()=>{
 const s=fs.readFileSync(new URL('./main.js',import.meta.url),'utf8'),at=s.indexOf(' const viewPossible=a.driverViewAvailable'),end=s.indexOf(" if(st==='run')",at);
 A.ok(at>0&&end>at);
 let row;const hud={paint:p=>row=p};const run=Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',s.slice(at,end));
 for(const [scope,name] of [['pickup','pickup'],['atv','atv']]){
  const a={driverViewAvailable:true,v:1.27,driverEye:'rider'};
  run(a,{id:'tidal-port',inputVehicle:()=>scope},hud,()=> 'KeyV',x=>x,()=>true);
  A.equal(row.kind,name);A.equal(row.braking,true);A.equal(row.speedKmH,a.v*3.6);
  run({...a,driverViewAvailable:false},{id:'tidal-port',inputVehicle:()=>scope},hud,()=> 'KeyV',x=>x,()=>true);
  A.equal(row.possible,false);A.equal(row.braking,false);
 }
});
