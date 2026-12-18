const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(P.resolve(__dirname,'../群岛追缉-五图联航.html')).href+'#qa';
const shots=process.env.SHOTS,report=process.env.REPORT;
const old={kind:'archipelago-pursuit.progress',version:2,runs:[{id:'old-real-r12',outcome:'won',reason:'land-recovery',timeMs:24400}],preferredLand:2,
 purchased:['air-indigotide'],equipped:{'air-A':'air-indigotide','road-moto':null,'pickup-v04':null,'water-ski':null},
 rotation:{pool:1,draws:0,seed:null,lastTargetId:null,remaining:[]}};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const net=[],errs=[],data={frames:[],browser:b.version()};
 try{
  async function page(seed){
   const c=await b.newContext({offline:true,viewport:{width:1280,height:720},acceptDownloads:true,reducedMotion:'reduce'});const p=await c.newPage();
   p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
   p.on('pageerror',e=>{errs.push(String(e));console.log('PAGE',String(e))});p.on('console',e=>{if(e.type()==='error'){errs.push(e.text());console.log('CONSOLE',e.text())}});
   await p.addInitScript(({seed,old})=>{
    if(seed&&!localStorage.getItem('archipelago.progress'))localStorage.setItem('archipelago.progress',JSON.stringify(old));
    window.__skipRelayRaster=true;
    let now=0,queue=[],id=0;
    window.requestAnimationFrame=fn=>{queue.push([++id,fn]);return id}
    window.cancelAnimationFrame=i=>{queue=queue.filter(a=>a[0]!==i)}
    window.virtualButton=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
    window.tickMap=(ms=100)=>{if(!now)now=performance.now();now+=ms;const q=queue;queue=[];for(const [,f] of q)f(now)}
   },{seed,old});
   await p.goto(url,{waitUntil:'load',timeout:110000});await p.locator('#go').waitFor({state:'visible',timeout:110000});await p.waitForFunction(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert,{},{timeout:110000,polling:80});
   return {c,p}
  }
  const {c,p}=await page(true);
  const state=()=>p.evaluate(()=>relayMapState());
  const native=async(code)=>{await p.keyboard.down(code);await p.evaluate(()=>tickMap(16.7));await p.keyboard.up(code);await p.evaluate(()=>tickMap(16.7));return state()};
  const simulate=(n,over=null,draw=false)=>p.evaluate(([n,over,draw])=>relayPortTicks(n,over,draw),[n,over,draw]);
  const pilot=(n,over)=>p.evaluate(([n,over])=>relayPortPilot(n,over),[n,over]);
  const frame=async(name,assertion)=>{
   const s=await simulate(0,null,true);A.ok(s.port.draws>0);assertion?.(s);
   data.frames.push({name,port:s.port,worlds:s.worlds,raster:s.raster});
   console.log('FRAME',name,s.port.phase,s.port.s,s.port.draws,s.port.cargo?.id,s.port.strikes);
   if(shots){F.mkdirSync(shots,{recursive:true});try{await p.screenshot({path:P.join(shots,name+'.jpg'),quality:88,timeout:24000})}catch(e){console.log('Optional screenshot timed out',name,e.message)}}
   return s
  };
  let s=await state();A.equal(s.profile.stats.wins,1);A.equal(s.profile.collection.discovered,0);A.equal(s.profile.preferredLand,2);A.equal(s.profile.balance,0);
  const target=s.lobby.plannedTarget;
  await p.locator('#map-tidal-port').focus();await native('Enter');
  s=await state();A.equal(s.lobby.map,'tidal-port');A.equal(s.lobby.plannedTarget,target);A.equal(await p.evaluate(()=>document.activeElement.id),'map-tidal-port');
  await p.locator('#assistHelp').click();A.match(await p.locator('#assist-sea-keys').innerText(),/65 秒/);await native('Escape');
  await p.locator('#go').click();await p.waitForFunction(()=>relayMapState().active==='tidal-port',{},{timeout:70000,polling:60});
  s=await frame('01-潮汐货港空中进场',a=>A.equal(a.port.phase,'air'));
  A.equal(s.run.targetId,target);A.equal(s.port.engine,'0.21.0');A.equal(s.port.paint['air-A'],'air-indigotide');
  await p.locator('#audio').click();await p.waitForFunction(()=>relayMapState().audio.state==='running',{},{timeout:10000,polling:50});
  await p.keyboard.down('w');await p.evaluate(()=>tickMap(90));await p.keyboard.up('w');
  s=await state();A.ok(s.port.t>0);const before=s.port.t;const thrust=s.port.v;
  await native('p');s=await simulate(800,{gas:true});A.equal(s.port.view,'paused');A.ok(s.port.t<before+.24);
  A.equal(s.audio.type,null);await native('Escape');s=await simulate(4,{gas:true});A.ok(s.port.v>thrust-.15);
  await p.locator('#weatherToggle').click();A.match(await p.locator('#weatherToggle').innerText(),/海雾/);
  s=await simulate(8100);A.equal(s.port.stage,'lost');A.equal(s.settled.reason,'tidal-timeout');A.equal(s.settled.timeMs,65000);A.equal(s.profile.balance,0);A.equal(s.profile.collection.discovered,0);
  const loss=s.run.id;
  await p.locator('#resultAction').click();s=await state();A.notEqual(s.run.id,loss);A.equal(s.run.targetId,target);A.equal(s.run.isRetry,true);A.equal(s.port.t,0);
  await native('1');s=await pilot(5000,{signal:true,land:1,avoid:false,stopAtHit:true});
  A.equal(s.port.phase,'land');A.equal(s.port.land,'yard');A.equal(s.port.strikes,1);A.equal(s.port.hit,'jumbo-A');
  await frame('02-货柜正撞与物理止停');
  s=await pilot(6000,{signal:true,land:1,until:'dock'});A.equal(s.port.phase,'dock');A.equal(s.port.strikes,1);
  await simulate(300,{});await frame('03-B2码头自动换艇');await native('1');
  s=await pilot(1200,{signal:true,land:1,until:'sea'});A.equal(s.port.phase,'sea');
  s=await pilot(1200,{signal:true,land:1,stopAtHit:false,until:'won'}); // move through gate before a tagged ending
  if(s.port.view==='run')await frame('04-过潮门后海上截获');
  s=await pilot(6000,{signal:true,land:1});A.equal(s.port.stage,'won');A.equal(s.port.sea,'lock');A.equal(s.port.tagged,true);
  A.equal(s.settled.locationId,'sea:tidal-inner');A.equal(s.settled.points,100);A.equal(s.profile.collection.discovered,1);
  s=await frame('05-潮汐货港胜利结算');const cargoHash=s.port.cargo.sha256;
  for(const event of ['apron','land','dock','sea','won'])A.equal(s.port.events.filter(x=>x.id===event).length,1,event);
  A.equal(s.port.events.filter(x=>x.id==='impact').length,1);
  data.port=s;await simulate(500);A.equal((await state()).profile.balance,100);
  await p.locator('#resultCollection').click();await p.evaluate(()=>tickMap());
  s=await state();A.deepEqual(s.worlds,[1,1]);A.equal(s.active,'islands');A.equal(s.audio.type,null);
  const exhibit=await p.evaluate(()=>relayMetrics().objects.vault);
  A.equal(exhibit.id,target);A.equal(exhibit.sha256,cargoHash);A.equal(exhibit.mode,'owned');
  await p.locator('#deck-tabs [data-tab=brief]').click();const other=(await state()).lobby.plannedTarget;
  A.notEqual(other,target);await p.locator('#map-islands').click();await p.locator('#go').click();
  const legacy=()=>p.evaluate(()=>relayMetrics());
  const until=(formula,n)=>p.evaluate(([formula,n])=>{
   const pass=Function('m','return '+formula);let m=relayMetrics();
   for(let i=0;i<n&&!pass(m);i++){tickMap();m=relayMetrics()}if(!pass(m))throw Error('Not reached: '+formula+' '+m.stage);return m;
  },[formula,n]);
  await p.keyboard.down('w');await p.keyboard.down('f');await until("m.stage==='landing'",200);await p.keyboard.up('f');await p.keyboard.up('w');
  await until('m.transfer.exit?.ready===true',240);await native('Digit1');await native('e');await until("m.stage==='land'",110);
  await p.keyboard.down('w');await until('m.dockReady',6000);await p.keyboard.up('w');await until('m.enemyAtDock',6000);await native('e');await until("m.stage==='sea'",150);
  const sea=await legacy();A.ok(sea.seaTicks<20);const sshot=await p.evaluate(()=>{__skipRelayRaster=false;tickMap(16.7);__skipRelayRaster=true;return relayMetrics()})
  A.ok(sshot.drawCalls>0);if(shots)try{await p.screenshot({path:P.join(shots,'06-同入口重返原三岛外湾.jpg'),quality:88,timeout:25000})}catch(e){console.log(e.message)}
  await until("m.stage==='lost'",1350);A.equal((await legacy()).seaTicks,7200);
  s=await state();A.equal(s.settled.targetId,other);A.equal(s.profile.balance,100);A.equal(s.profile.collection.discovered,1);
  await p.locator('#resultAction').click();await p.evaluate(()=>tickMap(16.7));
  s=await state();A.equal(s.run.targetId,other);A.equal(s.run.isRetry,true);
  const recovered=await p.evaluate(()=>{
   for(let f=0;f<1250;f++){
    const m=relayMetrics(),p=m.player,e=m.enemy;
    if(m.stage!=='sea')return m;
    const dx=e.x-p.x,dz=e.z-p.z,th=Math.atan2(dx,dz),err=Math.atan2(Math.sin(th-p.h),Math.cos(th-p.h)),near=Math.hypot(dx,dz);
    virtualButton('KeyA',err>.09);virtualButton('KeyD',err<-.09);
    virtualButton('KeyS',Math.abs(err)>1.08||(e.hp===0&&near>.4&&near<.9&&p.speed>1.15));
    virtualButton('KeyW',Math.abs(err)<=1.08);virtualButton('KeyF',true);tickMap()
   }
   return relayMetrics()
  });
  A.equal(recovered.stage,'won');A.equal(recovered.reason,'sea-recovery');
  s=await state();A.equal(s.settled.locationId,'sea:outer-bay');A.equal(s.profile.balance,200);A.equal(s.profile.collection.discovered,2);
  await p.locator('#resultCollection').click();await p.evaluate(()=>tickMap());
  const both=await p.evaluate(()=>relayMetrics().objects.vault);
  A.equal(both.id,other);A.notEqual(both.sha256,cargoHash);A.equal(both.mode,'owned');
  await p.locator('#deck-tabs [data-tab=save]').click();
  const dl=p.waitForEvent('download',{timeout:16000});await p.locator('#exportSave').click();const r=await dl,text=F.readFileSync(await r.path(),'utf8');
  const archived=JSON.parse(text);A.equal(archived.version,5);A.equal(archived.runs.length,5);A.equal(archived.runs.filter(x=>x.locationId==='sea:tidal-inner').length,1);
  const fresh=await page(false);await fresh.p.locator('#deck-tabs [data-tab=save]').click();
  for(let i=0;i<2;i++){await fresh.p.locator('#import-file').setInputFiles({name:'双地图进度.json',mimeType:'application/json',buffer:Buffer.from(text)});await fresh.p.locator('#confirmImport').click()}
  const imported=await fresh.p.evaluate(()=>relayMapState().profile);
  A.equal(imported.balance,200);A.equal(imported.collection.discovered,2);
  A.deepEqual(new Set(imported.collection.items.filter(x=>x.owned&&x.count===1).map(x=>x.id)),new Set([target,other]));
  A.equal(imported.equipped['air-A'],'air-indigotide');A.equal(imported.preferredLand,2);
  A.deepEqual(net,[]);A.deepEqual(errs,[]);
  data.islands={start:sea,recovered};data.ledger=archived;data.imported=imported;
  if(report)F.writeFileSync(report,JSON.stringify(data,null,2));
  console.log('PASS: one HTML/canvas shared: V2 to V4, tidal timeout/retry, Rapier impact and lock win/unique award, islands air+land+sea/120s retry/win, cross-map unique target, no stale active world, real export/import twice, zero HTTP/JS errors.',{target,other,worlds:s.worlds});
  await fresh.c.close();await c.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
