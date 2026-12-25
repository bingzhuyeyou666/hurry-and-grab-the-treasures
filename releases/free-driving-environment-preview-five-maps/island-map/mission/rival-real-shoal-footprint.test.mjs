import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createOuterShoalContact,RIVAL_SKI_SHOAL_OUTLINE as fit} from './islands-shoal-ski-contact.mjs';
import {navigableRivalArc} from './rival-water-course.mjs';
test('Actual opponent GLB at fleet scale: its continuous allowed pitch silhouette fits without applying the player model',async()=>{
 globalThis.self??=globalThis;globalThis.ProgressEvent??=class extends Event{};
 const bytes=readFileSync(new URL('./fleet/water-ski.glb',import.meta.url));
 A.equal(createHash('sha256').update(bytes).digest('hex'),'bf284e7edfb8511a7fc1495c12d0981d0f0c7507506d6a5a315788a4b1db0cf4');
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
 scene.scale.setScalar(.64);scene.updateMatrixWorld(true);
 const p=new T.Vector3();let verts=0,lowest=Infinity;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  for(let i=0;i<o.geometry.attributes.position.count;i++){
   o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);verts++;
   const stationary=Math.atan2(p.y,p.z),angles=[-.059,.059,...[stationary-Math.PI,stationary,stationary+Math.PI].filter(a=>a>=-.059&&a<=.059)];
   for(const a of angles){
    const z=p.z*Math.cos(a)+p.y*Math.sin(a);
    for(let j=0;j<fit.length;j++){
     const [x,y]=fit[j],[u,v]=fit[(j+1)%fit.length];
     lowest=Math.min(lowest,((u-x)*(z-y)-(v-y)*(p.x-x))/Math.hypot(u-x,v-y));
    }
   }
  }
 });
 A.equal(verts,9618); A(lowest> -1e-8,lowest);
});
test('Rival dry mesh limits actual motion only at a real silhouette; previews include live turn headings',()=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-6,-1,-2,6,-1,-2,6,1,2,-6,1,2],3));g.setIndex([0,1,2,0,2,3]);
 const mesh=createOuterShoalContact(g),p={x:0,z:-2,h:0},end={...p,z:1};
 const f=mesh.rivalSweep(p,end),z=p.z+(end.z-p.z)*f;
 A(f>0&&f<1);A(z< -1.115&&z> -1.123,z);
 A(mesh.rivalClearance(0,z,0)>=.00299);
 A(mesh.rivalClearance(0,z+.01,0)<0);
 A.equal(mesh.rivalSweep({...p,z},{...p,z:z-.8}),1);
 A.equal(mesh.rivalSweep({x:40,z:40,h:0},{x:41,z:42,h:.8}),1);
 const heads=[]; A.equal(navigableRivalArc((x,z,h)=>{heads.push(h);return true;},30,30,0,Math.PI/3,3,2.3,1/60),15);
 A(heads[0]>0&&heads[0]<.30); A(Math.abs(heads.at(-1)-Math.PI/3)<1e-9);A(heads.every((h,i)=>!i||h>=heads[i-1]));
});
