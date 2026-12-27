import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const assets=['tide_compass','star_chart','obsidian_core','coral_casket','bridge_plaque','fog_beacon'];
const configs=assets.map(target=>({name:'legacy-'+target,choice:target==='star_chart'?'disable':'two',physical:false,target}));
for(const [name,choice,target]of [['zero','zero','star_chart'],['one','one','star_chart'],['graze','gap','bridge_plaque'],['decoy','fakeBoat','bridge_plaque']])configs.push({name:'legacy-'+name,choice,target,physical:false});
configs.push({name:'unidentified-two',choice:'two',physical:false,target:'bridge_plaque',fakeAll:true},
 {name:'legacy-secondary',choice:'two',physical:false,target:'bridge_plaque',fakeAll:true,secondary:true},
 {name:'physical-item',choice:'two',physical:true,target:'bridge_plaque'},
 {name:'physical-disabled',choice:'disable',physical:true,target:'star_chart'});
const time=[51142,51150,51142,51142,50983,51142,54292,54317,51583,50900,51892,52308,51133,51300];
const outcomes=['won','won','won','won','won','won','lost','lost','lost','lost','lost','won','won','won'];
const supported=[120,144,128,210,208,80];
test('Polar confirmed actual default cargo stays on its real visible hull through both lawful settlements, without revealing an unconfirmed target or changing awards',async()=>{
 const code=await readFile(new URL('./test-fixtures/polar-legacy-real-cargo-production.mjs',import.meta.url),'utf8');
 const out=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-polar-legacy-cargo-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const rows=await new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,CARGO_CASES:JSON.stringify(configs)},stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='';proc.stdout.setEncoding('utf8').on('data',d=>stdout+=d);proc.stderr.setEncoding('utf8').on('data',d=>stderr+=d);
  proc.on('error',reject);proc.stdin.on('error',reject);proc.on('close',c=>c===0?resolve(stdout.trim().split('\n').map(JSON.parse)):reject(new Error(stderr+'\n'+stdout)));
  proc.stdin.end(out.outputFiles[0].contents);
 });
 A.equal(rows.length,14);
 for(const [i,x] of rows.entries()){
  A.equal(x.case,configs[i].name);A.equal(x.result.outcome,outcomes[i]);A.equal(x.result.timeMs,time[i]);
  A.equal(x.reward,outcomes[i]==='won'?100:0);A.equal(x.balance,x.reward);A.equal(x.repeat,0);A.equal(x.collection.discovered,outcomes[i]==='won'?1:0);
  A(x.path.some(y=>y[0]==='apron')&&x.path.some(y=>y[0]==='dock')&&x.path.some(y=>y[0]==='sea'));
  const final=x.samples.find(s=>s.tag==='actual result wide'),narrow=x.samples.find(s=>s.tag==='actual result narrow');
  A(final&&narrow);
  for(const s of x.samples){
   A(s.actualFoeDelta<1e-6&&s.fakeDelta<1e-6);A(s.jetVisible);
   if(!s.confirmed){
    A.equal(s.prizes,0);A.equal(s.carrier,false);A.equal(s.where.visible,false);A.equal(s.where.visualCustody,undefined);
    A.equal(s.pursuit.hp,null);A.equal(s.pursuit.ready,false);
    // At water entry both pre-existing neutral lanterns are visible for
    // player inspection. Only the terminal unidentified failure hides both.
    A(s.marks.every(y=>y.visible===y.predicted));
    if(s.tag==='first actual sea')A(s.marks.every(y=>y.visible));
    else A(s.marks.every(y=>!y.visible));
   }
   else if(s.carrier){
    A.equal(s.prizes,1);A.equal(s.where.visible,true);A(s.foeVisible&&s.guardVisible);A.deepEqual(s.cargoScale,[.46,.46,.46]);
    A(Math.abs(s.guardSeatGap-.013)<1e-6);A.deepEqual(s.guardScale,[.64,.64,.64]);
    if(s.gapMin!==undefined){A(Math.abs(s.gapMin)<1e-7);A.equal(s.supportedSamples,s.bottomSamples);A(s.supportedSamples>0&&s.cargoRiderDisjoint&&s.cargoRiderClear>.46);}
   }
  }
  if(i<6||x.case==='legacy-secondary'){
   const p=x.beforeWin;
   A(p&&Math.abs(final.t-p.t-1/120)<1e-8);
   for(const s of x.samples.filter(y=>y.confirmed)){
    A(s.carrier&&s.foeVisible&&s.guardVisible);
    A.equal(s.cargoUUID,p.cargoUUID);A.equal(s.foeUUID,p.foeUUID);A.equal(s.guardUUID,p.guardUUID);
    A(dist(s.cargoLoc,p.cargoLoc)<1e-7);
   }
   A(!final.fakeVisible&&!narrow.fakeVisible);A(Math.abs(dist(p.cargo,final.cargo)-dist(p.foe,final.foe))<1e-8);A(dist(p.cargo,final.cargo)<.003);
   A.equal(final.where.where,'recovered');A.equal(final.where.visualCustody,'target-stern');
   if(i<6)A.equal(final.supportedSamples,supported[i]);
   for(const s of x.samples.filter(y=>['actual near chase','actual near bow','actual result wide','actual result narrow'].includes(y.tag))){
    A(s.cargoVis.unoccluded>0&&s.foeVis.unoccluded>0&&s.guardVis.unoccluded>0&&s.jetVis.unoccluded>0,s.tag);
   }
  }
  if(x.case==='legacy-decoy'){
   A.equal(x.result.reason,'polar-decoy');A(final.confirmed&&final.fakeVisible&&narrow.fakeVisible);A(final.marks.some(y=>y.token!==final.realToken&&y.visible));A(final.marks.every(y=>y.token!==final.realToken||!y.visible));
  }
  if(x.case==='unidentified-two'){
   A.equal(x.result.reason,'polar-unidentified');A(!final.confirmed&&!final.carrier&&!narrow.carrier);
  }
  if(configs[i].physical){
   A(x.samples.some(s=>s.tag==='actual physical contact'));A(final.foeVisible&&final.guardVisible&&final.carrier);
   A.equal(final.where.visualCustody,undefined);A(final.cargoVis.unoccluded>0&&narrow.cargoVis.unoccluded>0);
  }
 }
});
test('Polar normal result labels registered ownership without an unplayed sea transfer and does not unlock physical-only harbor scenes',async()=>{
 const fleet=await readFile(new URL('./polar/fleet.mjs',import.meta.url),'utf8'),main=await readFile(new URL('./main.js',import.meta.url),'utf8');
 A.match(fleet,/else if\(!r\.physicalFinish&&r\.confirmed&&cargoCarrier\?\.place\(treasure,selected\)\)/);
 A.match(fleet,/if\(view==='won'&&!realContact\?\.contact&&!retainedLegacyCargo\)/);
 A.match(main,/automaticPolar=liveMap\.id==='polar-lantern-bay'&&run\?\.mapId==='polar-lantern-bay'&&run\?\.physicalFinish!==true&&a\.confirmed===true/);
 A.match(main,/收藏已登记；传统自动拦截未演出海上实际搬运/);
 A.match(main,/if\(run\?\.physicalFinish!==true\)return false;/);
});
