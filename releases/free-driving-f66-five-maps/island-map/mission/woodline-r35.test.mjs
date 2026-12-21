import {test} from 'node:test';
import A from 'node:assert/strict';
import {Matrix4} from 'three';
import {roads} from '../routes.js';
import {halfRoadWidth} from './course.mjs';
import {bridgePlantContacts,makeRoadWoodline,foliageChoice} from './relief/woodline-r35.mjs';
test('a retained sloping rock face gives exact plant support; a wing face never floats a root',()=>{
 const q=bridgePlantContacts([
  {a:[0,1,0],b:[4,3,0],c:[0,2,3]},
  {a:[0,40,0],b:[4,44,0],c:[0,25,0]}
 ],()=>.55);
 A.ok(Math.abs(q(1.2,.9)-(1+.6+.3))<1e-12);
 A.equal(q(4,4),.55);
 A.equal(q(-.4,1),.55);
});
test('woodline does not cover route or bleed beyond its transition; leaves real open scree, shifts moist cohorts',()=>{
 const ground=(x,z)=>3.8+.007*(x-347)+.03*(z-254)+.0042*(x-377)**2;
 const contact=(x,z)=>ground(x,z)+(x>329&&x<336&&z>257&&z<266? .37:0);
 const road=roads.AS;
 const q=makeRoadWoodline({road,ground,visual:ground,contact,noise:(x,z)=>.51+.17*Math.sin(x-z),dist:(x,z)=>Math.abs(z-252)});
 A.equal(q.recipe(482,323),null);
 const out={adults:0,young:0,removed:0,anchored:0,plate:0};
 for(let s=354;s<461;s+=.63)for(let r of [-31,-19,-9,9,16,27,36]){
  const t=s/road.len,C=road.curve.getPointAt(t),V=road.curve.getTangentAt(t);
  const x=C.x-V.z*r,z=C.z+V.x*r;
  A.ok(Math.abs(q.margin(x,z,(s,d)=>halfRoadWidth('AS',s,d))-(Math.abs(r)-halfRoadWidth('AS',s,Math.sign(r))))<.25);
  const f=q.recipe(x,z);if(!f)continue;
  A.ok(f.rock>=0&&f.rock<=1&&f.wet>=0&&f.wet<=1);
  const m=foliageChoice({x,z,type:0,matrix:new Matrix4()},f,()=>.16);
  if(m.skip){out.removed++;if(f.top>f.base+.24)out.plate++;continue}
  A.equal(m.y,f.top-.16);out.anchored++;
  if(m.species===2)out.adults++;else out.young++;
 }
 A.ok(out.adults>32&&out.young>200&&out.removed>35&&out.plate>0);
 console.log('woodline real-road recipe support',JSON.stringify(out));
});
