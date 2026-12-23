import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BERTHS50,pilePlan50,buildBerth50,MAIN_HALF50,FINGER_HALF50,berthWater50} from './harbor/berth-waterline-r50.mjs';
const plank=(z,e)=>.48+.125*Math.max(0,Math.min(1,(z-441.67)/Math.max(.42,e-441.67-.105)));
test('berth triangles fill the former walk footprint with no extension into approach water',()=>{
 for(const finger of [false,true]){
  const datum=(x,z)=>-2.85-.009*(z-438), verts=[], stats=buildBerth50((p,c,k)=>verts.push({p,c,k}),datum,plank,finger);
  assert.equal(verts.length,stats.triangles*3);
  assert.equal(stats.piles,finger?3:12);
  assert.ok(stats.triangles<=(finger?1350:3100));
  for(const {p:[x,y,z],c,k} of verts){
   const b=BERTHS50.find(a=>Math.abs(a.x-x)<1.17);assert.ok(b);
   assert.ok(Math.abs(b.x-x)<=(finger?FINGER_HALF50:MAIN_HALF50)+1e-8);
   assert.ok(z>=(finger?b.baseEnd:b.start)-1e-8 && z<=(finger?b.end:b.baseEnd)+1e-8);
   assert.ok(y<=(finger?plank(z,b.end):.48)+1e-8 && y>-3.1);
   assert.ok(c.every(n=>n>0&&n<1)&&k>=13.1&&k<=13.59);
   assert.ok(z<444 || Math.hypot(x-749,z-444)>.5);
   assert.ok(Math.hypot(x-754,z-446)>.97);
  }
  for(const b of BERTHS50)for(const [x,z,r] of pilePlan50(b)){
   if((z>=b.baseEnd)!==finger)continue;
   assert.ok(verts.some(({p})=>Math.abs(Math.hypot(p[0]-x,p[2]-z)-r)<1e-9&&Math.abs(p[1]-datum(x,z)+.07)<1e-9));
   assert.ok(berthWater50.includes(`vec2(${x.toFixed(5)},${z.toFixed(5)})`));
  }
 }
});
test('old walkway still has both mate ends and fixed flush step planes',()=>{
 for(const cfg of [false,true]){
  const data=[];buildBerth50(p=>data.push(p),()=>-3,plank,cfg);
  for(const b of BERTHS50){
   const verts=data.filter(p=>Math.abs(p[0]-b.x)<1.15);
   const start=cfg?b.baseEnd:b.start,end=cfg?b.end:b.baseEnd;
   const top=z=>cfg?plank(z,end):.48;
   for(const goal of [start+.0025,end-.0025])assert.ok(verts.some(([,y,z])=>Math.abs(z-goal)<1e-8&&Math.abs(y-top(z))<1e-8),goal);
  }
 }
});
