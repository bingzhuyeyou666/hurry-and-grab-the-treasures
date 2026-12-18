const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs');
const {pathToFileURL}=require('node:url');
const game=pathToFileURL(P.resolve(__dirname,'../群岛追缉-五图联航.html')).href;
const shots=process.env.SHOTS,report=process.env.REPORT,nativeOnly=process.argv.includes('ordinary');
const v3={kind:'archipelago-pursuit.progress',version:3,runs:[{id:'old-hunt-v3',outcome:'won',reason:'sea-recovery',timeMs:54700,targetId:'tide_compass',locationId:'sea:tidal-outer'}],purchased:['air-indigotide'],equipped:{'air-A':'air-indigotide','road-moto':null,'pickup-v04':null,'water-ski':null},preferredLand:2,
 rotation:{pool:1,draws:1,seed:87,lastTargetId:'tide_compass',remaining:['obsidian_core','star_chart','bridge_plaque','fog_beacon','coral_casket']}};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 let net=[],errors=[],marks=[];
 try{
  const make=async(seed=false)=>{
   const c=await b.newContext({viewport:{width:1280,height:720},offline:true,reducedMotion:'reduce',acceptDownloads:true}),p=await c.newPage();
   p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
   p.on('pageerror',e=>{errors.push(String(e));console.log('PAGE',String(e))});
   p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log('CONSOLE',e.text())}});
   if(!nativeOnly)await p.addInitScript(({seed,v3})=>{
    if(seed&&!localStorage.getItem('archipelago.progress'))localStorage.setItem('archipelago.progress',JSON.stringify(v3));
    window.__skipRelayRaster=true;let now=0,q=[],id=0;
    window.requestAnimationFrame=fn=>{q.push([++id,fn]);return id};window.cancelAnimationFrame=i=>{q=q.filter(a=>a[0]!==i)};
    window.mapFrame=(ms=100)=>{if(!now)now=performance.now();now+=ms;const set=q;q=[];for(const [,f] of set)f(now)};
   },{seed,v3});
   await p.goto(game+(nativeOnly?'':'#qa'),{waitUntil:'load',timeout:130000});
   await p.waitForFunction(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert,{},{timeout:130000,polling:70});
   return {c,p}
  };
  const {c,p}=await make(!nativeOnly);
  const screenshot=async(name)=>{
   if(!shots)return;
   F.mkdirSync(shots,{recursive:true});try{await p.screenshot({path:P.join(shots,name+'.jpg'),quality:90,timeout:25000})}catch(e){console.log('Optional capture timeout',name,String(e).slice(0,175))}
  };
  if(nativeOnly){
   A.equal(await p.evaluate(()=>typeof relayMapState),'undefined');
   const all=p.locator('#map-pick button');A.equal(await all.count(),5);
   for(const button of await all.all()){const x=await button.boundingBox();A.ok(x.y>=0&&x.y+x.height<=720&&x.x+x.width<=1280)}
   await p.locator('#map-ridge-reservoir').click();A.equal(await p.locator('#map-ridge-reservoir').getAttribute('aria-pressed'),'true');
   await screenshot('00-三图备战选择云脊水库');
   await p.locator('#go').click();await p.waitForFunction(()=>document.body.dataset.activeMap==='ridge-reservoir'&&!document.querySelector('#hud').hidden,{},{timeout:90000,polling:90});
   const altitude=()=>p.locator('#lap').textContent();const h=Number((await altitude()).match(/高度 (\d+)/)[1]);
   await p.keyboard.down('ArrowUp');await p.waitForFunction(h=>(Number((document.querySelector('#lap').textContent.match(/高度 (\d+)/)||[])[1])||0)>h+2,h,{timeout:23000,polling:85});
   await p.keyboard.up('ArrowUp');await p.locator('#pause').click();await p.locator('#resultBack').waitFor({state:'visible',timeout:13000});
   await p.locator('#resultBack').click();await p.locator('#map-tidal-port').click();await p.locator('#go').click();
   await p.waitForFunction(()=>document.body.dataset.activeMap==='tidal-port'&&!document.querySelector('#hud').hidden,{},{timeout:80000,polling:90});
   A.match(await p.locator('#tidal-clock').innerText(),/行动限时 6[0-5]/);
   A.deepEqual(net,[]);A.deepEqual(errors,[]);
   console.log('PASS: ordinary no-hash offline, 720p three map selector, actual ArrowUp increases flight height, pause and switch from Ridge to Tidal in one canvas.');
   await c.close();return
  }
  const state=()=>p.evaluate(()=>relayMapState());
  const pilot=(n,opts)=>p.evaluate(([n,opts])=>relayScenarioPilot(n,opts),[n,opts]);
  const tick=(n,opts=null,draw=false)=>p.evaluate(([n,o,d])=>relayScenarioTicks(n,o,d),[n,opts,draw]);
  const tap=async(k)=>{await p.keyboard.down(k);await p.evaluate(()=>mapFrame(16.7));await p.keyboard.up(k);await p.evaluate(()=>mapFrame(16.7))};
  const capture=async(name,expected)=>{
   const s=await tick(0,null,true);A.ok(s.runtime.draws>0);if(expected)A.equal(s.runtime.phase,expected);
   marks.push({name,active:s.active,state:s.runtime,worlds:s.worlds});
   console.log('FRAME',name,s.active,s.runtime.phase,s.runtime.draws,s.runtime.cargo?.id);await screenshot(name);
   return s
  };
  const enter=async map=>{
   await p.locator('#map-'+map).click();await p.locator('#go').click();
   await p.waitForFunction(map=>relayMapState().active===map&&(!relayMapState().loading),map,{timeout:90000,polling:65});
   return state()
  };
  const closeResult=async(selector='#resultCollection')=>{
   await p.locator(selector).click();await p.evaluate(()=>mapFrame(18));return state()
  };
  let s=await state();A.equal(s.profile.stats.wins,1);A.equal(s.profile.collection.discovered,1);A.equal(s.profile.balance,0);
  await p.locator('#map-ridge-reservoir').focus();await tap('Enter');
  A.equal((await state()).lobby.map,'ridge-reservoir');A.equal(await p.evaluate(()=>document.activeElement.id),'map-ridge-reservoir');
  await p.locator('#assistHelp').click();A.match(await p.locator('#assist-sea-keys').innerText(),/82 秒/);await tap('Escape');
  s=await enter('ridge-reservoir');A.equal(s.run.targetId,'obsidian_core');A.equal(s.runtime.engine,'0.21.0');A.equal(s.runtime.paint['air-A'],'air-indigotide');
  await p.locator('#audio').click();await p.waitForFunction(()=>relayMapState().audio.state==='running',{},{timeout:10000,polling:80});
  await p.keyboard.down('ArrowUp');s=await tick(50);await p.keyboard.up('ArrowUp');A.ok(s.runtime.height>.4,'up is passed through the session adapter');
  await tap('p');const pauseAt=(await state()).runtime.t;
  s=await tick(150,{gas:true});A.equal(s.runtime.t,pauseAt);A.equal(s.audio.type,null);await tap('Escape');
  s=await tick(10200,{});A.equal(s.settled.reason,'ridge-timeout');A.equal(s.settled.timeMs,82000);A.equal(s.profile.balance,0);A.equal(s.profile.collection.discovered,1);
  const failed=s.run.id;await p.locator('#resultAction').click();s=await state();A.notEqual(s.run.id,failed);A.equal(s.run.targetId,'obsidian_core');A.equal(s.run.isRetry,true);
  await tap('Digit1');s=await pilot(430,{marks:true,land:1});await capture('01-云脊爬升信标','air');
  await pilot(7200,{marks:true,land:1,until:'land'});s=await pilot(710,{marks:true,land:1,brake:true});
  A.equal(s.runtime.land,'switchback');await capture('02-云脊回头弯减速','land');
  s=await pilot(7800,{marks:true,land:1,brake:true,until:'dock'});A.equal(s.runtime.stage,'dock');
  await tap('Digit2');await tick(295,{});await capture('03-云脊坡道换艇','dock');
  s=await pilot(1200,{marks:true,land:1,until:'sea'});A.equal(s.runtime.stage,'sea');
  s=await pilot(1000,{marks:true,land:1});A.equal(s.runtime.sea,'rapid');
  A.ok(Math.abs(s.runtime.wind.along)>.5);await capture('04-云脊顺流拦截','sea');
  s=await pilot(7000,{marks:true,land:1});A.equal(s.runtime.tagged,true);A.equal(s.runtime.stage,'won');
  A.equal(s.settled.locationId,'sea:ridge-rapid');A.equal(s.settled.points,100);A.equal(s.profile.collection.discovered,2);
  for(const id of ['apron','land','dock','sea','won'])A.equal(s.runtime.events.filter(e=>e.id===id).length,1,id);
  const ridge=await capture('05-云脊任务结算','won'),hash=ridge.runtime.cargo.sha256;
  await tick(400);A.equal((await state()).profile.balance,100);
  s=await closeResult();A.deepEqual(s.worlds,[1,1]);A.equal(s.audio.type,null);
  const exhibit=await p.evaluate(()=>relayMetrics().objects.vault);A.equal(exhibit.id,'obsidian_core');A.equal(exhibit.sha256,hash);
  await p.locator('#deck-tabs [data-tab=brief]').click();
  s=await enter('tidal-port');A.equal(s.run.targetId,'star_chart');A.deepEqual(s.worlds,[2,1]);
  await tap('Digit2');s=await pilot(6000,{signal:true,land:2,until:'dock'});
  A.equal(s.runtime.stage,'dock');await tap('Digit1');s=await pilot(9300,{signal:true,land:2});
  A.equal(s.settled.locationId,'sea:tidal-inner');A.equal(s.settled.points,100);A.equal(s.profile.balance,200);
  const tidal=await capture('06-切入货港并追回下一件','won');s=await closeResult();
  A.deepEqual(s.worlds,[2,2]);A.equal(s.audio.type,null);await p.locator('#deck-tabs [data-tab=brief]').click();
  s=await enter('islands');A.equal(s.run.targetId,'bridge_plaque');
  const until=(formula,n)=>p.evaluate(([str,n])=>{
   const done=Function('m','return '+str);let m=relayMetrics();
   for(let i=0;i<n&&!done(m);i++){mapFrame();m=relayMetrics()}
   if(!done(m))throw Error('Not reached '+str+':'+m.stage);return m;
  },[formula,n]);
  await p.keyboard.down('w');await p.keyboard.down('f');await until("m.stage==='landing'",200);
  await p.keyboard.up('f');await p.keyboard.up('w');
  await until('m.transfer.exit?.ready===true',250);await tap('Digit2');await tap('e');await until("m.stage==='land'",120);
  await p.keyboard.down('w');await p.keyboard.down('f');const original=await until("m.stage==='won'",1500);
  await p.keyboard.up('f');await p.keyboard.up('w');
  A.equal(original.reason,'land-recovery');A.equal(original.settled.points,100);A.equal(original.progress.balance,300);
  A.ok(original.parking||original.stage==='won');
  await closeResult();await p.locator('#deck-tabs [data-tab=brief]').click();
  s=await enter('ridge-reservoir');A.equal(s.run.targetId,'fog_beacon');A.ok(s.runtime.t<.21);A.deepEqual(s.worlds,[3,2]);
  await tap('p');s=await closeResult('#resultBack');A.deepEqual(s.worlds,[3,3]);A.equal(s.audio.type,null);A.equal(s.profile.collection.discovered,4);
  await p.locator('#deck-tabs [data-tab=save]').click();
  const get=p.waitForEvent('download',{timeout:18000});await p.locator('#exportSave').click();
  const dl=await get,file=F.readFileSync(await dl.path(),'utf8'),ledger=JSON.parse(file);
  A.equal(ledger.version,5);A.equal(ledger.runs.length,5);A.equal(ledger.runs.filter(x=>x.outcome==='won').length,4);
  const fresh=await make();await fresh.p.locator('#deck-tabs [data-tab=save]').click();
  for(let i=0;i<2;i++){
   await fresh.p.locator('#import-file').setInputFiles({name:'三图联航.json',mimeType:'application/json',buffer:Buffer.from(file)});
   await fresh.p.locator('#confirmImport').click();
  }
  const imported=await fresh.p.evaluate(()=>relayMapState().profile);
  A.equal(imported.balance,300);A.equal(imported.stats.runs,5);A.equal(imported.collection.discovered,4);A.equal(imported.preferredLand,2);A.equal(imported.equipped['air-A'],'air-indigotide');
  A.ok(imported.collection.items.filter(i=>i.owned).every(i=>i.count===1));A.deepEqual(net,[]);A.deepEqual(errors,[]);
  if(report)F.writeFileSync(report,JSON.stringify({ridge,tidal,original,ledger,imported,marks,disposed:s.worlds,noHttp:net.length,noErrors:errors.length,browser:b.version()},null,2));
  console.log('PASS: three map wins in one authority, V3/V4, Ridge 82s retry and rapid water, existing Tidal lock and islands land rules, 300 points once, four different specimens with legacy, all three worlds released, real file import twice, zero HTTP/JS errors.');
  await fresh.c.close();await c.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
