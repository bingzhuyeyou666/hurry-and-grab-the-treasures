import test from 'node:test'
import {ok,equal} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {contacts,contactFit,contactSolid} from './reef/outer-reef-contact-layout.mjs'
import {point,width,margin,bedAt,keel,solids,bedTriangles} from './reef/routes.mjs'
test('R42 same outer-route collider ID and old centered water depth; new art has no path effect',()=>{
 equal(contactSolid,solids.find(o=>o.id==='reef-352'));equal(contactSolid.center.x,83);equal(contactSolid.center.z,-352);
 equal(contacts.length,3);
 const old=point('outer',352);
 ok(width('outer',352)>7.8);ok(keel(old.x,352,old.yaw)>2.1);
 const x=bedTriangles(75,90,345,359);ok(x.index.length>1&&x.position.some(y=>y<0));
 let oldNet=Infinity;
 for(const id of ['reef','outer'])for(let s=345;s<360;s+=.045)for(const side of [-1,1]){
  const q=point(id,s,side*margin(id,s)),a=contactSolid, radius=Math.hypot(.463,1.135);
  const u=Math.max(0,Math.abs(q.x-a.center.x)-a.half.x),v=Math.max(0,Math.abs(q.z-a.center.z)-a.half.z);
  oldNet=Math.min(oldNet,Math.hypot(u,v)-radius);
 }
 ok(oldNet>4.14);console.log('Minimum reachable old hull vs old decorative reef-352 collider',oldNet);
});
test('actual original scan vertices and triangle edges: bounds, buried footing, no protrusion into route',()=>{
 const glb=readFileSync(new URL('./relief/assets/valley-rock-mid.glb',import.meta.url));
 const n=glb.readUInt32LE(12),p=JSON.parse(glb.subarray(20,20+n)),start=28+n;
 const prim=p.meshes[0].primitives[0],a=p.accessors[prim.attributes.POSITION],vb=p.bufferViews[a.bufferView],ix=p.accessors[prim.indices],ib=p.bufferViews[ix.bufferView];
 equal(ix.count/3,2807);equal(a.componentType,5126);
 const coords=Array.from({length:a.count},(_,i)=>[0,1,2].map(k=>{
  const v=glb.readFloatLE(start+(vb.byteOffset||0)+(a.byteOffset||0)+i*(vb.byteStride||12)+k*4);
  return (v-a.min[k])/(a.max[k]-a.min[k]);
 }));
 const read=ix.componentType===5123?'readUInt16LE':'readUInt32LE';
 const is=Array.from({length:ix.count},(_,i)=>glb[read](start+(ib.byteOffset||0)+(ix.byteOffset||0)+i*(ix.componentType===5123?2:4)));
 let smallest=Infinity,nearest=Infinity,total=0;
 const check=(x,y,s)=>{
  const dx=contactSolid.half.x-Math.abs(x-contactSolid.center.x);
  const ds=contactSolid.half.z-Math.abs(s+contactSolid.center.z);
  const dy=contactSolid.center.y+contactSolid.half.y-y;
  const e=Math.min(dx,ds,dy);ok(e>.02);smallest=Math.min(smallest,e);total++;
  const q=point('outer',s);
  nearest=Math.min(nearest,Math.abs(x-q.x)-width('outer',s));
 };
 const audit=[];
 for(const site of contacts){
  const pp=coords.map(v=>contactFit(site,...v));
  let foot=0,exposed=0,minimum=Infinity;
  for(const p of pp){
   const delta=p.y-bedAt(p.x,p.s);
   if(delta<-.08)foot++;
   if(p.y>.70)exposed++;
   minimum=Math.min(minimum,delta);
   check(p.x,p.y,p.s)
  }
  for(let i=0;i<is.length;i+=3)for(const [u,v] of [[0,1],[0,2],[1,2]]){
   const a=pp[is[i+u]],b=pp[is[i+v]];check((a.x+b.x)/2,(a.y+b.y)/2,(a.s+b.s)/2)
  }
  ok(foot>10&&exposed>160&&minimum<-.26);audit.push({foot,exposed,minimum});
 }
 ok(nearest>3.8);
 console.log(JSON.stringify({meshTris:2807*contacts.length,oldHorizontalAndTopBoundsMargin:smallest,nearestOldOuterWaterLane:nearest,verifiedRealSamples:total,audit}));
});
