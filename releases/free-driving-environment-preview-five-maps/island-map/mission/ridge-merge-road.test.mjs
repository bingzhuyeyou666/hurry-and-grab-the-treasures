import {test} from 'node:test';
import A from 'node:assert/strict';
import {deck} from './ridge/routes.mjs';
import {meshHeight} from './ridge/terrain-data.mjs';
import {ridgeMergeSurfaceY} from './ridge/ridge-merge-road.mesh.mjs';
import {ridgePavedSurface} from './ridge/runway-wheel-support.mjs';
const data=deck();
const tris=[];
for(let i=0;i<data.index.length;i+=3){
 const p=[...data.index.slice(i,i+3)].map(k=>[...data.position.slice(k*3,k*3+3)]),[a,b,c]=p;
 const area=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
 A(area>0,'the actual road should face upward');
 if(Math.max(...p.map(v=>v[0]))< -5.45||Math.min(...p.map(v=>v[0]))>10.13||
    Math.max(...p.map(v=>v[2]))< -122.236||Math.min(...p.map(v=>v[2]))> -108.474)continue;
 tris.push({p,area});
}
function hits(x,z){
 const h=[];
 for(const {p:[a,b,c],area} of tris){
  const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],den=-area;
  const u=((x-a[0])*ez-(z-a[2])*ex)/den,v=(dx*(z-a[2])-dz*(x-a[0]))/den;
  if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)h.push(a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
 }
 return h.sort((a,b)=>b-a);
}
test('Cloud Ridge retains the original airport apron vertex contract and exact three-wheel paved classifier',()=>{
 A.deepEqual([...data.position.slice(-12)],[...new Float32Array([-10,26.6,72,10,26.6,72,-3.18,26.6,0,3.18,26.6,0])]);
 A.equal(ridgePavedSurface(0,14),Math.fround(26.6));A.equal(ridgePavedSurface(0,74),26.51);A.equal(ridgePavedSurface(45,14),-Infinity);
});
test('the actual Cloud Ridge merge has one real surface per XZ, not folded overlapping strips or buried terrain',()=>{
 let n=0,lowest=Infinity;
 for(let x=-5.43;x<10.129;x+=.13)for(let s=108.49;s<122.236;s+=.13){
  const h=hits(x,-s);if(!h.length)continue;n++;
  A(h[0]-h.at(-1)<.000035,'different road elevations at '+[x,s]);
  lowest=Math.min(lowest,h[0]-meshHeight(x,s));
 }
 A(n>6000);A(lowest>.22,'roads must remain above their original terrain');
});
test('the conforming road and its existing pavement markings share the real height at previously folded wheel contacts',()=>{
 for(const [x,z] of [[3.16,-119.96],[3.0565201026262048,-119.9445309338994],[2.4592394705519727,-119.41304465776481],[0,-120],[2.58,-120.32],[-1.06,-114.19]]){
  const h=hits(x,z),y=ridgeMergeSurfaceY(x,z);
  A(h.length&&Number.isFinite(y));A(Math.abs(h[0]-y)<.00002);
  A(h[0]-h.at(-1)<.000035);
 }
 A.equal(ridgeMergeSurfaceY(45,14),null);
});
