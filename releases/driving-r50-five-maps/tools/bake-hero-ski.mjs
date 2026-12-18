import * as T from '../node_modules/three/build/three.module.js';
import {GLTFLoader} from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {bindDockBoots} from '../island-map/mission/dock-boot-fit.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import A from 'node:assert/strict';
import C from 'node:crypto';
const [rig,still,dest]=process.argv.slice(2);
const source=readFileSync(still), parse=b=>new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
const [sk,raw]=await Promise.all([parse(readFileSync(rig)),parse(source)]);let skin,fixed;
sk.scene.traverse(o=>{if(o.isSkinnedMesh)skin=o});raw.scene.traverse(o=>{if(o.isMesh)fixed=o});
const clip=sk.animations.find(c=>c.name==='SkiDockMount'),player=new T.AnimationMixer(sk.scene);const action=player.clipAction(clip).setLoop(T.LoopOnce,1).play();action.clampWhenFinished=true;
player.setTime(clip.duration-.000001);sk.scene.updateMatrixWorld(true);skin.skeleton.update();
const g=fixed.geometry;A.equal(g.attributes.position.count,skin.geometry.attributes.position.count);
const before=new T.Vector3(),old=new T.Vector3(),after=new T.Vector3();
const n=g.attributes.position.count;let delta=0;
for(let i=0;i<n;i++)delta=Math.max(delta,before.fromBufferAttribute(g.attributes.position,i).distanceTo(skin.getVertexPosition(i,old)));
A.ok(delta<.0006,'static meter vertex identity drift '+delta);
const fit=bindDockBoots(sk.scene);A.ok(fit(1));
sk.scene.updateMatrixWorld(true);skin.skeleton.update();
const moved=new Set(),surge=new Set();
const afterG=g.clone(),pos=afterG.attributes.position;let diff=0;
for(let i=0;i<n;i++){
 skin.getVertexPosition(i,after);
 before.fromBufferAttribute(g.attributes.position,i);
 const d=before.distanceTo(after);diff=Math.max(diff,d);
 if(d>.0006){A.ok(before.y<.66&&after.y<.66,'non-leg changes '+before.y);pos.setXYZ(i,after.x,after.y,after.z);moved.add(i)}
}
A.ok(moved.size>500 && moved.size<8000);
const index=g.index,count=index?.count??n,ix=i=>index?index.getX(i):i;
for(let i=0;i<count;i+=3){
 const v=[ix(i),ix(i+1),ix(i+2)];if(v.some(x=>moved.has(x)))for(const j of v)surge.add(j);
}
afterG.computeVertexNormals();
const jsonBytes=source.readUInt32LE(12),json=JSON.parse(source.subarray(20,20+jsonBytes)),bin=28+jsonBytes;
const primitive=json.meshes[0].primitives[0],writable=Buffer.from(source);
function put(name,list,vals){
 const a=json.accessors[primitive.attributes[name]],v=json.bufferViews[a.bufferView],begin=bin+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||12;
 A.equal(a.componentType,5126);A.equal(a.type,'VEC3'); A.equal(a.count,n);
 for(const i of list){
  const p=begin+i*stride;writable.writeFloatLE(vals.getX(i),p);writable.writeFloatLE(vals.getY(i),p+4);writable.writeFloatLE(vals.getZ(i),p+8);
 }
}
put('POSITION',moved,pos);put('NORMAL',surge,afterG.attributes.normal);
afterG.computeBoundingBox();
const bounds=json.accessors[primitive.attributes.POSITION];
bounds.min=afterG.boundingBox.min.toArray();bounds.max=afterG.boundingBox.max.toArray();
const headerJSON=Buffer.from(JSON.stringify(json));const length=Math.ceil(headerJSON.length/4)*4;
const head=Buffer.alloc(20);source.copy(head,0,0,20);head.writeUInt32LE(length,12);
const rebuild=Buffer.concat([head,headerJSON,Buffer.alloc(length-headerJSON.length,32),writable.subarray(20+jsonBytes)]);
rebuild.writeUInt32LE(rebuild.length,8);
writeFileSync(dest,rebuild);
const h=bytes=>C.createHash('sha256').update(bytes).digest('hex');
console.log(JSON.stringify({sourceHash:h(source),exportHash:h(rebuild),moved:moved.size,modifiedNormals:surge.size,unchangedRawVertices:n-moved.size,triangles:count/3,exactOldRigToOriginalMaximumMetres:delta,maxMotionMetres:diff,bytes:rebuild.length},null,2));
