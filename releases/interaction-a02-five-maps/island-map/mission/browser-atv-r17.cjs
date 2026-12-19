const {chromium}=require('playwright'),A=require('node:assert/strict'),F=require('node:fs'),P=require('node:path');
const {pathToFileURL}=require('node:url');
const app=P.resolve(__dirname,'../群岛追缉-五图联航.html');
const maps=['islands','tidal-port','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'];
const native=process.argv.includes('native'),OUT=process.env.SHOTS;
const old={kind:'archipelago-pursuit.progress',version:4,runs:[{id:'pre-atv-win',outcome:'won',reason:'sea-recovery',timeMs:61500,targetId:'tide_compass',locationId:'sea:ridge-quiet'}],purchased:['air-indigotide'],equipped:{'air-A':'air-indigotide','road-moto':null,'pickup-v04':null,'water-ski':null},preferredLand:1,rotation:{pool:1,draws:1,seed:5,lastTargetId:'tide_compass',remaining:['star_chart','bridge_plaque','obsidian_core','fog_beacon','coral_casket']}};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={engine:b.version(),native,noHttp:[],errors:[],steps:{},layout:[]};
 const c=await b.newContext({offline:true,viewport:{width:native?640:1280,height:native?400:720},reducedMotion:'reduce',acceptDownloads:true,deviceScaleFactor:native ? Number(process.env.NATIVE_DPR||0.45) : 1}),p=await c.newPage();
 p.on('request',r=>{if(/^https?:/.test(r.url()))report.noHttp.push(r.url())});
 p.on('pageerror',e=>{report.errors.push(e.message);console.log('PAGE',e.message)});
 p.on('console',e=>{if(e.type()==='error'){report.errors.push(e.text());console.log('CONSOLE',e.text())}else if(native&&e.text().startsWith('NATIVE MONITOR'))console.log(e.text())});
 const url=pathToFileURL(app).href+(native?'':'#qa');
 const write=()=>{if(process.env.REPORT)F.writeFileSync(process.env.REPORT,JSON.stringify(report,null,2))};
 await p.addInitScript(({native,old})=>{
  if(!localStorage.getItem('archipelago.progress'))localStorage.setItem('archipelago.progress',JSON.stringify(old));
  if(native)return;
  window.__skipRelayRaster=true;let now=0,n=0,q=[];
  window.requestAnimationFrame=cb=>{q.push([++n,cb]);return n};window.cancelAnimationFrame=id=>q=q.filter(r=>r[0]!==id);
  window.rf=()=>{if(!now)now=performance.now();now+=16.7;const was=q;q=[];for(const [,f] of was)f(now)};
 },{native,old});
 const wait=(fn,data=null,ms=90000)=>p.waitForFunction(fn,data,{timeout:ms,polling:55});
 const state=()=>p.evaluate(()=>relayMapState());
 const meta=()=>p.evaluate(()=>relayMetrics());
 const tick=(n=0,input=null,draw=false)=>p.evaluate(([n,i,d])=>relayScenarioTicks(n,i,d),[n,input,draw]);
 const pilot=(n,a)=>p.evaluate(([n,a])=>relayScenarioPilot(n,a),[n,a]);
 const frame=()=>p.evaluate(()=>rf());
 const raw=()=>p.evaluate(()=>[localStorage.getItem('archipelago.progress'),localStorage.getItem('archipelago.progress.backup')]);
 const select=id=>p.locator('#map-'+id).click();
 const testPress=k=>p.keyboard.press(k);
 const active=()=>wait(()=>document.body.dataset.activeMap==='tidal-port'&&!document.querySelector('#hud').hidden);
 async function go(){
  await p.locator('#go').click();if(!native){await wait(()=>relayMapState().active==='tidal-port'&&!relayMapState().loading);await frame()}await active();
 }
 async function boot(){
  await p.goto(url,{waitUntil:'load',timeout:125000});
  await wait(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert);
 }
 async function snap(name){
  if(!OUT)return;F.mkdirSync(OUT,{recursive:true});
  try{await p.screenshot({path:P.join(OUT,name+'.jpg'),quality:91,timeout:38000})}
  catch(e){report.steps['shot-'+name]=String(e);console.log('IMAGE',name,String(e).slice(0,100))}
 }
 async function tip(){
  await p.locator('#rideDetail').hover();await p.locator('#note-rideDetail').waitFor({state:'visible'});
  return p.locator('#note-rideDetail').innerText();
 }
 async function size(width,height){
  await p.setViewportSize({width,height});
  const q=await p.evaluate(()=>{
   const rect=n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
   const items=[...document.querySelectorAll('#map-pick button,#pref-pickup-v04,#pref-trail-atv,#preview-vehicles button,#go')];
   const cuts=items.filter(n=>{const [l,t,r,b]=rect(n);return l<-.2||t<-.2||r>innerWidth+.2||b>innerHeight+.2||(n.id!=="go"&&n.scrollWidth>n.clientWidth+4)});
   return {size:[innerWidth,innerHeight],count:items.length,cuts:cuts.map(n=>[n.id,rect(n),n.scrollWidth,n.clientWidth]),items:items.map(n=>[n.id,rect(n)])}
  });
  report.layout.push(q);A.equal(q.count,13);A.deepEqual(q.cuts,[]);
 }
 try{
  await boot();console.log('BOOT',native,p.url());
  if(native){
   A.equal(await p.evaluate(()=>typeof relayMapState),'undefined');
   await select('tidal-port');await p.locator('#pref-trail-atv').focus();await testPress('Enter');
   A.equal(await p.locator('#pref-trail-atv').getAttribute('aria-pressed'),'true');
   report.steps.tip=await tip();A.match(report.steps.tip,/左侧窄门/);await testPress('Escape');
   if(!OUT)console.log('SKIP second selection image; final screenshots from 800p observation');
   await go();await p.locator('#view').focus();await testPress('1');
   await p.evaluate(()=>{const read=()=>[document.body.dataset.stage,document.querySelector('#tidal-clock').textContent,document.querySelector('#velocity').textContent,document.activeElement?.id,document.visibilityState];console.log('NATIVE MONITOR '+JSON.stringify(read()));window.__atvObserve=setInterval(()=>console.log('NATIVE MONITOR '+JSON.stringify(read())),6500)});
   await p.keyboard.down('w');
   const ordinaryLong=process.env.NATIVE_FULL==='1';
   if(ordinaryLong)await wait(()=>document.body.dataset.stage==='land'&&parseInt(document.querySelector('#velocity').textContent)>35,null,370000);
   else await wait(()=>document.body.dataset.stage==='air'&&parseInt(document.querySelector('#velocity').textContent)>79,null,70000);
   await p.evaluate(()=>clearInterval(window.__atvObserve));
   report.steps.drive={stage:await p.locator('body').getAttribute('data-stage'),vehicle:await p.locator('#vehicle').textContent(),speed:Number(await p.locator('#velocity').textContent()),source:'ordinary keydown W'};
   A.equal(report.steps.drive.vehicle,ordinaryLong?'轻型 ATV':'云隼飞机');
   await p.keyboard.up('w');await testPress('Escape');await p.locator('#resultAction').waitFor({state:'visible'});
   const t=await p.locator('#tidal-clock').textContent();await p.waitForTimeout(900);A.equal(await p.locator('#tidal-clock').textContent(),t);report.steps.frozen=t;
   await p.locator('#resultBack').click();await p.locator('#go').waitFor();await p.reload({waitUntil:'load'});await wait(()=>document.querySelector('#load').hidden);
   await select('tidal-port');A.equal(await p.locator('#pref-trail-atv').getAttribute('aria-pressed'),'true');report.steps.reopened=true;
  }else{
   for(const id of maps){
    await select(id);
    if(id!=='tidal-port'){
     A.equal(await p.locator('#pref-trail-atv').count(),0);await p.locator('#preview-trail-atv').click();
     A.match(await tip(),/仅可预览/);await testPress('Escape');
    }
   }
   await select('tidal-port');A.equal(await p.locator('#pref-pickup-v04').getAttribute('aria-pressed'),'true');
   for(const [w,h] of [[1280,720],[1920,1080],[3440,1440]])await size(w,h);
   await p.setViewportSize({width:1280,height:720});const previous=await raw();
   await p.locator('#pref-trail-atv').focus();await testPress('Space');A.equal(await p.locator('#pref-trail-atv').getAttribute('aria-pressed'),'true');
   A.deepEqual(await raw(),previous);
   await p.evaluate(()=>{__skipRelayRaster=false;rf();__skipRelayRaster=true});
   A.ok((await meta()).actualModels[0].includes('fleet:trail-atv'));
   await snap('01-货港备战可选择真实ATV');
   await go();let r=await state();A.equal(r.runtime.landVehicle,'trail_atv');A.equal(r.profile.stats.wins,1);A.equal(r.profile.balance,0);
   const prev=r.run;await testPress('1');await p.keyboard.down('w');r=await tick(3300);
   A.equal(r.runtime.hit,'jumbo-A');A.equal(r.runtime.strikes,1);const stop=r.runtime.s;
   A.match(await p.locator('#quiet').textContent(),/松开 W，长按 S 倒车/);
   await p.keyboard.up('w');await testPress('Escape');let paused=await state();
   A.equal(paused.runtime.view,'paused');A.equal((await tick(900)).runtime.t,paused.runtime.t);
   await p.locator('#resultAction').click();await p.keyboard.down('s');r=await tick(145,null,true);await p.keyboard.up('s');
   A.equal(r.runtime.reversing,true);A.equal(r.runtime.hit,null);A.ok(r.runtime.s<stop-.8);A.equal(r.runtime.mounted,true);A.match(await p.locator('#quiet').textContent(),/正在倒车/);
   report.steps.reverse={stop,s:r.runtime.s,v:r.runtime.v,tires:r.runtime.atv.support};
   await snap('02-ATV撞停后真实倒车');
   r=await tick(10000);A.equal(r.settled.reason,'tidal-timeout');A.equal(r.settled.points,0);A.equal(r.profile.balance,0);
   await p.locator('#resultAction').click();await frame();r=await state();
   A.equal(r.run.targetId,prev.targetId);A.notEqual(r.run.id,prev.id);A.equal(r.runtime.landVehicle,'trail_atv');A.equal(r.runtime.atv,null);A.equal(r.runtime.dockATV,null);
   report.steps.retry={first:prev.id,next:r.run.id,target:prev.targetId,torch:'65s'};
   await testPress('1');await p.keyboard.down('w');r=await tick(2050);A.equal(r.runtime.phase,'land');
   let held='',gaps=[],span=0;
   while(r.runtime.phase==='land'&&r.runtime.s<158&&span++<200){
    const a=r.runtime,s=a.s;const aim=s<53?0:s<105?-.99:s<111?-.94:s<132?-1.215:.98;
    const err=aim-a.offset-a.steer*(s>115&&s<130?.032:.135),support=a.atv?.support??[];
    for(const w of support)if(w.gap!==null)gaps.push(w.gap);
    const desired=err<-.035?'a':err>.035?'d':'';
    if(held!==desired){if(held)await p.keyboard.up(held);if(desired)await p.keyboard.down(desired);held=desired}
    r=await tick(s>105&&s<143?7:20);
    if(r.runtime.s>123&&r.runtime.s<125&&!report.steps.gate){
     const at=await tick(0,null,true);A.ok(at.runtime.quad&&at.runtime.mounted&&at.runtime.draws>0);
     report.steps.gate={station:at.runtime.s,hud:await p.locator('#quiet').innerText(),target:at.run.targetId,tilt:at.runtime.atv.turn,draws:at.runtime.draws};await snap('03-ATV对准左侧真实窄门')
    }
   }
   if(held)await p.keyboard.up(held);await p.keyboard.up('w');
   A.ok(r.runtime.s>=158,JSON.stringify([r.runtime.s,r.runtime.hit,r.runtime.events]));
   A.equal(r.runtime.atv.pass,true);A.equal(r.runtime.strikes,0);A.equal(r.runtime.events.filter(e=>e.id==='atv-slot').length,1);
   A.ok(Math.min(...gaps)>-.003&&Math.max(...gaps)<.005);report.steps.tyres=[gaps.length,Math.min(...gaps),Math.max(...gaps)];
   r=await pilot(7000,{land:1,until:'dock'});A.equal(r.runtime.phase,'dock');A.ok(r.runtime.dockATV?.view.pass);await testPress('2');
   r=await pilot(2000,{land:1,until:'sea'});A.equal(r.runtime.phase,'sea');A.match(await p.locator('#vehicle').textContent(),/摩托艇/);
   r=await pilot(8000,{land:1});A.equal(r.settled.outcome,'won');A.equal(r.settled.points,100);A.equal(r.profile.collection.discovered,2);
   const atv=await tick(0,null,true);await tick(800);A.equal((await state()).profile.balance,100);
   await p.locator('#resultCollection').click();await frame();
   const cover=(await meta()).objects.vault;A.equal(cover.mode,'owned');A.equal(cover.sha256,atv.runtime.cargo.sha256);
   let deck=await state();A.deepEqual(deck.worlds,[1,1]);A.equal(deck.audio.type,null);
   report.steps.atv={simulated:atv.runtime.t,strikes:atv.runtime.strikes,checkpoint:atv.runtime.dockATV,events:atv.runtime.events,receipt:atv.settled,collection:cover,release:deck.worlds};
   await p.locator('#deck-tabs [data-tab=brief]').click();await p.locator('#pref-pickup-v04').click();await go();r=await state();A.equal(r.runtime.landVehicle,'pickup');A.notEqual(r.run.targetId,atv.run.targetId);
   await testPress('1');r=await pilot(5700,{land:1,signal:true,fitATV:true,stopAtHit:true});A.equal(r.runtime.hit,'atv-gate-west');
   report.steps.pickupBlocked=r.runtime.s;await tick(10000);await p.locator('#resultAction').click();await frame();
   await testPress('1');r=await pilot(6700,{land:1,signal:true,untilS:127});A.equal(r.runtime.landVehicle,'pickup');A.equal(r.runtime.strikes,0);
   await tick(0,null,true);await snap('04-皮卡使用右侧绕行');
   r=await pilot(6500,{land:1,signal:true,until:'dock'});A.equal(r.runtime.phase,'dock');
   await testPress('2');r=await pilot(8500,{land:1,signal:true});A.equal(r.settled.outcome,'won');
   A.equal(r.runtime.strikes,0);A.equal(r.profile.balance,200);A.equal(r.profile.collection.discovered,3);
   report.steps.pickup={time:r.runtime.t,route:r.runtime.land,sea:r.runtime.sea,receipt:r.settled,events:r.runtime.events};
   await p.locator('#resultAction').click();await frame();deck=await state();A.deepEqual(deck.worlds,[2,2]);A.equal(deck.audio.type,null);
   report.steps.release=deck.worlds;
   await p.locator('#pref-trail-atv').click();await p.reload({waitUntil:'load'});await wait(()=>document.querySelector('#load').hidden);
   await select('tidal-port');A.equal(await p.locator('#pref-trail-atv').getAttribute('aria-pressed'),'true');
   A.equal((await state()).profile.balance,200);A.equal((await state()).profile.stats.wins,3);report.steps.reopened=true;
   await p.locator('#deck-tabs [data-tab=save]').click();const download=p.waitForEvent('download');await p.locator('#exportSave').click();
   const file=await (await download).path(),ledger=JSON.parse(F.readFileSync(file,'utf8'));A.equal(ledger.version,5);A.equal(ledger.runs.length,5);
   await p.locator('#import-file').setInputFiles(file);await p.locator('#confirmImport').click();
   A.equal((await state()).profile.balance,200);A.equal((await state()).profile.collection.discovered,3);report.steps.dedup=true;
  }
  A.deepEqual(report.errors,[]);A.deepEqual(report.noHttp,[]);report.passed=true;
  console.log('PASS',native?'ordinary true keyboard to dispatch ATV, flight control, freeze and persistence':'input-driven ATV narrow gate; measured wheels; physical pickup blocked and physical bypass; failure/retry, reward/cargo/restore; all launches isolated.');
 }finally{write();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
