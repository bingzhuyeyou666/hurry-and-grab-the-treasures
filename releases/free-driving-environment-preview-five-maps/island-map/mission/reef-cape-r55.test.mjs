import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bedAt} from './reef/routes.mjs';
import {caySafe,cayProfiles} from './reef/headlands.mjs';
import {boulderBanks55,blockFit55,shellHeight55} from './reef/cape-blocks-r55.mjs';

const raw=readFileSync(new URL('./relief/assets/valley-rock-mid.glb',import.meta.url));
const a=raw.readUInt32LE(12),glb=JSON.parse(raw.subarray(20,20+a)),bin=raw.subarray(a+28);
const glm=glb.meshes[0].primitives[0];
function readId(id){
 const acc=glb.accessors[id],v=glb.bufferViews[acc.bufferView],at=(v.byteOffset||0)+(acc.byteOffset||0);
 const [f,n]=acc.componentType===5123?['readUInt16LE',2]:acc.componentType===5125?['readUInt32LE',4]:['readFloatLE',4];
 const k=({SCALAR:1,VEC2:2,VEC3:3})[acc.type],stride=v.byteStride||k*n;
 return {acc,get:(i,j=0)=>bin[f](at+i*stride+j*n)};
}
const P=readId(glm.attributes.POSITION),I=readId(glm.indices);
const W=[[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[.5,0,.5],[0,.5,.5],[1/3,1/3,1/3]];

test('R55 real reused rock triangles stay anchored in the unchanged bed and outside old protected channels/lights',()=>{
 A.equal(I.acc.count/3,2807);
 const stats=[];
 for(const o of boulderBanks55){
  const shape=Array.from({length:P.acc.count},(_,i)=>blockFit55(o,...[0,1,2].map(j=>(P.get(i,j)-P.acc.min[j])/(P.acc.max[j]-P.acc.min[j]))));
  let clear=1e3,grounded=0,peak=-1e3,dry=0,lo=1e3;
  for(let j=0;j<I.acc.count;j+=3){
   const tri=[0,1,2].map(k=>shape[I.get(j+k)]);
   for(const w of W){
    const [x,s,y]=['x','s','y'].map(k=>tri.reduce((a,v,j)=>a+w[j]*v[k],0));
    A.ok(Number.isFinite(x+s+y));const bed=bedAt(x,s);
    if(y>bed+.047){dry++;clear=Math.min(clear,caySafe(x,s));}
    if(y<bed-.12)grounded++;
    lo=Math.min(lo,y-bed);peak=Math.max(peak,y-bed);
   }
  }
  A.ok(clear>5,'no false hazard near a valid path or beacon: '+clear);
  A.ok(grounded>=7&&dry>2000&&lo<-.42&&peak>2.0&&peak<10.8,JSON.stringify({o,grounded,dry,lo,peak}));
  stats.push({x:o[0],s:o[1],clear,grounded,dry,lo,peak,samples:W.length*I.acc.count/3});
 }
 console.log('R55 audited exact original Rock Face 02 LOD mesh '+JSON.stringify(stats));
});
test('R55 caps only reshapes the two old back banks and retains the original silhouettes away from them',()=>{
 const c=cayProfiles();
 A.deepEqual(c.map(([q,h,l])=>[q.s,h.index.count/3,l.index.count/3]),[[58,1794,507],[361,1794,507],[416,1794,507],[515,1794,507]]);
 A.deepEqual(c.map(([q])=>shellHeight55(q.s)),[null,2.22,1.62,null]);
 for(const [q,g,l] of c){
  for(const geom of [g,l]){
   const pos=geom.attributes.position;
   const last=pos.count-1;
   const y=bedAt(q.x,q.s)+(shellHeight55(q.s)||q.h)*.90;
   A.ok(Math.abs(pos.getY(last)-y)<.000005);
  }
 }
});
