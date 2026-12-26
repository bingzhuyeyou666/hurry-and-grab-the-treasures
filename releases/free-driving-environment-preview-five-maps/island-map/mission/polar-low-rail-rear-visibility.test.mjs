import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Polar actual three-light pickup reverse camera shows real low guardrail before contact, preserves real distant plane, clears current hull and tunnel, pauses and returns to same cab',async()=>{
 const code=await readFile(new URL('./test-fixtures/polar-low-rail-rear-visibility-production.mjs',import.meta.url),'utf8');
 const bundle=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-polar-low-rail-rear-visibility.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const q=await new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,POLAR_REAR_BASELINE:'0'},stdio:['pipe','pipe','pipe']});
  let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('error',reject);p.stdin.on('error',reject);p.on('close',c=>c===0?resolve(JSON.parse(out.trim())):reject(Error(err+'\n'+out)));p.stdin.end(bundle.outputFiles[0].contents);
 });
 A.equal(q.result.length,3);
 const visible=q.result.map(x=>x.shots.map(s=>s.views.map(v=>v.visible)));
 A(visible[0].slice(0,4).every(v=>v[0]>=7&&v[1]>=3),'left rear approach '+JSON.stringify(visible[0]));
 // One true sideward close blind spot remains, not a transparent model.
 A.equal(visible[0][5][0],0);A.equal(visible[0][5][1],0);
 for(const x of visible.slice(1)){A(x.slice(0,4).every(v=>v[0]>=10&&v[1]>=3));A(x[5][0]>=10&&x[5][1]>=9);}
 for(const x of q.result){
   A(x.shots.every(s=>s.views.every(v=>v.gap>.1&&v.physicalEyeClear&&v.terrainClear>.3)));
   A.equal(x.impact.hit,x.cfg.rail);A.equal(x.impact.strikes,1);A.equal(x.after.hit,null);A(x.unsettled);
   A.equal(x.forward.view,'cab');A.equal(x.rearKnown,'rear');
 }
 A(q.far.every(v=>v.points===118&&v.screen===118&&v.visible>=70&&v.gap>.1&&v.physicalEyeClear&&v.groundNdc.every(a=>a[1])));
 A(q.tunnelView.physicalEyeClear&&q.tunnelView.gap>.1&&q.tunnelView.terrainClear>.3);
 console.log(JSON.stringify({actualRearRays:visible,parkedAircraft:q.far.map(v=>[v.aspect,v.screen,v.visible]),actualTunnel:tunnelViewSummary(q.tunnelView)}));
});
const tunnelViewSummary=v=>({d:v.d,eye:v.shot.eye,clear:v.physicalEyeClear,gap:v.gap});

