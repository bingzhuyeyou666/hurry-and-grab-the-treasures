import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
import {polarShowsKnownDecoyLoss} from './polar/visual-water-glyphs.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Polar confirmed wrong-lamp failure retains the same visible craft and previously seen badge; no new identity disclosure or award',async()=>{
 const code=await readFile(new URL('./test-fixtures/polar-decoy-terminal-presence-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-polar-decoy-terminal-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const rows=await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,EDGE_MODE:'queue',DECOY_CASES:'["alternate","alternate-other-token","legacy-alternate","not-identified"]'},stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';proc.stdout.setEncoding('utf8').on('data',d=>stdout+=d);proc.stderr.setEncoding('utf8').on('data',d=>stderr+=d);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',c=>c===0?resolve(stdout.trim().split('\n').map(x=>JSON.parse(x))):reject(new Error(stderr+'\n'+stdout)));
  proc.stdin.end(out.outputFiles[0].contents);
 });
 A.equal(rows.length,4);
 for(const r of rows){
  A.equal(r.result.outcome,'lost');A.equal(r.reward,0);A.equal(r.balance,0);A.equal(r.collection.discovered,0);A.equal(r.repeat,0);
  const [normal,narrow]=r.samples.slice(-2);
  if(r.case==='not-identified'){
   A.equal(r.result.reason,'polar-unidentified');A.equal(r.result.timeMs,54867);
   for(const s of [normal,narrow]){A.equal(s.confirmed,false);A.equal(s.decoyVisible,false);A.equal(s.decoyBadge.visible,false);A.equal(s.realBadge.visible,false);A.equal(s.prizes,0);}
   continue;
  }
  const near=r.samples[1];A.equal(r.result.reason,'polar-decoy');A.equal(r.result.timeMs,r.case==='alternate-other-token'?50792:50900);A(near.decoyVisible&&near.confirmed&&near.decoyBadge.visible);
  for(const s of [normal,narrow]){
   A(s.confirmed&&s.decoySeen&&s.decoyVisible);A.equal(s.fakeRoot,near.fakeRoot);A.equal(s.decoyError,0);
   A(Math.hypot(s.actualDecoy[0]-near.actualDecoy[0],s.actualDecoy[2]-near.actualDecoy[2])<.003);
   A(s.decoyVisibility.unoccluded>0&&s.decoyBadge.visible&&s.decoyBadge.complete);A.equal(s.decoyBadge.token,near.decoyBadge.token);A.equal(s.realBadge.visible,false);
  }
 }
});
test('Polar loss retention requires actual confirmed identity, previously seen decoy, completed loss, and precisely the old decoy reason',()=>{
 const r={stage:'lost',done:true,reason:'decoy',confirmed:true,decoySeen:true};A.equal(polarShowsKnownDecoyLoss(r),true);
 for(const mismatch of [{stage:'sea'},{stage:'won'},{done:false},{reason:'unidentified'},{reason:'time'},{confirmed:false},{confirmed:null},{decoySeen:false},{decoySeen:undefined}])A.equal(polarShowsKnownDecoyLoss({...r,...mismatch}),false);
});
