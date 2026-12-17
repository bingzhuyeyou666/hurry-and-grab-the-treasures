import test from 'node:test'
import A from 'node:assert/strict'
import {refinedTiles} from './terrain-tiles.mjs'
const legacy=({heights,spanX,spanZ,subdiv,originX,originZ})=>{
 const v=(i,j)=>[Math.fround(originX+i/subdiv),heights[i+j*(spanX+1)],Math.fround(originZ+j/subdiv)];
 const triangles=[],all=[];
 for(let j=0;j<spanZ;j++)for(let i=0;i<spanX;i++){
  const a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);
  if(Math.max(a[1],b[1],c[1],d[1])<0)continue;
  triangles.push([a,b,c].flat().join('/'),[a,c,d].flat().join('/'))
  all.push(a,b,c,d)
 }
 return {triangles:triangles.sort(),all:new Set(all.map(x=>x.join('/')))}
};
function read(x){
 const triangles=[]
 for(const t of x.out){
  const value=i=>Array.from(t.values.subarray(i*3,i*3+3));
  for(let j=0;j<t.id.length;j+=3)triangles.push([value(t.id[j]),value(t.id[j+1]),value(t.id[j+2])].flat().join('/'));
 }
 return triangles.sort()
}
test('identical fine mesh triangles, depth winding and negative cell mask',()=>{
 const spanX=95,spanZ=49,subdiv=6,originX=340,originZ=200;
 const heights=Float32Array.from({length:(spanX+1)*(spanZ+1)},(_,i)=>((i*17)%997)/241-1.4)
 const spec={heights,spanX,spanZ,subdiv,originX,originZ,color:[.21,.24,.18]};
 const pts=new Set();
 const a=legacy(spec),b=refinedTiles({...spec,onPoint:(x,y,z)=>pts.add([Math.fround(x),y,Math.fround(z)].join('/'))})
 A.deepEqual(read(b),a.triangles);A.deepEqual(pts,a.all);A.equal(b.stats.triangles,a.triangles.length);
 A.ok(b.stats.stored<b.stats.before);
});
test('neighbour tiles share exact boundary vertex, material attributes remain intact',()=>{
 const x=refinedTiles({heights:Float32Array.from({length:21},(_,i)=>i),spanX:6,spanZ:2,originX:0,originZ:0,subdiv:6,tileX:3,tileZ:2,color:[.2,.3,.4]})
 A.equal(x.out.length,2);
 for(let j=0;j<3;j++){
  A.deepEqual(x.out[0].values.slice(3*(j*4+3),3*(j*4+4)),x.out[1].values.slice(3*j*4,3*(j*4+1)))
 }
 A.ok(x.out.every(o=>o.k.every(k=>k===1)&&Math.abs(o.rgb[2]-.4)<.000001))
});
test('does not render fully submerged cells or overrun 16-bit index range',()=>{
 const x=refinedTiles({heights:Float32Array.of(-2,-4,-1,-1),spanX:1,spanZ:1,originX:0,originZ:0,subdiv:1,color:[1,1,1]});
 A.equal(x.stats.triangles,0);A.equal(x.out.length,0);
 A.throws(()=>refinedTiles({heights:new Float32Array(300*300),spanX:299,spanZ:299,tileX:299,tileZ:299,color:[1,1,1]}),RangeError)
});
