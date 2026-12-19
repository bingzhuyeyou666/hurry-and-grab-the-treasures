import A from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync as read} from 'node:fs';
const file=k=>read(new URL('./fleet/'+k,import.meta.url));
function doc(b){
 A.equal(b.toString('ascii',0,4),'glTF');A.equal(b.readUInt32LE(8),b.length);
 const n=b.readUInt32LE(12);return {source:b,head:JSON.parse(b.toString('utf8',20,20+n)),bin:28+n};
}
function accessor(o,n){
 const a=o.head.accessors[n],v=o.head.bufferViews[a.bufferView];
 const {count,componentType,type}=a;
 const div=type==='VEC3'?3:1, bytes=({5126:4,5125:4,5123:2})[componentType];
 const name=({5126:'readFloatLE',5125:'readUInt32LE',5123:'readUInt16LE'})[componentType];
 const start=o.bin+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||div*bytes;
 return Array.from({length:count},(_,i)=>Array.from({length:div},(_,j)=>o.source[name](start+i*stride+j*bytes)));
}
const original=file('water-ski.glb');
const o=doc(original),n=doc(file('water-ski-player-r33.glb'));
const sections=x=>x.head.meshes[0].primitives;
const sha=x=>createHash('sha256').update(x).digest('hex');
const each=(x,p)=>accessor(x,p.attributes.POSITION);
const stats=x=>{
 const idx=sections(x).flatMap(p=>accessor(x,p.indices).flat());
 const P=sections(x).flatMap(p=>each(x,p));
 const extents=[0,1,2].map(i=>[P.reduce((m,v)=>Math.min(m,v[i]),Infinity),P.reduce((m,v)=>Math.max(m,v[i]),-Infinity)]);
 return {tri:idx.length/3,extents};
};
test('R33 is a player-only continuous shell refit with original anchors, pose bounds, no new draw groups',()=>{
 A.equal(sha(original),'bf284e7edfb8511a7fc1495c12d0981d0f0c7507506d6a5a315788a4b1db0cf4');
 A.deepEqual(o.head.nodes,n.head.nodes);
 for (const [i,a] of o.head.materials.entries()) {
  const b=n.head.materials[i];
  if(i!==6) A.deepEqual(a,b);
  else A.deepEqual({...b,pbrMetallicRoughness:{...b.pbrMetallicRoughness,metallicFactor:a.pbrMetallicRoughness.metallicFactor,roughnessFactor:a.pbrMetallicRoughness.roughnessFactor}},a);
 }
 A.deepEqual(stats(o).extents,stats(n).extents);
 A.equal(sections(n).length,18);A.equal(stats(n).tri,4910);A.equal(stats(o).tri,4820);
 const source=read(new URL('./fleet/runtime.js',import.meta.url),'utf8');
 A.match(source,/!enemy&&kind==='5'&&playerSkiBody\?playerSkiBody:src/);
 A.match(source,/const files=\{0:air,1:moto,2:pickup,5:ski,6:trail\}/);
 A.match(n.head.asset.copyright,/vinish\.dev.*CC BY 4\.0/);
});
test('R33 retains exact underwater and rider-contact triangle sets, tail lights and hand pieces',()=>{
 const tset=(x,keep)=>{
  const r=new Set();
  for(const p of sections(x)){
   const all=each(x,p),ix=accessor(x,p.indices).flat();
   for(let y=0;y<ix.length;y+=3){
    const t=ix.slice(y,y+3).map(v=>all[v]);
    if(t.every(keep))r.add(t.map(z=>z.join(',')).sort().join('/'));
   }
  }
  return r;
 };
 const regions=[
  p=>p[1]<=.25,
  p=>p[2]>=-.47&&p[2]<=1.24,
 ];
 for(const keep of regions)A.deepEqual(tset(n,keep),tset(o,keep));
 for(const mat of [9,10,15,16,17]){
  const a=sections(o).find(p=>p.material===mat),b=sections(n).find(p=>p.material===mat);
  A.deepEqual(each(o,a),each(n,b));
  A.deepEqual(accessor(o,a.indices),accessor(n,b.indices));
 }
});
test('turned shell highlight uses live sky refs and actual view normal on player painted parts alone',async()=>{
 const {attachSkiCoat}=await import('./ski-coat-r33.mjs');
 const {Group, Mesh, MeshStandardMaterial, BufferGeometry, ShaderLib}=await import('three');
 const root=new Group(),parts=['chalk','slate','vinyl','cyan guide lamps'].map(name=>{
  const m=new MeshStandardMaterial();m.name=name;const g=new Mesh(new BufferGeometry(),m);root.add(g);return m;
 });
 const src=Object.fromEntries(['zen','horizon','light','mist','sunc'].map(k=>[k,{value:1}]));
 const other=parts[2].onBeforeCompile,lamps=parts[3].onBeforeCompile;
 A.equal(attachSkiCoat(root,src),2);
 const s={uniforms:{},fragmentShader:ShaderLib.standard.fragmentShader};
 parts[0].onBeforeCompile(s);
 A.equal(s.uniforms.ski_mist,src.mist);
 A.match(s.fragmentShader,/reflect\(-skiV,normal\)/);
 A.match(s.fragmentShader,/sRGBTransferEOTF/);
 A.doesNotMatch(s.fragmentShader,/texture2D\(/);
 A.equal(parts[2].onBeforeCompile,other);A.equal(parts[3].onBeforeCompile,lamps);
});
