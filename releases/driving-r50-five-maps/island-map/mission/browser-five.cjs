const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs');
const {pathToFileURL}=require('node:url');
const APP=pathToFileURL(P.resolve(__dirname,'../群岛追缉-五图联航.html')).href;
const OUT=process.env.SHOTS,REPORT=process.env.REPORT,NATIVE=process.argv.includes('ordinary');
const maps=['islands','tidal-port','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'];
const fixture={kind:'archipelago-pursuit.progress',version:4,runs:[{id:'older-r14',outcome:'won',reason:'sea-recovery',timeMs:63900,targetId:'tide_compass',locationId:'sea:ridge-quiet'}],
 purchased:['air-indigotide'],equipped:{'air-A':'air-indigotide','road-moto':null,'pickup-v04':null,'water-ski':null},preferredLand:2,
 rotation:{pool:1,draws:1,seed:5,lastTargetId:'tide_compass',remaining:['star_chart','bridge_plaque','obsidian_core','fog_beacon','coral_casket']}};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],network=[],samples=[],metrics=[],layouts=[];
 try{
  async function make(seed=false){
   const c=await b.newContext({offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce',acceptDownloads:true}),p=await c.newPage();
   p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
   p.on('pageerror',e=>{errors.push(String(e));console.log('PAGE',String(e))});
   p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log('CONSOLE',e.text())}});
   if(!NATIVE)await p.addInitScript(({seed,fixture})=>{
    if(seed&&!localStorage.getItem('archipelago.progress'))localStorage.setItem('archipelago.progress',JSON.stringify(fixture));
    window.__skipRelayRaster=true;let now=0,q=[],id=0;
    window.requestAnimationFrame=fn=>{q.push([++id,fn]);return id};window.cancelAnimationFrame=i=>q=q.filter(a=>a[0]!==i);
    window.gameFrame=(ms=100)=>{if(!now)now=performance.now();now+=ms;const set=q;q=[];for(const [,f] of set)f(now)};
    window.virtualButton=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
   },{seed,fixture});
   await p.goto(APP+(NATIVE?'':'#qa'),{waitUntil:'load',timeout:130000});
   await p.waitForFunction(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert,{},{timeout:130000,polling:80});
   return {p,c}
  }
  const {p,c}=await make(!NATIVE);
  async function shot(name,page=p,grab=true){
   if(!OUT||!grab)return;F.mkdirSync(OUT,{recursive:true});
   try{await page.screenshot({path:P.join(OUT,name+'.jpg'),quality:89,timeout:28000})}catch(e){console.log('Optional screen timeout',name,String(e).slice(0,120))}
  }
  async function measure(w,h){
   await p.setViewportSize({width:w,height:h});
   const row=await p.evaluate(()=>{
    const arr=[...document.querySelectorAll('#map-pick button,#go')],r=arr.map(n=>{const q=n.getBoundingClientRect();return {id:n.id,x:q.x,y:q.y,w:q.width,h:q.height}});
    const bad=r.filter(v=>v.x<0||v.y<0||v.x+v.w>innerWidth+.1||v.y+v.h>innerHeight+.1);
    const overlaps=r.flatMap((a,i)=>r.slice(i+1).filter(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1).map(b=>[a.id,b.id]));
    const textOverflow=arr.filter(n=>n.id!=='go'&&n.scrollWidth>n.clientWidth+3).map(n=>n.id);
    return {w:innerWidth,h:innerHeight,items:r,bad,overlaps,textOverflow,canvas:document.querySelector('#view').width};
   });
   A.equal(row.items.length,6);A.deepEqual(row.bad,[],JSON.stringify(row));A.deepEqual(row.overlaps,[],JSON.stringify(row));A.deepEqual(row.textOverflow,[],JSON.stringify(row));layouts.push(row);
  }
  if(NATIVE){
   A.equal(await p.evaluate(()=>typeof relayMapState),'undefined');
   for(const [w,h] of [[1280,720],[1920,1080],[3440,1440]])await measure(w,h);
   await p.setViewportSize({width:1280,height:720});
   await p.locator('#map-islands').focus();await p.keyboard.press('End');
   A.equal(await p.evaluate(()=>document.activeElement.id),'map-polar-lantern-bay');await p.keyboard.press('Enter');
   A.equal(await p.locator('#map-polar-lantern-bay').getAttribute('aria-pressed'),'true');
   await shot('00-五图共用备战选择');
   await p.locator('#go').click();
   await p.waitForFunction(()=>document.body.dataset.activeMap==='polar-lantern-bay'&&!document.querySelector('#hud').hidden,{},{timeout:100000,polling:85});
   A.match(await p.locator('#weatherToggle').innerText(),/常亮/);
   await p.keyboard.down('w');
   await p.waitForFunction(()=>parseInt(document.querySelector('#velocity').textContent)>80,undefined,{timeout:25000,polling:90});
   await p.keyboard.up('w');await p.locator('#pause').click();await p.locator('#resultBack').click();
   await p.locator('#map-white-reef-lagoon').click();await p.locator('#go').click();
   await p.waitForFunction(()=>document.body.dataset.activeMap==='white-reef-lagoon'&&!document.querySelector('#hud').hidden,{},{timeout:80000,polling:80});
   A.match(await p.locator('#tidal-route-1').innerText(),/内礁/);if(await p.locator('#tidal-route-2').isVisible()){
    await p.locator('#tidal-route-2').focus();A.match(await p.locator('#map-route-info').innerText(),/沙洲/);
   }
   A.deepEqual(errors,[]);A.deepEqual(network,[]);
   if(REPORT)F.writeFileSync(REPORT,JSON.stringify({layouts,noHttp:network.length,noErrors:errors.length},null,2));
   console.log('PASS: ordinary no-hash in Chromium, 720p/1080p/ultrawide map selector, native End/Enter and real pedal, Polar steady mode then Reef on same canvas; zero HTTP/JS errors.');
   await c.close();return
  }
  const state=()=>p.evaluate(()=>relayMapState());
  const old=()=>p.evaluate(()=>relayMetrics());
  const tap=async(k)=>{await p.keyboard.down(k);await p.evaluate(()=>gameFrame(16.7));await p.keyboard.up(k);await p.evaluate(()=>gameFrame(16.7))};
  const tick=(n,opts=null,draw=false)=>p.evaluate(([n,o,d])=>relayScenarioTicks(n,o,d),[n,opts,draw]);
  const drive=(n,opts={})=>p.evaluate(([n,o])=>relayScenarioPilot(n,o),[n,opts]);
  const until=(formula,n)=>p.evaluate(([str,n])=>{
   const done=Function('m','return '+str);let m=relayMetrics();
   for(let i=0;i<n&&!done(m);i++){gameFrame();m=relayMetrics()}
   if(!done(m))throw Error('Not reached '+str+': '+m.stage);return m;
  },[formula,n]);
  const select=async(id)=>{
   await p.locator('#map-'+id).click();await p.locator('#go').click();
   if(id!=='islands')await p.waitForFunction(id=>relayMapState().active===id&&!relayMapState().loading,id,{timeout:95000,polling:65});
   await p.evaluate(()=>gameFrame(16.7));const s=await state();A.equal(s.active,id);A.ok(s.run);return s
  };
  const capture=async(name,phase,grab=true)=>{
   const a=await tick(0,{},true);A.ok(a.runtime.draws>0);if(phase)A.equal(a.runtime.phase,phase);
   samples.push({name,id:a.active,frame:a.runtime,worlds:a.worlds,raster:a.raster});await shot(name,p,grab);
   console.log('FRAME',name,a.active,a.runtime.phase,a.runtime.draws,a.runtime.cargo?.id);return a
  };
  const retry=async(s,reason)=>{
   A.equal(s.settled.outcome,'lost');A.equal(s.settled.reason,reason);A.equal(s.settled.points,0);const first=s.run;
   await p.locator('#resultAction').click();await p.evaluate(()=>gameFrame(16.7));const now=await state();
   A.notEqual(now.run.id,first.id);A.equal(now.run.targetId,first.targetId);A.equal(now.run.isRetry,true);A.equal(now.profile.balance,s.profile.balance);
   return {entry:first.id,retry:now.run.id,reason,lossTime:s.settled.timeMs,target:first.targetId};
  };
  const pick=async(i)=>{await tap('Digit'+i);return state()};
  const finish=async(a,failure,loc,at)=>{
   A.equal(a.settled.outcome,'won');A.equal(a.settled.points,100);A.equal(a.settled.locationId,loc);
   A.equal(a.settled.targetId,failure.target);A.equal(a.profile.balance,100*(at+1));
   A.equal(a.profile.collection.discovered,at+2);
   const gets=a.profile.collection.items.find(k=>k.id===failure.target);A.equal(gets.count,1);
   if(a.runtime){
    const ev=a.runtime.events;
    for(const phase of ['apron','land','dock','sea','won'])A.equal(ev.filter(e=>e.id===phase).length,1,phase);
    await tick(370,{});A.equal((await state()).profile.balance,100*(at+1));
   }
   const canvas=await p.evaluate(()=>document.querySelectorAll('canvas#view').length);A.equal(canvas,1);
   await p.locator('#resultCollection').click();await p.evaluate(()=>gameFrame(19));
   const returned=await state(),v=(await old()).objects.vault;A.equal(v.id,failure.target);A.equal(v.mode,'owned');
   if(a.runtime?.cargo)A.equal(v.sha256,a.runtime.cargo.sha256);
   A.equal(returned.audio.type,null);A.equal(returned.runtime,null);A.equal(returned.worlds[0],returned.worlds[1]);
   metrics.push({map:maps[at],failure,won:a.settled,paint:a.runtime?.paint,v,worlds:returned.worlds,av:a.runtime?.t,events:a.runtime?.events});
   console.log('PASS MAP',maps[at],failure.reason,failure.target,loc,returned.worlds);
   await p.locator('#deck-tabs [data-tab=brief]').click();
  };
  let s=await state();A.equal(s.profile.stats.wins,1);A.equal(s.profile.collection.discovered,1);A.equal(s.profile.balance,0);
  for(const [w,h] of [[1280,720],[1920,1080],[3440,1440]])await measure(w,h);
  await p.setViewportSize({width:1280,height:720});
  s=await select(maps[0]);A.equal(s.run.targetId,'star_chart');
  await p.locator('#audio').click();await p.waitForFunction(()=>relayMapState().audio.state==='running',{},{timeout:12000,polling:75});await p.locator('#view').focus();
  await p.keyboard.down('w');await p.keyboard.down('f');await until("m.stage==='landing'",210);await p.keyboard.up('w');await p.keyboard.up('f');
  await until('m.transfer.exit?.ready===true',250);await chooseOld(1);await tap('e');await until("m.stage==='land'",105);
  await p.keyboard.down('w');await until('m.dockReady',6800);await p.keyboard.up('w');await until('m.enemyAtDock',6800);await tap('e');await until("m.stage==='sea'",150);
  const beforeTimeout=await p.evaluate(()=>{__skipRelayRaster=false;gameFrame(17);__skipRelayRaster=true;return relayMetrics()});
  A.ok(beforeTimeout.drawCalls>0);await shot('01-三岛原图外湾120秒');await until("m.stage==='lost'",1400);A.equal((await old()).seaTicks,7200);
  const oldFailure=await retry(await state(),'fuel');
  const sea=await p.evaluate(()=>{
   for(let f=0;f<1195;f++){
    const m=relayMetrics(),p=m.player,e=m.enemy;if(m.stage!=='sea')return m;
    const dx=e.x-p.x,dz=e.z-p.z,th=Math.atan2(dx,dz),err=Math.atan2(Math.sin(th-p.h),Math.cos(th-p.h)),gap=Math.hypot(dx,dz);
    virtualButton('KeyA',err>.09);virtualButton('KeyD',err<-.09);
    virtualButton('KeyS',Math.abs(err)>1.08||(e.hp===0&&gap>.4&&gap<.9&&p.speed>1.15));virtualButton('KeyW',Math.abs(err)<=1.08);virtualButton('KeyF',true);gameFrame()
   }return relayMetrics()
  });
  A.equal(sea.stage,'won');await finish(await state(),oldFailure,'sea:outer-bay',0);
  function chooseOld(n){return tap('Digit'+n)}
  s=await select(maps[1]);A.equal(s.run.targetId,'bridge_plaque');let r=await tick(8600,{});
  A.equal(r.settled.timeMs,65000);const tidalFailure=await retry(r,'tidal-timeout');
  await pick(1);r=await drive(5000,{signal:true,land:1,avoid:false,stopAtHit:true});A.equal(r.runtime.hit,'jumbo-A');A.equal(r.runtime.strikes,1);
  r=await drive(6500,{signal:true,land:1,until:'dock'});A.equal(r.runtime.phase,'dock');
  await tick(270,{});await capture('02-货港信标换艇','dock');await pick(1);
  r=await drive(9000,{signal:true,land:1});A.equal(r.runtime.tagged,true);await finish(await capture('货港内港结果','won',false),tidalFailure,'sea:tidal-inner',1);
  s=await select(maps[2]);A.equal(s.run.targetId,'obsidian_core');r=await tick(10300,{});
  A.equal(r.settled.timeMs,82000);const ridgeFailure=await retry(r,'ridge-timeout');await pick(1);
  await drive(6500,{marks:true,land:1,until:'land'});await drive(700,{marks:true,land:1});await capture('03-云脊实测回头弯','land');
  r=await drive(7800,{marks:true,land:1,until:'dock'});A.equal(r.runtime.phase,'dock');
  await pick(2);await drive(9800,{marks:true,land:1});await finish(await capture('云脊顺流结果','won',false),ridgeFailure,'sea:ridge-rapid',2);
  s=await select(maps[3]);A.equal(s.run.targetId,'fog_beacon');r=await tick(11400,{});
  A.equal(r.settled.timeMs,86000);const reefFailure=await retry(r,'reef-timeout');
  await p.locator('#tidal-route-2').focus();A.match(await p.locator('#map-route-info').innerText(),/沙洲/);
  await p.locator('#tidal-route-2').hover();A.match(await p.locator('#map-route-info').innerText(),/菱形/);
  await p.locator('#tidal-route-2').click();await capture('04-白礁双航路进场','air');
  r=await drive(6000,{airSignal:true,until:'apron'});A.equal(r.runtime.airline,'airCape');await pick(1);
  r=await drive(5500,{airSignal:true,untilS:43});A.equal(r.runtime.land,'sand');await pick(2);
  r=await drive(4200,{untilS:72});A.equal(r.runtime.branch,'ramp0');A.equal(r.runtime.divert,true);
  await capture('05-白礁湿沙转蓝标高架','land');r=await drive(6500,{until:'dock'});A.equal(r.runtime.phase,'dock');
  await pick(1);await drive(1800,{until:'sea'});
  r=await drive(7000,{avoid:false,stopAtHit:true});A.equal(r.runtime.groundings,1);A.equal(r.runtime.hit,'shallow-reef');
  await capture('06-白礁浅底退让提示','sea');
  r=await drive(8200,{avoid:true});A.equal(r.runtime.tagged,true);
  A.equal(r.runtime.events.filter(e=>e.id==='joinedBridge').length,1);
  await finish(await capture('白礁窄礁胜利','won',false),reefFailure,'sea:reef-channel',3);
  s=await select(maps[4]);A.equal(s.run.targetId,'coral_casket');A.match(await p.locator('#weatherToggle').innerText(),/常亮.*低动效/);
  await pick(2);r=await drive(6500,{marks:true,until:'apron'});
  const atApron=r.runtime.t;r=await tick(190,{});A.equal(r.runtime.t,atApron);
  await drive(6700,{marks:true,until:'dock'});const atDock=(await state()).runtime.t;
  await capture('07-极夜换乘冻结计时','dock');r=await tick(240,{});A.equal(r.runtime.t,atDock);
  r=await drive(9500,{marks:true,falseBoat:true});A.equal(r.runtime.reason,'decoy');A.equal(r.runtime.tagged,false);
  const wrongCode=r.runtime.token,polarFailure=await retry(r,'polar-decoy');await pick(1);
  await drive(340,{marks:true});await capture('08-极夜辨别真假航标','air');
  r=await drive(8900,{marks:true,until:'dock'});A.equal(r.runtime.phase,'dock');A.ok(r.runtime.confirmed);
  A.equal(r.runtime.token,wrongCode);A.equal(r.runtime.bonus,6);A.equal(r.runtime.limit,86);
  await pick(1);await drive(3500,{marks:true});r=await state();
  if(r.runtime.phase==='sea')await capture('09-极夜用船灯形状找真艇','sea');
  r=await drive(8800,{marks:true});A.equal(r.runtime.tagged,true);A.equal(r.runtime.reason,'recovered');
  A.ok(r.runtime.events.some(e=>e.id==='verified'));A.ok(r.runtime.depth<=.0063);
  await finish(await capture('10-极夜真艇回收','won'),polarFailure,'sea:polar-quiet',4);
  s=await state();A.deepEqual(s.worlds,[4,4]);A.equal(s.profile.balance,500);A.equal(s.profile.collection.discovered,6);
  A.equal(s.lobby.plannedTarget===polarFailure.target,false);
  s=await select(maps[3]);A.ok(s.runtime.t<.2);A.deepEqual(s.worlds,[5,4]);
  await tap('p');await p.locator('#resultBack').click();await p.evaluate(()=>gameFrame(20));
  s=await state();A.deepEqual(s.worlds,[5,5]);A.equal(s.audio.type,null);
  await p.locator('#deck-tabs [data-tab=save]').click();
  const got=p.waitForEvent('download',{timeout:20000});await p.locator('#exportSave').click();
  const download=await got,text=F.readFileSync(await download.path(),'utf8'),ledger=JSON.parse(text);
  A.equal(ledger.version,5);A.equal(ledger.runs.length,11);
  const fresh=await make(false);await fresh.p.locator('#deck-tabs [data-tab=save]').click();
  for(let i=0;i<2;i++){
   await fresh.p.locator('#import-file').setInputFiles({name:'五图联航.json',buffer:Buffer.from(text),mimeType:'application/json'});
   await fresh.p.locator('#confirmImport').click();
  }
  const saved=await fresh.p.evaluate(()=>relayMapState().profile);
  A.equal(saved.balance,500);A.equal(saved.collection.discovered,6);A.equal(saved.stats.wins,6);A.equal(saved.preferredLand,2);A.equal(saved.equipped['air-A'],'air-indigotide');
  A.ok(saved.collection.items.every(v=>v.owned&&v.count===1));
  A.deepEqual(errors,[]);A.deepEqual(network,[]);
  if(REPORT)F.writeFileSync(REPORT,JSON.stringify({metrics,samples,layouts,ledger,profile:saved,hasNoNetwork:true,worlds:s.worlds},null,2));
  console.log('PASS: five maps with both transfers and a loss/same-target retry/win each, 500 points only once, six artifacts including legacy, old V4 + repeated fresh V5 import, released all five additional scene instances, no HTTP/JS errors.');
  await fresh.c.close();await c.close();
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
