import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('White Reef real default path: one fresh item key survives a short between-frame press without duplicate or inactive-attempt use',async()=>{
 const code=await readFile(new URL('./test-fixtures/reef-real-item-edge-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'reef-real-item-edge-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const q=await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';proc.stdout.setEncoding('utf8').on('data',v=>stdout+=v);proc.stderr.setEncoding('utf8').on('data',v=>stderr+=v);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',n=>n===0?resolve(JSON.parse(stdout.trim())):reject(Error(stderr+'\n'+stdout)));
  proc.stdin.end(out.outputFiles[0].contents);
 });
 A.deepEqual(q.before,{charges:2,events:0});A.deepEqual(q.after,{charges:1,events:1});
 for(const k of ['realSeaReached','pausedUnavailable','substepNotConsumed','cleanFreshAttempt'])A.equal(q[k],true);
 A.equal(q.heldDuplicates,false);
});
