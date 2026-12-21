import test from 'node:test';import A from 'node:assert/strict';
import {toeDisplacement,toeSites} from './relief/ravine-toe.mjs';
import {refinedTiles} from '../terrain-tiles.mjs';
import {vergeLaneGap} from '../ravine-verge.mjs';
import data from './relief/ravine-toe-heightfield.json' with {type:'json'};
test('local escarpment fields use the existing licensed scan, with completely invariant road and guard vicinity',()=>{
 A.equal(data.sourceSha256,'e56b2d26635a2690b73eff0a3a3b5ed52f0c9e847f475233084240c730030168');
 A.equal(data.sourceTriangles,29566);
 A.equal(data.data.length,data.rows*data.cols);A.ok(data.raysWithIntersection>1400);
 let moved=0,lowered=0,min=99;
 for(let x=360;x<433;x+=.24)for(let z=216;z<245;z+=.27){
  const g=vergeLaneGap(x,z);
  const d=toeDisplacement(x,z,8,vergeLaneGap);
  if(g<=2.45)A.equal(d,0);
  if(Math.abs(d)>.001){min=Math.min(min,g);moved++;lowered+=d<0?1:0;A.ok(d>=-1.1&&d<=1.62);}
 }
 A.ok(min>2.45&&moved>1000&&lowered>200);
 for(const [x,z] of [[14,13],[428,248],[373,257],[353,245],[750,430]])A.equal(toeDisplacement(x,z,9,vergeLaneGap),0);
 A.equal(toeSites.length,2);A.equal(toeDisplacement(380,230,2.99,vergeLaneGap),0);
});
test('paint-pass topography uses the original index buffer, masks and terrain callbacks even with visual offsets',()=>{
 const heights=Float32Array.from([-1,-2,-2,4,9,2,8,9,3,4]),args={heights,spanX:4,spanZ:1,subdiv:1,originX:0,originZ:0,color:[1,1,1]};
 const a=[],b=[],real=refinedTiles({...args,onPoint:(...p)=>a.push(p)});
 const view=refinedTiles({...args,visualHeights:Float32Array.from(heights,x=>x+5),onPoint:(...p)=>b.push(p)});
 A.deepEqual(real.stats,view.stats);
 A.deepEqual(real.out.map(o=>o.id),view.out.map(o=>o.id));
 A.deepEqual(a,b);A.notDeepEqual(real.out.map(o=>o.values),view.out.map(o=>o.values));
});
