import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';
import {chooseAirBoostKey} from './arcade-air-boost.mjs';
import {cameraShortcut,vehicleCameraKeys} from './truck-view.mjs';

const source=fs.readFileSync(new URL('./main.js',import.meta.url),'utf8');
const slot=source.slice(source.indexOf('const seatCameraKeys='),source.indexOf('const canCheckTruckRear='));
const run=(bindings,vehicleBindings)=>{
 let scope;
 const boostPhysical=()=>chooseAirBoostKey(k=>!!(vehicleBindings.actionFor('flight',k)||bindings.actionFor(k)));
 const get=Function('vehicleCameraKeys','vehicleBindings','currentVehicleScope','boostPhysical',slot+'\nreturn {seatCameraKeys,truckKey,rearCheckKey};')(
  vehicleCameraKeys,vehicleBindings,()=>scope,boostPhysical);
 return {use:s=>{scope=s},...get,boostPhysical};
};
const keys=()=>{const disk=new Map();const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
 const a=createBindings({storage});return {a,b:createVehicleBindings(a,{storage}),storage,disk};};
const k=(code)=>({code,key:code.slice(3).toLowerCase()});
function fixture(){
 const t=keys();
 A.ok(t.a.bind('weather',k('KeyV')).ok);A.ok(t.a.bind('help',k('KeyC')).ok);
 A.ok(t.b.bind('boat','right',k('KeyB')).ok);
 return t;
}
test('exact game host: legal stored B steering is no longer the camera key; untouched pickup retains B',()=>{
 const {a,b}=fixture(),ui=run(a,b);
 A.equal(cameraShortcut(code=>a.actionFor(code)),'KeyB');
 ui.use('boat');
 A.equal(b.resolve('boat',k('KeyB')),'right');
 A.equal(ui.truckKey(),'KeyM');A.equal(ui.truckKey(),ui.seatCameraKeys('boat').view);
 A.equal(b.resolve('boat',k('KeyM')),null);
 ui.use('pickup');
 A.equal(ui.truckKey(),'KeyB');A.equal(b.resolve('pickup',k('KeyB')),null);
 A.equal(b.actionFor('pickup','KeyD'),'right');
 ui.use('boat');
 A.equal(ui.truckKey(),'KeyM');
 A.equal(b.resolve('boat',k('KeyD')),null);
});
test('camera, rear check, inspection and aircraft boost never advertise the same effective key',()=>{
 const {a,b}=fixture(),ui=run(a,b);
 A.equal(ui.boostPhysical(),'KeyB');
 ui.use('flight');A.equal(ui.truckKey(),'KeyM');A.equal(ui.boostPhysical(),'KeyB');
 for(const s of ['pickup','bike','atv','boat','flight']){
  ui.use(s);const all=Object.values(ui.seatCameraKeys());
  A.equal(new Set(all).size,3);A.ok(all.every(code=>code&&!b.actionFor(s,code)));
  if(s==='flight')A.ok(!all.includes(ui.boostPhysical()));
 }
 A.deepEqual(vehicleCameraKeys(()=>true),{view:null,rear:null,inspect:null});
});
test('unchanged defaults and stored profiles round-trip byte identically; effective inheritance changes dynamically',()=>{
 const {a,b}=keys(),orig=run(a,b);
 for(const s of ['pickup','bike','atv','boat','flight']){orig.use(s);A.equal(orig.truckKey(),'KeyV');}
 const t=fixture(),stored=[...t.disk];
 const ra=createBindings({storage:t.storage}),rb=createVehicleBindings(ra,{storage:t.storage}),reloaded=run(ra,rb);
 reloaded.use('boat');A.equal(reloaded.truckKey(),'KeyM');A.deepEqual([...t.disk],stored);
 reloaded.use('pickup');A.equal(reloaded.truckKey(),'KeyB');A.deepEqual([...t.disk],stored);
});

