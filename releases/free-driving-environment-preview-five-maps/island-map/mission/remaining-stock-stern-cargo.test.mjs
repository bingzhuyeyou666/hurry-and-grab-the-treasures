import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
async function actualMap(map,target,choice){
 const code=await readFile(new URL('./test-fixtures/'+map+'-real-stern-cargo-probe.mjs',import.meta.url),'utf8');
 // Bundle the real production assets in memory; run only the CPU scene adapter.
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:map+'-actual-cargo-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const replay=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,CARGO_CASES:JSON.stringify([{name:map+'-actual-stern',target,choice,physical:true}])},stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';child.stdout.setEncoding('utf8').on('data',d=>stdout+=d);child.stderr.setEncoding('utf8').on('data',d=>stderr+=d);
  child.on('error',reject);child.stdin.on('error',reject);child.on('close',code=>code===0?resolve(JSON.parse(stdout.trim())):reject(new Error(stderr+'\n'+stdout)));
  child.stdin.end(out.outputFiles[0].contents);
 });
 assert.equal(replay.result.outcome,'won');assert.equal(replay.reward,100);assert.equal(replay.repeat,0);
 assert(replay.path.some(p=>p[0]==='apron')&&replay.path.some(p=>p[0]==='land')&&replay.path.some(p=>p[0]==='dock'));
 assert(replay.samples.some(p=>p.tag==='contact')&&replay.samples.some(p=>p.tag==='settled'));
 for(const s of replay.samples){
  assert(s.carrierVisible&&s.cargo.disjointFromRider&&s.tray.disjointFromRider,s.tag);
  assert(Math.abs(s.cargo.gapMin)<1e-7,s.tag);assert.deepEqual(s.cargo.scale,[.46,.46,.46]);
 }
}
test('Cloud Ridge actual legal flight, driving, mooring and recovery keep the original star chart on its real stern support',async()=>actualMap('ridge','star_chart','disable'));
test('White Reef actual legal flight, driving, mooring and recovery keep the original bridge plaque on its real stern support',async()=>actualMap('reef','bridge_plaque','two'));
