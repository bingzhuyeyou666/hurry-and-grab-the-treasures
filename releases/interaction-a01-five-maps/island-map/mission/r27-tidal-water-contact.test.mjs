import test from 'node:test';import assert from 'node:assert/strict';
import {contactNames,contactBoxes,contactBounds,contactSample,contactWidth,tidePostTops} from './tidal/water-contacts.mjs';
import {solids,axis,rings,margin} from './tidal/routes.mjs';
test('Tidal shore layer follows exact waterline bounds, bevel distance stays continuous across real corners',()=>{
 const boxes=contactBoxes();assert.equal(boxes.length,5);assert.ok(boxes.every(Object.isFrozen));
 assert.deepEqual(boxes,[[-47,320,-19,424],[3,326,29,414],[70,311,84,429],[-15.430000000000001,333.77,-13.67,336.23],[-6.33,333.77,-4.57,336.23]]);
 for(let i=0;i<boxes.length;i++){
  const [l,n,r,f]=boxes[i],cx=(l+r)/2,sz=(n+f)/2;
  assert.equal(contactSample(cx,sz,boxes).source,null);
  for(const [x,s,want]of [[l-.25,sz,.25],[r+.25,sz,.25],[cx,n-.25,.25],[cx,f+.25,.25],[r+.25,f+.25,Math.hypot(.25,.25)]]){
   const c=contactSample(x,s,boxes);
   assert.equal(c.source,contactNames[i],JSON.stringify({x,s,want,c}));
   assert.ok(Math.abs(c.distance-want)<2e-10);
  }
 }
 assert.equal(contactSample(-10,250,boxes).source,null);
 assert.equal(contactSample(-10,460,boxes).source,null);
 assert.equal(contactSample(-19+contactWidth+.01,350,boxes).distance,Infinity);
 assert.throws(()=>contactBoxes(solids.map(o=>o.id==='tide-L'?{...o,yaw:.01}:o)),/waterline rectangle/);
 assert.ok(boxes.every(([l,n,r,f])=>l-contactBounds[0]>contactWidth&&n-contactBounds[1]>contactWidth&&contactBounds[2]-r>contactWidth&&contactBounds[3]-f>contactWidth));
});
test('Tidal center line, shade radius, signal geometry and the original land staging stay isolated',()=>{
 const a=contactBoxes();
 for(const id of ['lock','ocean'])for(let s=252;s<=494;s+=.7){
  const c=contactSample(axis(id,s),s,a);
  if(s<330||s>339)assert.equal(c.source,null);else if(id==='lock')assert.equal(c.source,null);
 }
 for(let s=326;s<=417;s+=2){
  for(let j of [-1,0,1])assert.equal(contactSample(axis('lock',s)+j*margin('lock',s)*.52,s,a).source,null);
 }
 assert.equal(rings.length,3);assert.ok(rings.every(p=>p.s<0));
});

test('only the two real tide gate columns provide visible height for the localized reflection',()=>{
 assert.deepEqual(tidePostTops(),[4.8,4.8]);assert.deepEqual(contactNames.slice(3),['tide-L','tide-R']);
 for(const name of contactNames.slice(3)){
  const o=solids.find(x=>x.id===name);assert.equal(o.type,'post');
  assert.ok(o.center.y-o.half.y<0&&o.center.y+o.half.y>4.6);
 }
});
