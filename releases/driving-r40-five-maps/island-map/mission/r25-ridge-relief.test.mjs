import test from 'node:test';import assert from 'node:assert/strict';
import {basinRelief,basinRockWeight} from './ridge/basin-relief.mjs';
import {oldGround,ground,meshHeight,oldMeshHeight,fieldS,fieldX} from './ridge/terrain-data.mjs';
import {course,point,width,V} from './ridge/routes.mjs';
test('new headlands never enter true spline corridors, invisible camera floor, or both transfer domains',()=>{
 let n=0,clear=Infinity;
 for(const id of ['air','scenic','switchback','quiet','rapid']){
  for(let d=0;d<=course[id][1];d+=.7){
   const margin=width(id,d)+3.6;
   for(let i=-4;i<=4;i++){
    const p=point(id,d,margin*i/4),s=-p.z;
    assert.equal(meshHeight(p.x,s),oldMeshHeight(p.x,s),JSON.stringify({d,id,s,x:p.x}));
    assert.equal(ground(p.x,s),oldGround(p.x,s));n++;
    if(id==='quiet'||id==='rapid')clear=Math.min(clear,p.y-meshHeight(p.x,s));
   }
  }
 }
 assert.ok(n>15000);assert.ok(clear>0);
 for(let s=132;s<=187;s+=.79)for(let x=-19;x<19;x+=.51){
  assert.equal(meshHeight(x,s),oldMeshHeight(x,s));
 }
 for(let s=151;s<625;s++)assert.equal(basinRelief(0,s),s>514?basinRelief(0,s):0)
});
test('profile is real continuous terrain, with raised close banks and rear silhouette on original field',()=>{
 let n=0,max=0,min=Infinity,net;
 for(const s of fieldS)for(const x of fieldX){
  const y=basinRelief(x,s);n+=y>.1;max=Math.max(max,y);min=Math.min(min,y);
  if(s<290)assert.equal(y,0);
 }
 assert.ok(n>3500&&max>42&&min===0,JSON.stringify({n,max,min}));
 assert.equal(basinRelief(-44,344),0);assert.ok(basinRelief(-69,344)>8);
 assert.equal(basinRelief(64,386),0);assert.ok(basinRelief(105,386)>9);
 assert.equal(basinRelief(-245,601),0);assert.ok(meshHeight(-5,587)>30);
 assert.ok(basinRockWeight(-66,342,24,1.3)>0);
 for(const [x,s] of [[-43,335],[-63,292.99],[80,308.01],[8,514.01],[8,623.01]]){
  assert.ok(Math.abs(basinRelief(x,s)-basinRelief(x+.025,s+.025))<.012)
 }
});
