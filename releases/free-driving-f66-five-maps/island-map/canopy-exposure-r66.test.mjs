import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {canopyEnvelope66,CANOPY_66} from './canopy-exposure-r66.mjs';
import {CONTACT66,buildCanopyContact66} from './canopy-contact-r66.mjs';
const sha=a=>createHash('sha256').update(a).digest('hex');
test('R66 packs deterministic guides from the two actual original scanned crowns',()=>{
 const pack=JSON.parse(readFileSync(new URL('./assets/valley.json',import.meta.url),'utf8'));
 const rows=[];
 for(const [kind,leaf] of [['fir_sapling','fir_sapling_twigs'],['island_tree_02','island_tree_02_leaves']]){
  const raw=pack.meshes[kind].flat().find(([name])=>name===leaf);
  assert.ok(raw);
  const interleaved=new Float32Array(Uint8Array.from(Buffer.from(raw[1],'base64')).buffer);
  const count=interleaved.length/8,u={count,getX:i=>interleaved[i*8],getY:i=>interleaved[i*8+1],getZ:i=>interleaved[i*8+2]};
  const original=sha(Buffer.from(interleaved.buffer)),a=canopyEnvelope66(u,()=>true),b=canopyEnvelope66(u,()=>true);
  assert.equal(a.length,count*4);assert.deepEqual(a,b);assert.equal(sha(Buffer.from(interleaved.buffer)),original);
  let min=255,max=0,good=0,thin=0,thick=0;
  for(let i=0;i<a.length;i+=4){
   const d=a[i+3];min=Math.min(min,d);max=Math.max(max,d);thin+=+(d<85);thick+=+(d>156);
   const n=Math.hypot(a[i]*2/255-1,a[i+1]*2/255-1,a[i+2]*2/255-1);
   good+=+(Math.abs(n-1)<.010);
  }
  assert.ok(min>=24&&max<=213&&max-min>75);
  assert.ok(thin>200&&thick>200&&good/count>.998);
  rows.push({kind,count,bytes:a.length,sha:sha(a),min,max,thin,thick,unitNormals:good});
 }
 console.log(JSON.stringify({rows,scope:CANOPY_66}));
});
test('opaque branch/road vertices are masked, and the material reads original shadow visibility',()=>{
 const attr={count:4,getX:i=>[-1,1,1,9][i],getY:i=>[0,1,2,9][i],getZ:i=>[0,1,0,9][i]};
 const a=canopyEnvelope66(attr,i=>i<3);
 assert.deepEqual([...a.slice(-4)],[0,0,0,0]);
 assert.deepEqual([...canopyEnvelope66(attr,()=>false)],Array(16).fill(0));
 const glsl=readFileSync(new URL('./canopy-light-r66.glsl',import.meta.url),'utf8');
 const render=readFileSync(new URL('./canopy-material-r66.mjs',import.meta.url),'utf8');
 const valley=readFileSync(new URL('./valley.js',import.meta.url),'utf8');
 assert.match(glsl,/visible=1\.-shadow\*\.89/);
 assert.match(render,/shadeCanopy66\(base51,normal,directionCanopy66,v,light,shade\)/);
 assert.match(valley,/shadeCanopy66\(pigment66,norm,directionCanopy66,v,light,shade\)/);
 assert.match(valley,/\.36\)discard/);
 assert.match(render,/canopyExposure66:\[0,0,0,0\]/);
});

test('R66 ties near ground occlusion to actual planted crown bounds and the two authored sun heights, outside the road',()=>{
 const crowns=[{x:401,z:253,xlo:399.8,xhi:402.4,hlo:5.01,hhi:7.81,zlo:252.1,zhi:254.55,needle:false},
 {x:416,z:246,xlo:415.12,xhi:416.88,hlo:4.99,hhi:7.35,zlo:245.1,zhi:246.87,needle:true}];
 const ground=(x,z)=>5+(x-401)*.015+(z-249)*.019;
 const way=(x,z)=>z>=247.8&&z<=250.1;
 const a=buildCanopyContact66(crowns,ground,way);assert.deepEqual(a,buildCanopyContact66(crowns,ground,way));
 const {x0,x1,z0,z1,nx,nz}=CONTACT66;assert.equal(a.bytes.length,nx*nz*4);
 const evidence={means:[[],[],[]],roots:a.stats.roots,covered:a.stats.addressed,fieldSize:a.bytes.length,demoSha:sha(a.bytes)};
 assert.equal(a.stats.roots,2);assert.ok(a.stats.addressed>60);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=x0+(x1-x0)*(i+.5)/nx,z=z0+(z1-z0)*(j+.5)/nz;
  const t=a.bytes.subarray(4*(j*nx+i),4*(j*nx+i+1));
  if(way(x,z))assert.deepEqual([...t],[0,0,0,0]);
  for(let k=0;k<3;k++)if(t[k])evidence.means[k].push([x*t[k],z*t[k],t[k]]);
 }
 const c=evidence.means.map(r=>{const w=r.reduce((s,t)=>s+t[2],0);assert.ok(w>0);return r.reduce((s,t)=>s+t[0],0)/w;});
 assert.ok(c[2]<c[1]-3,c);assert.ok(c[1]<c[0]-1,c);
 const g=readFileSync(new URL('./canopy-contact-r66.glsl',import.meta.url),'utf8');
 assert.match(g,/k<\.75\|\|k>1\.25/);assert.match(g,/1\.-\.85\*shade/);
 console.log(JSON.stringify({contactAudit:{roots:evidence.roots,covered:evidence.covered,fieldSize:evidence.fieldSize,demoSha:evidence.demoSha,sunCenters:c}}));
});
