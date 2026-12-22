import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BANK_OPTICS_R64,packFjordBankOptics} from './polar/fjord-bank-optics-r64.mjs';
import {meshHeight} from './polar/terrain-data.mjs';
const sha=a=>createHash('sha256').update(a).digest('hex');
test('R64 water-light guide is actual Polar mesh derived and reproducible; data fits 113×1×4',()=>{
 const {samples,first,last}=BANK_OPTICS_R64;
 let terrainReads=0;
 const a=packFjordBankOptics((x,s)=>{terrainReads++;return meshHeight(x,s)});
 assert.ok(terrainReads>4000);assert.equal(a.length,4*samples);assert.equal(a.length,452);
 assert.equal(sha(a),'1422e5cfaad88a348dd6c8ea78f6a9d7da7a63c0e399ec3087975eef1a0a565d');
 assert.deepEqual(a,packFjordBankOptics());
 for(let i=0;i<samples;i++){
  const s=first+(last-first)*i/(samples-1);
  for(const [k,side] of [[0,-1],[2,1]]){
   const x=a[i*4+k]*192/255,h=a[i*4+k+1]*104/255;
   assert.ok(x>=40&&x<155);
   // Quantization samples at a neighbor on tall terrain: a broad guide, not an exact reflection hit.
   const hL=meshHeight(side*(x-.41),s),hR=meshHeight(side*(x+.41),s);
   if(h>0&&h<103.8)assert.ok(h>=Math.min(hL,hR)-.45&&h<=Math.max(hL,hR)+.45);
  }
 }
});
test('Polar material keeps the one original water mesh, static quiet phase, and releases owned texture',()=>{
 const env=readFileSync(new URL('./polar/environment.mjs',import.meta.url),'utf8');
 const session=readFileSync(new URL('./maps/session.mjs',import.meta.url),'utf8');
 assert.equal(env.match(/const water=new T\.Mesh/g)?.length,1);
 assert.match(env,/water\.position\.set\(0,-\.014,-78\)/);
 assert.match(env,/uniforms\.age\.value=quiet\?0:t/);
 assert.match(env,/fjordBankR64:\{value:bank\}/);
 assert.match(session,/Object\.values\(m\.uniforms\|\|\{\}\)\)texture\(a\.value\)/);
 assert.doesNotMatch(env,/WebGLRenderTarget|renderer\.render|requestAnimationFrame/);
});
