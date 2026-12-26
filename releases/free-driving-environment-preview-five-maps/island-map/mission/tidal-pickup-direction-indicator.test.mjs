import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
import {tidalPickupActuallyBacking} from './tidal/tidal-pickup-cab.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Tide Port physical direction probe requires actual signed backward movement, not speed magnitude or suspended vertical motion',()=>{
 for(const [g,s,expected]of [[0,0,false],[.01,-.2,false],[.05,-.08,false],[.051,-.049,false],[.08,-.07,true],[-.12,-.12,true],[1,1,false],[1,-1,true],[NaN,-1,false],[1,NaN,false]])A.equal(tidalPickupActuallyBacking(g,s),expected);
});
test('Tide Port actual default and optional rigid pickups plus real practice draw genuine backwards cue at same whole speed without changing the real existing instruments',async()=>{
 const code=await readFile(new URL('./test-fixtures/tidal-pickup-direction-indicator-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-tidal-pickup-direction-indicator-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const rows=await new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,stdio:['pipe','pipe','pipe']});
  let a='',b='';p.stdout.setEncoding('utf8').on('data',x=>a+=x);p.stderr.setEncoding('utf8').on('data',x=>b+=x);p.on('error',reject);p.stdin.on('error',reject);p.on('close',c=>c===0?resolve(JSON.parse(a)):reject(new Error(b+'\n'+a)));p.stdin.end(out.outputFiles[0].contents);
 });
 A.equal(rows.length,3);
 for(const r of rows){
  if(r.trace){A.equal(r.entry.passes,3);A(r.entry.actualPark);}else A(r.entry.actualPractice);
  A.equal(r.balance,0);A(r.nonterminal);
  const s=Object.fromEntries(r.samples.map(x=>[x.label,x]));
  A.equal(s['fresh-stopped'].round,0);A.equal(s['service-stopped'].round,0);A.equal(s['real-reverse-rounded-zero'].round,0);A.equal(s['reverse-ended-rounded-zero'].round,0);
  A.equal(s['forward-4'].round,4);A.equal(s['reverse-4'].round,4);A.equal(s['forward-again-4'].round,4);
  A(s['released-reverse-coast'].signed<-.05);
  for(const a of r.samples){
   A.equal(a.numberRegion.visible,9,a.label);A.equal(a.upperRegion.visible,9,a.label);
   const backing=tidalPickupActuallyBacking(a.planar,a.signed);
   const texts=a.drawnText.map(x=>x.text);
   A.deepEqual(texts,backing?[String(a.round),'km/h','倒车']:[String(a.round),'km/h'],r.name+':'+a.label);
   A.equal(a.cab.indicated,a.round);
   if(backing){const cue=a.drawnText.at(-1);A.equal(cue.x,96);A.equal(cue.y,38);A.equal(cue.font,'700 22px sans-serif');}
  }
  A.deepEqual(s['paused-reverse'].loc,s['continued-reverse'].loc);A.equal(s['paused-reverse'].time,s['continued-reverse'].time);
 }
});
