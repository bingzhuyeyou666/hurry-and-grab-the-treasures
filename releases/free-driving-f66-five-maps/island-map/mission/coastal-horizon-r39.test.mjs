import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildHorizon,sampleHorizon,dem} from './relief/coastal-horizon-r39.mjs';
import {roads} from '../routes.js';
const grid=JSON.parse(readFileSync(new URL('./relief/assets/foothills-usgs-grid.json',import.meta.url),'utf8'));
const g=buildHorizon(grid),xMax=Math.max(...Object.values(roads).flatMap(r=>r.points.map(p=>p.x)));
test('headlands use the historical USGS interpolated source, grounded perimeter, and nonvisual course isolation',()=>{
 assert.deepEqual([grid.w,grid.h],[142,67]);assert.equal(dem(grid,0,0),grid.n[0]/255);
 assert.equal(dem(grid,2.5,1.5),(grid.n[144]+grid.n[145]+grid.n[286]+grid.n[287])/(4*255));
 assert.ok(!g.position.some(v=>!Number.isFinite(v))); assert.ok(g.stats.h>105&&g.stats.h<160);
 assert.ok(g.stats.wet>950&&g.stats.dry>800);assert.equal(g.stats.faces,6324);
 assert.ok(g.stats.minX-xMax>195,'far ridge remains outside route envelope');
 for(let i=0;i<g.position.length;i+=3){
  const [x,y,z]=g.position.slice(i,i+3);if(x===g.stats.minX||x===g.stats.maxX||z===-255||z===925)assert.equal(y,-5);
  if(x<=1130) assert.ok(y<0,'must not touch old visible shoreline or coast atlas');
 }
 assert.ok(g.index.every(i=>i<g.position.length/3));
});
test('actual low coastal saddle in the visual profile opens below water; hills use different physical heights',()=>{
 const front=(x,z)=>sampleHorizon(grid,x,z)[0];
 assert.ok(front(1180,95)>38&&front(1180,368)<0&&front(1180,550)>16);
 assert.ok(front(1180,368)<front(1480,309)-100);
 let zero=0,wet=0;for(let z=100;z<610;z+=5){if(front(1180,z)<0)zero++;else wet++;}
 assert.ok(zero>26&&wet>36,'real ebb gap and opposing cliffs');
});
