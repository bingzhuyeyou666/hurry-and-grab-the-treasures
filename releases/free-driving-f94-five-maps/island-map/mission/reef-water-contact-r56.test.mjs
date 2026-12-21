import test from 'node:test';
import A from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BufferGeometry,BufferAttribute} from 'three';
import {contacts,contactFit} from './reef/outer-reef-contact-layout.mjs';
import {blockFit55,boulderBanks55} from './reef/cape-blocks-r55.mjs';
import {CONTACT56,REEF_SUN56,buildCastWater56} from './reef/reef-cast-water-r56.mjs';
import {axis,width,bedAt} from './reef/routes.mjs';

const f=readFileSync(new URL('./relief/assets/valley-rock-mid.glb',import.meta.url));
const size=f.readUInt32LE(12),g=JSON.parse(f.subarray(20,20+size)),d=f.subarray(28+size);
const pr=g.meshes[0].primitives[0];
const read=(id)=>{
 const a=g.accessors[id],b=g.bufferViews[a.bufferView],base=(b.byteOffset||0)+(a.byteOffset||0);
 const k=({SCALAR:1,VEC3:3})[a.type];
 const [f,n]=a.componentType===5123?['readUInt16LE',2]:a.componentType===5125?['readUInt32LE',4]:['readFloatLE',4];
 return {a,get:(i,j=0)=>d[f](base+i*(b.byteStride||k*n)+j*n)};
};
const pos=read(pr.attributes.POSITION),indices=read(pr.indices);
const shape=(o,fit)=>{
 const G=new BufferGeometry(),p=[];
 for(let k=0;k<pos.a.count;k++){
  const a=[0,1,2].map(j=>(pos.get(k,j)-pos.a.min[j])/(pos.a.max[j]-pos.a.min[j]));
  const m=fit(o,...a);p.push(m.x,m.y,-m.s);
 }
 G.setAttribute('position',new BufferAttribute(new Float32Array(p),3));
 const I=Array.from({length:indices.a.count},(_,i)=>indices.get(i));
 if(o.flip)for(let j=0;j<I.length;j+=3)[I[j+1],I[j+2]]=[I[j+2],I[j+1]];
 G.setIndex(I);return G;
};
const original=()=>[...contacts.map(o=>shape(o,contactFit)),...boulderBanks55.filter(o=>o[0]>0).map(o=>shape(o,blockFit55))];

test('R56 only renders locally under the actual scan–water contact and the map sun, outside the navigable paths',()=>{
 const a=buildCastWater56(original()),{data,stats,bounds:b}=a;
 A.equal(data.length,b.width*b.height*4);A.ok(stats.waterCuts>100);A.ok(stats.triCount>10000);A.ok(stats.wetTexels>50&&stats.shadeTexels>100);
 let min=1e6,attrs=[],tighter=0;
 for(let j=0;j<b.height;j++)for(let i=0;i<b.width;i++){
  const k=4*(i+j*b.width),x=b.left+(i+.5)*b.dx,s=b.near+(j+.5)*b.dx,local=data[k]||data[k+1];
  if(local){
   min=Math.min(min,...['outer','reef'].map(id=>Math.abs(x-axis(id,s))-width(id,s)));
   A.ok(bedAt(x,s)<.027);
   if(data[k+1]>220&&data[k]<35)tighter++;
   attrs.push(k);
  }else if(!i||!j||i===b.width-1||j===b.height-1)A.deepEqual([data[k],data[k+1]],[0,0]);
 }
 A.ok(min>1.6&&tighter>40);
 const sha=createHash('sha256').update(data).digest('hex');
 A.equal(createHash('sha256').update(buildCastWater56(original()).data).digest('hex'),sha);
 console.log('R56 original-geometry water field '+JSON.stringify({stats,sha,min,bytes:data.length,tighter}));
});
test('R56 same cliff silhouette changes the solar mask with sun direction but not actual waterline shape',()=>{
 const a=original(),x=buildCastWater56(a),y=buildCastWater56(a,CONTACT56,[-REEF_SUN56[0],REEF_SUN56[1],-REEF_SUN56[2]]);
 let delta=0;for(let i=0;i<x.data.length;i+=4){
  A.equal(x.data[i],y.data[i]);A.equal(x.data[i+2],y.data[i+2]);if(x.data[i+1]!==y.data[i+1])delta++;
 }
 A.ok(delta>150);
});
