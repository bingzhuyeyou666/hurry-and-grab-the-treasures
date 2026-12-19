import test from 'node:test';
import A from 'node:assert/strict';
import {donor,placements,worldCorners,groundAreas,courtY,roadFree} from './tidal/freight-court-layout.mjs';
import {V,solids,axis,width,course} from './tidal/routes.mjs';
import {GATE_S,SLOT_X} from './tidal/atv-course.mjs';
const minGap=(a,b,c)=>Math.max(0,a-c,c-b),EPS=1e-5;
test('Imported freight stays on the original slab and outside original car motion, narrow gate and existing obstacle boxes',()=>{
 A.equal(placements.length,8);A.equal(courtY,1.409);A.ok(courtY<V);
 let nearest=Infinity,closestHull=Infinity,minPair=Infinity;
 const boxes=placements.map(p=>{
  const c=worldCorners(p);return [Math.min(...c.map(a=>a[0])),Math.max(...c.map(a=>a[0])),Math.min(...c.map(a=>a[1])),Math.max(...c.map(a=>a[1]))];
 });
 for(const [l,r,a,b] of boxes){
  A.ok(l>=-41.5&&r<=19.5&&a>=9&&b<=223);
  for(let s=a;s<=b+EPS;s+=.041){
   for(let x=l;x<=r+EPS;x+=.041)nearest=Math.min(nearest,roadFree(x,s));
  }
  for(const o of solids){
   closestHull=Math.min(closestHull,Math.hypot(minGap(l,r,o.center.x),minGap(a,b,-o.center.z))-Math.hypot(o.half.x,o.half.z));
  }
  A.ok(GATE_S-b>36);A.ok(Number.isFinite(SLOT_X));
 }
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
  const a=boxes[i],b=boxes[j],dx=Math.max(0,a[0]-b[1],b[0]-a[1]),ds=Math.max(0,a[2]-b[3],b[2]-a[3]);
  minPair=Math.min(minPair,Math.hypot(dx,ds))
 }
 A.ok(nearest>5.26&&closestHull>3.95&&minPair>.31,JSON.stringify({nearest,closestHull,minPair}));
 A.equal(placements.reduce((s,p)=>s+donor[p.kind].triangles,0),17036);
});
test('Paint and material lie in already-visible non-drivable yard, not on the runway or fork',()=>{
 for(const f of groundAreas){
  for(let s=f.s0;s<f.s1;s+=.0635){
   const [l,r]=f.bound(s);
   A.ok(r>l);A.ok(r<24&&l>=-41.5);
   if(s<9)A.ok(l>=-21.5&&r<=21.5);
   let closest=Infinity;
   for(const id of ['bank','yard']){
    const c=axis(id,s),v=s<0?4.25+7:width(id,s);
    closest=Math.min(closest,Math.max(c-v-r,l-c-v));
   }
   A.ok(s>course.yard[1]||closest>=.79,{name:f.key,station:s,closest});
  }
 }
});
test('The imported GLBs retain authored mesh data but use no full-scene transmission and open from memory',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const f of ['container-stack-40-ft-two-high','reach-stacker','shipping-container-20ft']){
  const b=await readFile(new URL('./tidal/assets/r44/'+f+'-lod2.glb',import.meta.url));
  A.equal(String(b.subarray(0,4)),'glTF');A.equal(b.readUInt32LE(8),b.length);
  const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  A.match(j.asset.copyright,/CC0.*tevy/);A.ok(j.extensionsRequired.includes('EXT_meshopt_compression'));
  A.ok(!j.extensionsUsed.includes('KHR_materials_transmission')&&!j.extensionsRequired.includes('KHR_texture_basisu'));
  for(const m of j.materials)A.ok(!m.extensions?.KHR_materials_transmission);
  for(const i of j.images){A.equal(i.mimeType,'image/png');A.ok(!i.uri);}
  for(const a of j.buffers)A.ok(!a.uri);
 }
});
