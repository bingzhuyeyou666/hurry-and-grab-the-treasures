import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeMotoRepairContact,repairCasePose} from './moto-repair-contact.mjs';
import {MOTO_SCALE} from './world-bike.mjs';
import {streetKits} from './pickup-world-route.mjs';
// Poses from independently recorded, legitimate three-circle flight and
// actual AS motorcycle driving. Here they are isolated geometric fixtures.
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent extends Event{};
globalThis.createImageBitmap??=async()=>({width:16,height:16,close(){}});
const loader=new GLTFLoader();
async function glb(path){
 const bytes=readFileSync(new URL(path,import.meta.url));return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
}
const [bike,repair]=await Promise.all([glb('./fleet/road-moto.glb'),glb('./item-assets/repair-kit.glb')]);
bike.scale.setScalar(MOTO_SCALE);const item=streetKits.find(o=>o.id==='valley-repair');
const poses={"entry":{"p":{"x":407.38203303251794,"y":3,"z":251.8941248261602,"h":1.3420181302593208,"roll":0,"pitch":-0.0001570977905057167,"wheel":0,"visualY":2.9965616123659307,"signedTravel":435.884548974204},"tick":46548},"stopped":{"p":{"x":407.40334032502494,"y":3,"z":251.89908633455866,"h":1.3420181302593208,"roll":0,"pitch":-0.0001570977905057167,"wheel":0,"visualY":2.9965616123659307,"signedTravel":435.90642629761356},"tick":46605},"bypass":{"p":{"x":408.4224986511868,"y":3,"z":251.3189239413347,"h":1.4171556867698514,"roll":0,"pitch":-0.0001570977905057167,"wheel":0,"visualY":2.9965616123659307,"signedTravel":436.706877701857},"tick":46632}};
test('actual motorcycle and repair GLB meshes contact on the captured front/rim poses but not the closer side pass',()=>{
 const contact=makeMotoRepairContact(bike,repair);
 const first=contact.at(poses.entry.p,item,poses.entry.tick),stop=contact.at(poses.stopped.p,item,poses.stopped.tick);
 A(first&&stop);A(first.vehicle.includes('brow'));A.equal(first.item,'Repair_Kit');
 A.equal(contact.at(poses.bypass.p,item,poses.bypass.tick),null);
 A(Math.hypot(poses.bypass.p.x-item.x,poses.bypass.p.z-item.z)<Math.hypot(poses.entry.p.x-item.x,poses.entry.p.z-item.z));
 const stats=contact.stats();A.equal(stats.bikeTriangles,9688);A.equal(stats.caseTriangles,790);A(stats.maxBikeCandidates<stats.bikeTriangles);
 const hit=contact.sweep(poses.stopped.p,poses.stopped.p,item,poses.stopped.tick);A(hit&&Number.isFinite(hit.tick));
 A.equal(contact.sweep(poses.bypass.p,poses.bypass.p,item,poses.bypass.tick),null);
 const q={...poses.entry.p,x:poses.entry.p.x+8};A.equal(contact.sweep(q,q,item,poses.entry.tick),null);A(!contact.near(q,item));
});
test('repair case keeps the authored rotation and bob amplitude at the shared simulation step',()=>{
 const q=repairCasePose(item,46548);A.equal(q.yaw,46548/60*.96);A(q.y>=.133&&q.y<=.217);
});
