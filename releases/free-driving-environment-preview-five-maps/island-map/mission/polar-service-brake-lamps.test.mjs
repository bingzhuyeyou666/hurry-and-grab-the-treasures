import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Polar actual stock rear lamp distinguishes real service braking from coast, reverse thrust and unoccupied stages',async()=>{
 const code=await readFile(new URL('./test-fixtures/polar-service-brake-lamps-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-polar-service-brake-lamp-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const r=await new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,stdio:['pipe','pipe','pipe']});
  let a='',b='';p.stdout.setEncoding('utf8').on('data',d=>a+=d);p.stderr.setEncoding('utf8').on('data',d=>b+=d);
  p.on('error',reject);p.stdin.on('error',reject);p.on('close',c=>c===0?resolve(JSON.parse(a)):reject(new Error(b+'\n'+a)));p.stdin.end(out.outputFiles[0].contents);
 });
 const s=Object.fromEntries(r.samples.map(x=>[x.label,x]));
 const original=s['fresh-flight-stock'].tail.intensity,low=original*.35;
 const high=['service-brake','service-brake-narrow-reduce','dual-pedal-service-brake','held-stop','new-brake-before-reverse','service-brake-while-reversing','before-pause-brake'];
 const running=['first-occupied-land','moving-throttle','passive-coast','release-stationary','actual-reverse-thrust','reverse-coast','forward-again','actual-pause-release','continued-no-brake','continued-coasting'];
 for(const name of high){A.equal(s[name].tail.intensity,original,name);A(s[name].brakeIntent.held,name);}
 for(const name of running)A.equal(s[name].tail.intensity,low,name);
 for(const name of ['actual-confirmed-dock','actual-sea-no-feedback','same-target-retry-stock'])A.equal(s[name].tail.intensity,original,name);
 A.equal(original/low,1/.35);
 A(s['moving-throttle'].v>s['passive-coast'].v&&s['passive-coast'].v>s['service-brake'].v);
 A(s['actual-reverse-thrust'].v<-.2&&s['reverse-coast'].v<-.1&&Math.abs(s['service-brake-while-reversing'].v)<Math.abs(s['reverse-coast'].v));
 A.equal(s['held-stop'].v,0);A.equal(s['release-stationary'].v,0);A(s['actual-reverse-thrust'].hold>=.255);
 A.deepEqual(s['actual-pause-release'].xyz,s['continued-no-brake'].xyz);A.equal(s['actual-pause-release'].t,s['continued-no-brake'].t);
 for(const x of r.samples){
  A.deepEqual(x.head,r.samples[0].head);A.deepEqual(x.tail.emissive,r.samples[0].tail.emissive);A.deepEqual(x.tail.base,r.samples[0].tail.base);A.equal(x.tail.triangles,120);A.equal(x.tail.positions,216);
  if(x.stage==='land'){A(x.tail.sides.L.unoccluded>0&&x.tail.sides.R.unoccluded>0,x.label);}
 }
 A(r.actualPark&&r.actualDock&&r.sameTargetRetry);A.equal(r.result.outcome,'lost');A.equal(r.reward,0);A.equal(r.balance,0);A.equal(r.collection,0);
});
