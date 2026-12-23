import test from 'node:test';
import assert from 'node:assert/strict';
import {coastalShelves} from './polar/coastal-shelves-r48.mjs';
import {course,point,width} from './polar/routes.mjs';
import {meshHeight} from './polar/terrain-data.mjs';
const routes=[];
for(const id of ['switchback','scenic','quiet','rapid']){
 for(let d=0;d<course[id][1]+.36;d+=.36){
  const q=Math.min(d,course[id][1]),p=point(id,q);
  routes.push({x:p.x,s:-p.z,w:width(id,q)+.185,id});
 }
}
test('six render-only Rock Face 02 ledges touch the old grid and stay outside all playable paths',()=>{
 const patch=coastalShelves(),{xyz,index}=patch,v=xyz.length/3;
 assert.equal(patch.sites.length,6);assert.equal(index.length/3,8640);assert.equal(v,4674);
 let lo=Infinity,sea=Infinity,under=0,visible=0,lap=Infinity,apronDistance=Infinity;
 const sample=(x,y,s)=>{
  const ref=meshHeight(x,s);
  if(y<ref)under++; if(y>ref&&y>0)visible++;
  for(const p of routes){
   if(Math.abs(s-p.s)>78||Math.abs(x-p.x)>78)continue;
   const delta=Math.hypot(x-p.x,s-p.s)-p.w;
   if(p.id==='quiet'||p.id==='rapid')sea=Math.min(sea,delta);
   else lo=Math.min(lo,delta);
  }
  if(s>137&&s<164)apronDistance=Math.min(apronDistance,Math.abs(x)-11);
 };
 for(let i=0;i<xyz.length;i+=3)sample(xyz[i],xyz[i+1],-xyz[i+2]);
 for(let i=0;i<index.length;i+=3){
  const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
  assert.ok(a!==b&&a!==c&&b!==c);
  for(const [u,v,w] of [[.5,.5,0],[.5,0,.5],[0,.5,.5],[1/3,1/3,1/3]]){
   const val=k=>xyz[a+k]*u+xyz[b+k]*v+xyz[c+k]*w;
   sample(val(0),val(1),-val(2));
  }
 }
 for(const s of patch.sites){assert.ok(s.border>.17,s.border);lap=Math.min(lap,s.border)}
 assert.ok(lo>2.10&&sea>30.0&&apronDistance>10,JSON.stringify({lo,sea,apronDistance}));
 assert.ok(visible>8000&&under>6000,JSON.stringify({visible,under}));
 console.log(JSON.stringify({vertices:v,triangles:index.length/3,samples:v+index.length/3*4,roadEdgeClearance:lo,waterEdgeClearance:sea,extraApronClearance:apronDistance,minBuriedSiteBorder:lap,aboveTerrainAndWater:visible,belowTerrain:under,sites:patch.sites}));
});
