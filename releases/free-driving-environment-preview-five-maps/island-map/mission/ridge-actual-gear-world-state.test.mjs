import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Cloud Ridge original gear geometry follows its own actual game runway approach, supported parking and high free path rather than old route station',async()=>{
 const code=await readFile(new URL('./test-fixtures/ridge-actual-gear-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-ridge-gear-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const rows=await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';proc.stdout.setEncoding('utf8').on('data',d=>stdout+=d);proc.stderr.setEncoding('utf8').on('data',d=>stderr+=d);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',c=>c===0?resolve(stdout.trim().split('\n').map(x=>JSON.parse(x))):reject(new Error(stderr+'\n'+stdout)));proc.stdin.end(out.outputFiles[0].contents);
 });
 const [normal,high]=rows;A.equal(rows.length,2);A.equal(normal.passes,3);A.equal(normal.phase,'land');
 A.equal(high.passes,3);A.equal(high.result.outcome,'lost');A.equal(high.result.reason,'ridge-missed');
 const choose=(r,k)=>r.shots.find(x=>x.name===k&&x.variant==='normal-chase');
 for(const r of rows)for(const s of r.shots){
  A.equal(s.gearChildren,4);A.equal(s.gearVisible,s.phase==='air'||s.airFailure?!!(s.pose.ground||s.nearActualVisibleRunway):true,s.name);
 }
 const h=choose(high,'station-z76'),n=choose(normal,'station-z76'),near=choose(normal,'actual-near-before-wheel'),ground=choose(normal,'actual-first-ground'),park=choose(normal,'actual-park');
 A(h.pose.y>60&&!h.gearVisible&&!h.nearActualVisibleRunway);A(n.pose.y>40&&!n.gearVisible);
 A(near.gearVisible&&!near.pose.ground&&ground.t-near.t>.1);A(ground.pose.ground&&ground.gearVisible&&Math.abs(ground.gearBounds.min[1]-26.6)<1e-4);
 A(park.pose.park&&park.gearVisible&&Math.abs(park.gearBounds.min[1]-26.6)<1e-4);
 A(choose(normal,'actual-apron').gearVisible&&choose(normal,'legal-land-takeover').gearVisible);
 A(!choose(high,'genuine-high-boundary-failure').gearVisible);
 for(const variant of ['observation-left-lower','observation-right-lower']){
  const look=(r,key)=>r.shots.find(x=>x.name===key&&x.variant===variant);
  A(look(high,'station-z76').actualGameObservation.observing);
  A.equal(look(high,'station-z76').rays.samples,0);
  A.equal(look(normal,'station-z76').rays.samples,0);
  A(look(normal,'actual-near-before-wheel').rays.unoccluded>0,'existing observation actually exposes gear near the runway');
 }

});
test('Cloud Ridge maintains explicit old route-only gear fallback and the actual local runway guard',async()=>{
 const f=await readFile(new URL('./ridge/fleet.mjs',import.meta.url),'utf8');
 A.match(f,/gear\.visible=mode!=='air'\|\|\(r\.ridgePlane\?r\.ridgePlane\.ground\|\|ridgeDeckMayContact\(r\.ridgePlane\):s>-76\)/);
});
