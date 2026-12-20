import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {ESTUARY_R65 as E,approach,estuaryBridgeGeometry} from './tidal/estuary-bridge-r65.mjs';
import {course,point,width} from './tidal/routes.mjs';
test('two physically continuous estuary bridge joints flow from existing span to original terminal elevation',()=>{
 for(const side of [-1,1]){
  const a=approach(side,0),b=approach(side,1),l=approach(side,.001),r=approach(side,.999);
  assert.ok(Math.abs(Math.abs(a.x)-E.edge)<.031);
  assert.equal(a.s,E.station);assert.equal(a.y,E.deckTop);
  assert.ok(Math.abs(a.dx)===1&&a.ds===0);
  assert.ok(b.s>E.quayFront&&b.s<E.portalS&&Math.abs(b.x)<155-E.maxSpan/2);
  assert.ok(b.y>E.quayTop&&b.y-E.quayTop<.04);
  assert.ok(Math.abs(l.y-a.y)<.001&&Math.abs(r.y-b.y)<.001);
  assert.ok(b.dx===0&&b.ds===1);
  let prev=a;
  for(let i=1;i<=380;i++){
   const q=approach(side,i/380),dist=Math.hypot(q.x-prev.x,q.s-prev.s);
   assert.ok(q.y<=prev.y&&q.s>=prev.s&&Math.abs(q.x)>=Math.abs(prev.x));
   assert.ok((prev.y-q.y)/dist<.205);
   prev=q;
  }
 }
});
test('all bridge triangles are outside the playable Tide footprint and tower collars cross the real waterline',()=>{
 const {position:p,color,uv,parts}=estuaryBridgeGeometry();
 assert.equal(p.length,color.length);assert.equal(p.length*2/3,uv.length);
 assert.equal(p.length/9,Object.values(parts).reduce((s,x)=>s+x,0));
 assert.ok(parts.curvedBoxGirder>1400&&parts.mainBoxGirder>=1400);
 assert.ok(parts.towerPedestalCap===16&&parts.sculptedTowerWaterline>=170);
 assert.equal(parts.buriedAbutment,24);assert.equal(parts.pierHammerhead,96);
 for(let i=0;i<p.length;i+=9){
  const [x,y,z,ax,ay,az,bx,by,bz]=p.slice(i,i+9);
  assert.ok([x,y,z,ax,ay,az,bx,by,bz].every(Number.isFinite));
  assert.ok(Math.hypot((ay-y)*(bz-z)-(az-z)*(by-y),(az-z)*(bx-x)-(ax-x)*(bz-z),(ax-x)*(by-y)-(ay-y)*(bx-x))>1e-6,JSON.stringify({i,x,y,z}));
 }
 let station=Infinity,near=Infinity,waterBelow=0,waterAbove=0;
 const samples=[];
 for(const id of ['lock','ocean'])for(let s=course[id][0];s<=course[id][1];s+=.5){
  const a=point(id,s);
  samples.push([a.x,s,width(id,s)]);
 }
 for(let i=0;i<p.length;i+=3){
  const [x,y,z]=p.slice(i,i+3);
  station=Math.min(station,-z); 
  for(const [a,s,w] of samples)near=Math.min(near,Math.hypot(a-x,s+z)-w);
  if(Math.abs(Math.abs(x)-33)<2.8&&Math.abs(z+532)<6){
   waterBelow+=+(y<-.75);waterAbove+=+(y>.2&&y<2.4);
  }
 }
 assert.ok(station>526.4&&station-Math.max(course.lock[1],course.ocean[1])>6.4);
 assert.ok(near>2.70);assert.ok(waterBelow>=20&&waterAbove>=40);
 const art=readFileSync(new URL('./tidal/art.mjs',import.meta.url),'utf8');
 assert.match(art,/new T\.Mesh\(g65,material57\)/);
 assert.doesNotMatch(art,/Rapier.*65|RenderTarget.*65/);
 console.log(JSON.stringify({parts,triangles:p.length/9,nearestCourseBand:near,minStation:station,waterBelow,waterAbove}));
});
