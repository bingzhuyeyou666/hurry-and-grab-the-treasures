import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Cloud Ridge both actual default automatic recovery paths retain original supported cargo and both craft through settlement',async()=>{
 const code=await readFile(new URL('./test-fixtures/ridge-legacy-real-cargo-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-ridge-legacy-cargo-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const rows=await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,CARGO_CASES:JSON.stringify([{name:'actual-default-compass',target:'tide_compass',choice:'two'},{name:'actual-default-beacon',target:'fog_beacon',choice:'disable'}])},stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';proc.stdout.setEncoding('utf8').on('data',d=>stdout+=d);proc.stderr.setEncoding('utf8').on('data',d=>stderr+=d);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',c=>c===0?resolve(stdout.trim().split('\n').map(x=>JSON.parse(x))):reject(new Error(stderr+'\n'+stdout)));
  proc.stdin.end(out.outputFiles[0].contents);
 });
 A.equal(rows.length,2);
 for(const x of rows){
  A.equal(x.result.outcome,'won');A.equal(x.result.timeMs,80458);A.equal(x.reward,100);A.equal(x.repeat,0);A.equal(x.collection,1);
  A(x.path.some(y=>y[0]==='apron')&&x.path.some(y=>y[0]==='dock'));
  const before=x.beforeWin,final=x.samples.find(s=>s.tag==='actual result wide'),narrow=x.samples.find(s=>s.tag==='actual result narrow');
  A(Math.abs(final.t-before.t-1/120)<1e-8);
  for(const s of x.samples){
   A(s.carrier&&s.foeVisible&&s.guardVisible,s.tag);A(s.actualFoeDelta<1e-6);
   A.equal(s.cargoUUID,before.cargoUUID);A.equal(s.foeUUID,before.foeUUID);A.equal(s.guardUUID,before.guardUUID);
   A.deepEqual(s.cargoScale,[.46,.46,.46]);A(s.cargoLoc.every((v,i)=>Math.abs(v-before.cargoLoc[i])<1e-7),s.tag);
   if(s.gapMin!==undefined){A(Math.abs(s.gapMin)<1e-7,s.tag);A(s.supportedSamples>0&&s.cargoRiderDisjoint,s.tag);}
  }
  A.equal(final.where.where,'recovered');A.equal(final.where.visualCustody,'target-stern');
  for(const s of [final,narrow])A(s.cargoVis.unoccluded>0&&s.foeVis.unoccluded>0&&s.jetVis.unoccluded>0);
 }
});
test('Cloud Ridge automatic settlement describes collection registration and unfinished transport without granting physical-only harbor access',async()=>{
 const f=await readFile(new URL('./ridge/fleet.mjs',import.meta.url),'utf8'),m=await readFile(new URL('./main.js',import.meta.url),'utf8');
 A.match(f,/else if\(cargoCarrier\?\.place\(treasure,selected\)\)/);
 A.match(f,/if\(view==='won'&&!realContact\?\.contact&&!retainedLegacyCargo\)/);
 A.match(m,/automaticRidge=liveMap\.id==='ridge-reservoir'&&run\?\.mapId==='ridge-reservoir'&&run\?\.physicalFinish!==true/);
 A.match(m,/收藏已登记；传统自动拦截未演出海上实际搬运/);
 A.match(m,/if\(run\?\.physicalFinish!==true\)return false;/);
});
