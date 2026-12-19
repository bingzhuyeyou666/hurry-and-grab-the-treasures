import test from 'node:test'
import {ok,equal} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lodge,lodgeBase,lodgeFeet,lodgeBounds,top} from './ridge/landing-service-layout.mjs'
import {meshHeight} from './ridge/terrain-data.mjs'
import {V,point,course,width,rampY} from './ridge/routes.mjs'

test('B2 retaining structure reaches the original bed under both hoisted sides',()=>{
 equal(top,V);equal(lodgeFeet.length,6);
 const gaps=[];
 for(const B of lodgeFeet){
  const {pad,shaft,sleeve,padCap:f}=B;
  ok(pad.low<=B.bed-.24&&pad.high>shaft.low&&shaft.high>f.low&&f.high>lodgeBase[1].low);
  ok(sleeve.low<0&&sleeve.high>0&&sleeve.low<shaft.low);
  for(const dx of [-pad.w/2,pad.w/2])for(const dz of [-pad.d/2,pad.d/2]){
   const y=meshHeight(pad.x+dx,pad.s+dz);
   ok(y>=pad.low&&y<=pad.high);
   gaps.push(y-pad.low)
  }
 }
 console.log('B2 true pier sample embed',Math.min(...gaps),Math.max(...gaps));
});

const bbox=(b)=>[[b.x-b.w/2,b.s-b.d/2],[b.x+b.w/2,b.s+b.d/2]];
const interval=(p,min,max)=>Math.max(0,min-p,p-max);
test('B2 ancillary footprint and actual donor shell stay outside the original drive/walk envelope',()=>{
 const b=readFileSync(new URL('./urban/assets/hf-repair-works.glb',import.meta.url)),n=b.readUInt32LE(12);
 const j=JSON.parse(b.subarray(20,20+n)),prim=j.meshes[0].primitives[0],a=j.accessors[prim.attributes.POSITION],v=j.bufferViews[a.bufferView];
 equal(a.count,13152);equal(j.accessors[prim.indices].count,58800);
 let minX=Infinity,maxX=-Infinity,minS=Infinity,maxS=-Infinity;
 const c=Math.cos(lodge.yaw),s=Math.sin(lodge.yaw);
 for(let i=0;i<a.count;i++){
  const k=28+n+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||12);
  const p=b.readFloatLE(k)*lodge.scaleXZ,z=b.readFloatLE(k+8)*lodge.scaleXZ;
  const x=lodge.x+p*c+z*s,u=lodge.s+p*s-z*c;
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minS=Math.min(minS,u);maxS=Math.max(maxS,u);
 }
 ok(minX>lodgeBounds.minX&&maxX<lodgeBounds.maxX&&minS>lodgeBounds.minS&&maxS<lodgeBounds.maxS);
 const bs=[...lodgeBase,...lodgeFeet.flatMap(n=>[n.pad,n.shaft,n.sleeve,n.padCap])].map(bbox);
 const all=bs.concat([[[minX,minS],[maxX,maxS]]]);
 let min=Infinity;
 for(const id of ['scenic','switchback'])for(let d=0;d<=course[id][1];d+=.14){
  const p=point(id,d);
  for(const [[x1,s1],[x2,s2]] of all){
   const edge=Math.hypot(interval(p.x,x1,x2),interval(-p.z,s1,s2))-width(id,d);
   min=Math.min(min,edge);
  }
 }
 ok(min>1.05);ok(lodgeBounds.maxS<151-8);ok(lodgeBounds.maxX< -4.22);ok(rampY(140)>1.9);
 console.log(JSON.stringify({minVisualClearanceToOldLandRoad:min,actualShellBounds:[minX,maxX,minS,maxS],assetTriangles:19600}));
});
