const {chromium}=require('playwright'),A=require('node:assert/strict'),F=require('node:fs'),P=require('node:path'),{pathToFileURL}=require('node:url');
const file=pathToFileURL(P.join(__dirname,'../群岛追缉-寻宝收藏.html')).href;
const older=F.readFileSync(P.join(__dirname,'treasure-assets/qa-r10-save.json'),'utf8');
const SHOTS=process.env.SHOTS,logicOnly=process.env.NO_RASTER==='1',raw=[];
const QA=()=>{let queue=[],t=0,i=0;
 window.requestAnimationFrame=f=>{queue.push([++i,f]);return i};
 window.cancelAnimationFrame=k=>queue=queue.filter(x=>x[0]!==k);
 window.rollFrame=(ms=100)=>{if(!t)t=performance.now();t+=ms;const q=queue;queue=[];for(const [,f] of q)f(t)};
 window.virtualButton=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
 window.__skipRelayRaster=true;
};
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],network=[];
 try{
  const make=async(seed=false)=>{
   const c=await b.newContext({offline:true,acceptDownloads:true,viewport:{width:960,height:640},reducedMotion:'reduce'});
   await c.addInitScript(QA);
   await c.addInitScript(raw=>{
    if(raw&&!localStorage.getItem('archipelago.progress'))localStorage.setItem('archipelago.progress',raw);
    if(!localStorage.getItem('archipelago.comfort.v1'))localStorage.setItem('archipelago.comfort.v1',JSON.stringify({version:1,reduce:true,sound:false,guide:false,quality:'standard'}))
   },seed?older:null);
   const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
   p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
   return {c,p}
  };
  const loaded=p=>p.waitForFunction(()=>document.getElementById('err')?.hidden===false||(window.relayMetrics?.().stage==='ready'&&document.getElementById('load').hidden),{},{polling:60,timeout:130000});
  const open=async p=>{await p.goto(file+'#qa',{waitUntil:'load',timeout:130000});await loaded(p);A.equal(await p.locator('#err').isVisible(),false,await p.locator('#err').textContent());console.log('READY: actual offline game scene and all treasure models');};
  const state=p=>p.evaluate(()=>relayMetrics());
  const step=(p,n=1)=>p.evaluate(n=>{for(let i=0;i<n;i++)rollFrame()},n);
  const held=(p,code,on)=>p.evaluate(([code,on])=>virtualButton(code,on),[code,on]);
  const press=async(p,code)=>{await p.keyboard.down(code);await step(p);await p.keyboard.up(code);await step(p)};
  const go=(p,formula,n=9000)=>p.evaluate(([formula,n])=>{
   const pass=Function('m','return '+formula);
   let m=relayMetrics(),i=0;
   while(!pass(m)&&i++<n){rollFrame();m=relayMetrics()}
   if(!pass(m))throw Error(formula+' not reached at '+i+', '+JSON.stringify(m));
   return m
  },[formula,n]);
  const shot=async(p,tag,field,saveImage=true)=>{
   const m=await p.evaluate(skip=>{__skipRelayRaster=skip;rollFrame(16.7);__skipRelayRaster=true;return relayMetrics()},logicOnly);
   if(!logicOnly)A.ok(m.drawCalls>0&&m.raster>0);
   if(field){A.ok(m.objects[field].visible);A.ok(m.objects[field].meshes>0);A.match(m.objects[field].sha256,/^[a-f0-9]{64}$/)}
   const row={label:tag,mode:m.stage,carrier:m.objects.cargo,vault:m.objects.vault,counts:m.progress.collection,raster:m.raster,draws:m.drawCalls};
   raw.push(row);console.log('FRAME:',tag,field?m.objects[field].id:'',m.drawCalls);
   if(SHOTS&&saveImage&&!logicOnly)try{F.mkdirSync(SHOTS,{recursive:true});await p.screenshot({path:P.join(SHOTS,tag+'.jpg'),quality:91,type:'jpeg',timeout:24500})}catch(e){console.log('OPTIONAL screenshot:',e.message)}
   return m
  };
  const importText=async(p,text,name)=>{
   await p.locator('#deck-tabs [data-tab=save]').click();
   await p.locator('#import-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(text)});
   await p.locator('#confirmImport').click();await step(p);
   A.match(await p.locator('#deck-notice').textContent(),/进度已合并/)
  };
  const {p,c}=await make(true);await open(p);
  let m=await state(p),preview=m.lobbies.plannedTarget;
  A.equal(m.progress.stats.wins,1);A.equal(m.progress.collection.discovered,0);A.equal(m.progress.balance,0);
  A.equal(m.progress.preferredLand,2);A.equal(m.progress.equipped['air-A'],'air-indigotide');
  A.equal(await p.locator('#hunt-brief').getAttribute('data-target'),preview);
  await p.locator('#inspect-hunt').click();await step(p);m=await shot(p,'01-备战查看当局实物','vault');
  A.equal(m.objects.vault.id,preview);A.equal(m.objects.vault.mode,'preview');
  const hash=m.objects.vault.sha256;
  await p.locator('#go').click();await step(p);m=await state(p);
  A.equal(m.stage,'air');A.equal(m.run.targetId,preview);A.equal(m.objects.cargo.stage,'enemy-air');A.equal(m.objects.cargo.sha256,hash);
  await shot(p,'核查-敌机载货实际绘制','cargo',false);
  const first=m.run.id;
  await p.keyboard.down('KeyW');await p.keyboard.down('KeyF');
  await go(p,"m.stage==='landing'",180);await p.keyboard.up('KeyF');await p.keyboard.up('KeyW');
  await go(p,'m.transfer.exit?.ready===true',225);
  await press(p,'Digit1');await press(p,'KeyE');await go(p,"m.stage==='land'",95);
  await held(p,'KeyW',true);
  await go(p,"m.player.road===m.enemy.road&&m.enemy.cursor>m.player.cursor+.20&&m.gap<46",2800);
  m=await shot(p,'02-敌方皮卡确实承载这件实物','cargo');
  A.equal(m.objects.cargo.stage,'enemy-truck');A.equal(m.objects.cargo.sha256,hash);
  await go(p,'m.dockReady',5200);await held(p,'KeyW',false);await go(p,'m.enemyAtDock',6000);
  await press(p,'KeyE');await go(p,"m.stage==='sea'",125);m=await state(p);
  A.equal(m.seaTicks<=12,true);A.equal(m.objects.cargo.stage,'enemy-boat');A.equal(m.objects.cargo.sha256,hash);
  await shot(p,'核查-外湾敌艇载货实际绘制','cargo',false);
  await press(p,'KeyP');const still=(await state(p)).seaTicks;await step(p,100);A.equal((await state(p)).seaTicks,still);await press(p,'Escape');
  m=await go(p,"m.stage==='lost'",1350);A.equal(m.seaTicks,7200);A.equal(m.reason,'fuel');
  A.equal(m.settled.targetId,preview);A.equal(m.progress.collection.discovered,0);A.equal(m.settled.points,0);
  A.equal(await p.locator('#resultCollection').isVisible(),false);
  await p.locator('#resultAction').click();await step(p);m=await state(p);
  A.notEqual(m.run.id,first);A.equal(m.run.targetId,preview);A.equal(m.run.isRetry,true);A.equal(m.progress.collection.discovered,0);
  A.equal(m.objects.cargo.sha256,hash);
  console.log('PASS: ordinary controls in accelerated replay; selected live GLB preview is identical to plane, truck and boat cargo. 120 real game seconds, loss not collected and retry same item.');
  m=await p.evaluate(()=>{
   for(let i=0;i<1195;i++){
    const m=relayMetrics(),p=m.player,e=m.enemy;
    if(m.stage!=='sea')return m;
    const dx=e.x-p.x,dz=e.z-p.z,desired=Math.atan2(dx,dz),err=Math.atan2(Math.sin(desired-p.h),Math.cos(desired-p.h)),near=Math.hypot(dx,dz);
    virtualButton('KeyA',err>.09);virtualButton('KeyD',err<-.09);
    virtualButton('KeyS',Math.abs(err)>1.08||(e.hp===0&&near>.4&&near<.9&&p.speed>1.15));
    virtualButton('KeyW',Math.abs(err)<=1.08);virtualButton('KeyF',true);rollFrame()
   }
   return relayMetrics()
  });
  A.equal(m.stage,'won');A.equal(m.reason,'sea-recovery');A.equal(m.progress.balance,100);
  A.equal(m.settled.targetId,preview);A.equal(m.settled.locationId,'sea:outer-bay');A.equal(m.settled.discovery,'first');
  A.equal(m.progress.collection.discovered,1);A.equal(m.progress.collection.items.find(x=>x.id===preview).count,1);
  A.equal(m.objects.cargo.stage,'player-recovered');A.equal(m.objects.cargo.sha256,hash);
  await step(p,270);A.equal((await state(p)).progress.balance,100);
  await p.locator('#resultCollection').click();await step(p);
  m=await shot(p,'03-胜利后收藏室陈列同一件','vault');
  A.equal(m.objects.vault.id,preview);A.equal(m.objects.vault.mode,'owned');A.equal(m.objects.vault.sha256,hash);
  const locked=m.progress.collection.items.find(x=>!x.owned);
  await p.locator('#treasure-'+locked.id).click();await step(p);A.equal((await state(p)).objects.vault.visible,false);
  await p.locator('#treasure-'+preview).click();await step(p);A.equal((await state(p)).objects.vault.sha256,hash);
  await p.locator('#deck-tabs [data-tab=brief]').click();const next=(await state(p)).lobbies.plannedTarget;
  A.notEqual(next,preview);await p.locator('#go').click();await step(p);
  m=await state(p);A.equal(m.run.targetId,next);A.notEqual(m.objects.cargo.sha256,hash);
  await p.keyboard.down('KeyW');await p.keyboard.down('KeyF');
  await go(p,"m.stage==='landing'",190);await p.keyboard.up('KeyF');await p.keyboard.up('KeyW');
  await go(p,'m.transfer.exit?.ready===true',235);await press(p,'Digit2');await press(p,'KeyE');await go(p,"m.stage==='land'",100);
  await held(p,'KeyW',true);await held(p,'KeyF',true);await go(p,"m.stage==='won'",1400);
  m=await state(p);A.equal(m.reason,'land-recovery');A.match(m.settled.locationId,/^land:/);A.equal(m.progress.balance,200);
  A.equal(m.progress.collection.discovered,2);A.equal(m.progress.stats.wins,3);
  await p.locator('#resultCollection').click();await step(p);m=await shot(p,'04-下一局追回的是另一件实物','vault');
  A.equal(m.objects.vault.id,next);A.notEqual(m.objects.vault.sha256,hash);
  const saved=await p.evaluate(()=>localStorage.getItem('archipelago.progress'));
  const fileOrder=m.progress.collection.items.filter(x=>x.owned).map(x=>[x.id,x.count]);
  await importText(p,saved,'same-catalog-1.json');await importText(p,saved,'same-catalog-2.json');
  m=await state(p);
  A.deepEqual(m.progress.collection.items.filter(x=>x.owned).map(x=>[x.id,x.count]),fileOrder);
  A.equal(m.progress.balance,200);
  await importText(p,older,'old-r10-profile.json');A.equal((await state(p)).progress.collection.discovered,2);
  await p.reload({waitUntil:'load',timeout:130000});await loaded(p);
  m=await state(p);A.equal(m.progress.collection.discovered,2);A.equal(m.progress.balance,200);
  A.equal(m.progress.equipped['air-A'],'air-indigotide');A.notEqual(m.lobbies.plannedTarget,next);
  await p.locator('#deck-tabs [data-tab=save]').click();
  const dl=p.waitForEvent('download',{timeout:19000});await p.locator('#exportSave').click();
  const download=await dl,contents=F.readFileSync(await download.path(),'utf8');
  const imported=await make(false);await open(imported.p);A.equal((await state(imported.p)).progress.collection.discovered,0);
  await importText(imported.p,contents,'exported-catalog.json');await importText(imported.p,contents,'idempotent-catalog.json');
  const restored=(await state(imported.p)).progress;
  A.deepEqual(restored.collection.items.filter(x=>x.owned).map(x=>[x.id,x.count]),fileOrder);A.equal(restored.balance,200);
  A.equal(restored.equipped['air-A'],'air-indigotide');A.equal(restored.preferredLand,2);
  A.deepEqual(network,[]);A.deepEqual(errors,[]);
  if(process.env.RAW)F.writeFileSync(process.env.RAW,JSON.stringify({hash,firstTarget:preview,secondTarget:next,browser:b.version(),raw},null,2));
  console.log('PASS: two fresh flights have different mesh hashes; timed-out sea retry preserves original; sea and land wins collect exactly once each; reopened and real file export/import restore exactly two unique collectibles and 200 points. V1 progression retained, no HTTP/page errors.',{preview,next,fileOrder});
  await imported.c.close();await c.close();
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
