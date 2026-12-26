import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Tide Port standard legacy legal automatic win keeps the same actual supported cargo on the visible original opponent through settlement, without changing the award',async()=>{
 const code=await readFile(new URL('./test-fixtures/tidal-legacy-real-cargo-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-tidal-legacy-cargo-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const a=await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,VARIANTS:JSON.stringify([{name:'actual-default-star-cargo',target:'star_chart',choice:'dual',rigid:false,physical:false}])},stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';proc.stdout.setEncoding('utf8').on('data',d=>stdout+=d);proc.stderr.setEncoding('utf8').on('data',d=>stderr+=d);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',code=>code===0?resolve(JSON.parse(stdout.trim())):reject(new Error(stderr+'\n'+stdout)));
  proc.stdin.end(out.outputFiles[0].contents);
 });
 A.equal(a.result.outcome,'won');A.equal(a.result.timeMs,58508);A.equal(a.reward,100);A.equal(a.repeat,0);A.equal(a.collection.discovered,1);
 A(a.stageLife.some(x=>x.stage==='apron')&&a.stageLife.some(x=>x.stage==='dock'));
 const frames=a.actualCargo;A(frames.some(x=>x.tag==='near actual boat')&&frames.some(x=>x.tag==='settled'));
 for(const frame of frames){
  A(frame.carrierVisible);A(frame.actualOpponentDelta<1e-6);A(Math.abs(frame.gapMin)<1e-7);A.deepEqual(frame.parentScale,[.46,.46,.46]);A.equal(frame.meshuuid,frames[0].meshuuid);
  A(frame.relativePosition.every((v,i)=>Math.abs(v-frames[0].relativePosition[i])<1e-7));
 }
 A(frames.find(x=>x.tag==='near actual boat').visibility.visible>0);A(frames.find(x=>x.tag==='settled').visibility.visible>0);
});
test('Legacy standard display is scoped to a real original mounted Tide Port boat; its honest result does not make a traditional win eligible for the existing physical harbor transfer',async()=>{
 const f=await readFile(new URL('./tidal/fleet.mjs',import.meta.url),'utf8'),m=await readFile(new URL('./main.js',import.meta.url),'utf8');
 A.match(f,/standardLegacy=!r\.physicalFinish&&!r\.intercept\?\.enabled&&!!r\.boat/);
 A.match(f,/retainedLegacyCargo=!!\(standardLegacy&&placed\)/);
 A.match(f,/if\(view==='won'&&!realContact\?\.contact&&!retainedLegacyCargo\)/);
 A.match(m,/automaticTidal=liveMap\.id==='tidal-port'&&run\?\.mapId==='tidal-port'&&run\.physicalFinish!==true&&!run\.intercept/);
 A.match(m,/收藏已登记；传统自动拦截未演出海上实际搬运/);
 A.match(m,/if\(run\?\.physicalFinish!==true\)return false;/);
});
