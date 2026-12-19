const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const os=require('node:os')
const fs=require('node:fs')
const game=pathToFileURL(path.resolve(__dirname,'../../群岛追缉-寻宝收藏.html')).href+'#qa'
const pdir=process.env.SHOTS
const errors=[],network=[]
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'island-save-e2e-'))
try{
 if(pdir)fs.mkdirSync(pdir,{recursive:true})
 const make=async()=>{
  const ctx=await b.newContext({viewport:{width:1420,height:830},offline:true,acceptDownloads:true})
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await p.addInitScript(()=>{
   let q=[],id=0,t=0
   window.requestAnimationFrame=cb=>{q.push([++id,cb]);return id}
   window.cancelAnimationFrame=k=>{q=q.filter(p=>p[0]!==k)}
   window.advance=(n=1)=>{if(!t)t=performance.now();for(let i=0;i<n;i++){t+=100;const tasks=q;q=[];for(const [,f] of tasks)f(t)}}
   window.key=(code,press=true)=>window.dispatchEvent(new KeyboardEvent(press?'keydown':'keyup',{code,bubbles:true}));
   window.__skipRelayRaster=true
  });
  await p.goto(game,{waitUntil:'load',timeout:150000});return p
 }
 const ready=p=>p.waitForFunction(()=>window.relayMetrics?.().stage==='ready'&&document.getElementById('load').hidden,{}, {timeout:140000,polling:50})
 const click=(p,selector)=>p.evaluate(s=>{const button=document.querySelector(s);if(!button||button.disabled)throw Error('Missing or disabled '+s);button.click()},selector)
 const take=(p)=>p.evaluate(()=>relayMetrics())
 const press=(p,k)=>p.evaluate(k=>{window.key(k,true);advance();window.key(k,false);advance()},k)
 const hold=(p,k,d)=>p.evaluate(([k,d])=>window.key(k,d),[k,d])
 const wait=(p,cond,n=9000)=>p.evaluate(([fn,n])=>{
  const test=Function('m','return '+fn);let m=relayMetrics();
  for(let j=0;j<n&&!test(m);j++){advance();m=relayMetrics()}
  if(!test(m))throw Error('Did not reach '+fn+' '+JSON.stringify(m));return m;
 },[cond,n])
 const render=async(p,label,frames=4)=>{
  const m=await p.evaluate(n=>{advance(n);window.__skipRelayRaster=false;advance();window.__skipRelayRaster=true;return relayMetrics()},frames);
  assert.ok(m.raster>0&&m.drawCalls>0);
  console.log(label,JSON.stringify({stage:m.stage,p:m.progress,preview:m.lobbies,livery:m.livery,settled:m.settled}));
  if(pdir)await p.screenshot({path:path.join(pdir,label+'.jpg'),quality:90,timeout:120000,animations:'disabled'});
  return m
 }
 const p=await make();await ready(p);
 let m=await take(p)
 assert.equal(await p.locator('#err').isVisible(),false);
 assert.equal(m.progress.balance,0);assert.equal(m.progress.stats.runs,0);assert.equal(m.progress.vehicles.length,4);assert.equal(m.lobbies.persistent,true);
 m=await render(p,'01-原码头备战',7);const base=m.livery.body;
 assert.ok(m.actualModels[0].includes('fleet:air-A'))
 assert.deepEqual(m.heroModels[0],['hero:stand']);
 assert.ok(await p.getByRole('button',{name:'开始追缉'}).isVisible());
 // DOM interaction and actual camera/asset selector.
 await click(p,'#preview-pickup-v04');await click(p,'#preview-person');
 await p.evaluate(()=>advance(8));m=await take(p);
 assert.equal(m.lobbies.focus,'character');assert.ok(m.actualModels[0].includes('fleet:pickup-v04'));
 await click(p,'#pref-2');assert.equal((await take(p)).progress.preferredLand,2);
 await click(p,'#go');let start=await take(p);assert.equal(start.stage,'air');assert.equal(start.landPick,2)
 await hold(p,'KeyF',true);await hold(p,'KeyW',true);
 await wait(p,"m.stage==='landing'",165);await hold(p,'KeyF',false);await hold(p,'KeyW',false)
 await wait(p,'m.transfer.exit?.ready===true',230);await press(p,'KeyE');await wait(p,"m.stage==='land'",90)
 m=await take(p);assert.equal(m.player.kind,2);assert.equal(m.stage,'land');
 await hold(p,'KeyW',true);await hold(p,'KeyF',true);
 m=await wait(p,"m.stage==='won'",1100)
 assert.equal(m.reason,'land-recovery');assert.equal(m.settled.points,100);assert.equal(m.progress.balance,100);assert.equal(m.progress.stats.runs,1);assert.ok(m.settled.timeMs>0)
 assert.equal(m.run.id,start.run.id);await p.evaluate(()=>advance(120))
 assert.equal((await take(p)).progress.balance,100);assert.equal((await take(p)).progress.stats.runs,1);
 await render(p,'02-实际陆地回收结算');
 await click(p,'#resultAction');assert.equal((await take(p)).stage,'ready');
 await click(p,'#deck-tabs [data-tab=shop]');
 const buy=p.locator('#buy-air-indigotide');assert.equal(await buy.isDisabled(),false);
 await click(p,'#try-air-indigotide');await p.evaluate(()=>advance(4));m=await take(p);
 assert.equal(m.livery.body.toLowerCase(),'#233650');assert.equal(m.lobbies.preview,'air-indigotide');assert.notEqual(m.livery.body,base);assert.equal(m.progress.equipped['air-A'],null);
 await click(p,'#buy-air-indigotide');m=await take(p);
 assert.equal(m.progress.balance,0);assert.deepEqual(m.progress.owned,['air-indigotide']);assert.equal(m.progress.equipped['air-A'],null)
 assert.equal(await buy.isDisabled(),true)
 await click(p,'#deck-tabs [data-tab=garage]');await click(p,'#equip-air-indigotide');m=await take(p)
 assert.equal(m.progress.equipped['air-A'],'air-indigotide');assert.equal(m.progress.balance,0);
 await render(p,'03-仓库装备靛海巡航');
 await click(p,'#deck-tabs [data-tab=brief]');await click(p,'#go')
 await hold(p,'KeyW',true);await p.evaluate(()=>advance(25))
 m=await render(p,'04-下一局实际飞机涂装');
 assert.equal(m.stage,'air');assert.equal(m.livery.skin,'air-indigotide');assert.notEqual(m.run.id,start.run.id)
 assert.equal(m.livery.visible,true);assert.equal(m.livery.body.toLowerCase(),'#233650')
 await p.reload({waitUntil:'load',timeout:150000});await ready(p);m=await take(p)
 assert.equal(m.progress.equipped['air-A'],'air-indigotide');assert.equal(m.progress.preferredLand,2);assert.equal(m.progress.stats.wins,1)
 await p.evaluate(()=>advance(4));assert.equal((await take(p)).livery.body.toLowerCase(),'#233650')
 await click(p,'#deck-tabs [data-tab=save]');
 const downloaded=p.waitForEvent('download',{timeout:20000});await click(p,'#exportSave');
 const origin=await downloaded,file=path.join(tmp,'岛屿进度.json');await origin.saveAs(file);
 const content=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(content.runs.length,1);
 assert.equal(content.equipped['air-A'],'air-indigotide')
 // Confirmed merge on same device is idempotent, including earned balance and ownership.
 for(let i=0;i<2;i++){
  await p.locator('#import-file').setInputFiles(file);await p.waitForSelector('#confirmImport',{timeout:18000});
  await click(p,'#confirmImport');m=await take(p);assert.equal(m.progress.stats.runs,1);assert.equal(m.progress.balance,0);
 }
 // Fresh browser context proves import restores rather than relying on old localStorage.
 const q=await make();await ready(q);assert.equal((await take(q)).progress.stats.wins,0)
 await click(q,'#deck-tabs [data-tab=save]');await q.locator('#import-file').setInputFiles(file);
 await q.waitForSelector('#confirmImport',{timeout:18000});await click(q,'#confirmImport');
 m=await take(q);assert.equal(m.progress.stats.wins,1);assert.equal(m.progress.balance,0);
 assert.deepEqual(m.progress.owned,['air-indigotide']);assert.equal(m.progress.equipped['air-A'],'air-indigotide');assert.equal(m.progress.preferredLand,2)
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 console.log('PASS: fresh preflight, preferred truck, real victory, +100 once, buy/own/equip separation, actual same-aircraft indigo material, local refresh, JSON export, repeated merge, restore to blank profile. No HTTP requests or page errors.');
 if(process.env.SHOTS)fs.copyFileSync(file,path.join(process.env.SHOTS,'verified-export.json'));
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
