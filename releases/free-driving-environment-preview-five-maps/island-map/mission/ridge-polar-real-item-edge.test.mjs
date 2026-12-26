import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
async function actual(name){
 const code=await readFile(new URL('./test-fixtures/'+name+'-real-item-edge-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:name+'-real-item-edge-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 return await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,stdio:['pipe','pipe','pipe']});let stdout='',stderr='';
  proc.stdout.setEncoding('utf8').on('data',v=>stdout+=v);proc.stderr.setEncoding('utf8').on('data',v=>stderr+=v);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',n=>n===0?resolve(JSON.parse(stdout.trim())):reject(Error(stderr+'\n'+stdout)));proc.stdin.end(out.outputFiles[0].contents);
 });
}
test('Cloud Ridge actual default path: a complete real item press between fixed steps stays one edge and never crosses inactive attempts',async()=>{
 const q=await actual('ridge');A.deepEqual(q.before,{charges:2,events:0});A.deepEqual(q.after,{charges:1,events:1});
 for(const k of ['realSeaReached','pausedUnavailable','substepNotConsumed','cleanFreshAttempt'])A.equal(q[k],true);A.equal(q.heldDuplicates,false);
});
test('Polar real fake-mark descent, secondary identification and false-boat route: item edges preserve unverified invisibility, genuine scan and the original candidate failure',async()=>{
 const q=await actual('polar');
 for(const k of ['unidentifiedFarNoUseOrReveal','actualSecondaryThenOneEdge','falseCandidateOriginalTwoUsesAndLostWithoutRetargeting'])A.equal(q[k],true);
 A.equal(q.falseCandidateFailureReward,0);
});
