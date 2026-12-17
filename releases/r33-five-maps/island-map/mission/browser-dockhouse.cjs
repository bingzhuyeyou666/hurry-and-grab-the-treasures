/* Run with Node and Playwright. CHROME_PATH may point to installed Chromium.
   node island-map/mission/browser-dockhouse.cjs [screens|layout|native].
   No debug state mutation, fixture save, memory edits or network calls. */
const { chromium }=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const mode=process.argv[2]||'screens',native=mode==='native',layout=mode==='layout',out=process.env.SHOTS;
const sample=process.env.FRAMES?.split(',');
const file=pathToFileURL(path.resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href;
const errors=[],requests=[],steps=[];
function clock(){
 let tasks=[],time=0,serial=0;
 window.requestAnimationFrame=callback=>{tasks.push([++serial,callback]);return serial};
 window.cancelAnimationFrame=n=>tasks=tasks.filter(([k])=>k!==n);
 window.advanceFrame=(n=1,ms=100)=>{if(!time)time=performance.now();for(let i=0;i<n;++i){
  time+=ms;const copy=tasks;tasks=[];for(const [,f] of copy)f(time)
 }};
 window.__skipRelayRaster=true
}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const ctx=await b.newContext({viewport:{width:1280,height:720},offline:true,acceptDownloads:true,reducedMotion:'reduce'}),p=await ctx.newPage();
  p.setDefaultTimeout(60000);
  p.on('pageerror',e=>{errors.push(String(e));console.error(e)});p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  if(!native)await p.addInitScript(clock);
  await p.goto(file+(native?'':'#qa'),{waitUntil:'load',timeout:130000});
  await p.waitForFunction(()=>document.querySelector('#load').hidden,{},{polling:75,timeout:135000});
  assert.equal(await p.locator('#err').isVisible(),false,await p.locator('#err').textContent());
  const snap=()=>p.evaluate(()=>relayMetrics());
  const move=n=>native?Promise.resolve():p.evaluate(n=>advanceFrame(n),n);
  const click=async q=>{await p.locator(q).click();await move(2)};
  const key=async t=>{await p.keyboard.down(t);await move(1);await p.keyboard.up(t);await move(1)};
  const focus=async q=>{assert.equal(await p.evaluate(()=>document.activeElement.id),q)};
  const resize=async (width,height)=>{
   await p.setViewportSize({width,height});await p.waitForFunction(w=>document.getElementById('view').clientWidth===w,width,{polling:100});await move(9)
  };
  const audit=async (id,selectors=[],pairs=[])=>{
   const data=await p.evaluate(({selectors,pairs})=>{
    const $=q=>document.querySelector(q);
    function rect(q){const a=$(q),r=a.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom].map(n=>Math.round(n*10)/10)}
    const bounds={},outside=[],overlaps=[],obscured=[];
    for(const q of selectors){
     const r=rect(q),a=$(q),on=document.elementFromPoint((r[0]+r[2])/2,(r[1]+r[3])/2);
     bounds[q]=r;
     if(r[0]<-1||r[1]<-1||r[2]>innerWidth+1||r[3]>innerHeight+1||r[2]<=r[0]||r[3]<=r[1])outside.push(q);
     if(a.matches('button')&&!(on===a||a.contains(on)))obscured.push([q,on?.id||on?.className])
    }
    for(const [a,b] of pairs){if(!$(a)||!$(b))continue;
     const [x,y,X,Y]=rect(a),[u,v,U,V]=rect(b);
     if(Math.min(X,U)>Math.max(x,u)+2&&Math.min(Y,V)>Math.max(y,v)+2)overlaps.push([a,b])
    }
    const dc=$('#deck-content');
    return {size:[innerWidth,innerHeight],stage:document.body.dataset.stage,room:$('#deck').dataset.room,focus:document.activeElement.id,scroll:[dc.scrollWidth-dc.clientWidth,dc.scrollHeight-dc.clientHeight],outside,obscured,overlaps,bounds}
   },{selectors,pairs});
   steps.push({id,...data});
   console.log(id,data.size,'scroll:',data.scroll,'outside:',data.outside,'overlap:',data.overlaps,'obscured:',data.obscured);
   if(process.env.STRICT==='1'){
    assert.deepEqual(data.outside,[]);assert.deepEqual(data.overlaps,[]);assert.deepEqual(data.obscured,[]);
    if(data.stage==='ready'&&data.room==='brief')assert.ok(data.scroll.every(x=>x<=2),'Landing requires scrolling')
   }
  };
  const shot=async id=>{
   if(layout||!out||(sample&&!sample.includes(id)))return;
   fs.mkdirSync(out,{recursive:true});
   if(!native){
    const m=await p.evaluate(()=>{window.__skipRelayRaster=false;advanceFrame(1,16.7);window.__skipRelayRaster=true;return relayMetrics()});
    assert.ok(m.drawCalls&&m.raster);console.log('paint',id,m.stage,m.lobbies?.plannedTarget,m.objects?.vault?.id,m.drawCalls)
   }
   await p.screenshot({path:path.join(out,id+'.jpg'),type:'jpeg',quality:93,timeout:95000})
  };
  const brief=['#deck-tabs','#labels','#hunt-brief','#inspect-hunt','#deskBindings','#pref-2','#go','#preview-vehicles','#audio','#assistSettings','#weatherToggle','#orbit-left'];
  const briefPairs=[['#deck-tabs','#labels'],['#go','.preview-tools'],['.deck-frame','.preview-tools'],['.wordmark','#deck-tabs']];
  const drive=['#enemy','#player','#goal','#pause','#lesson','#labels'];
  const drivePairs=[['#enemy','#lesson'],['#player','#lesson'],['#goal','#labels'],['#goal','#slot'],['#slot','#target'],['#labels','#target']];
  if(native){
   assert.equal(await p.evaluate(()=>typeof relayParkingPhoto), "undefined");
   assert.equal(await p.evaluate(()=>typeof relayMetrics),'undefined');
   await audit('native',brief,briefPairs);await shot('native-harbour');
   await p.locator('[data-tab=brief]').focus();await p.keyboard.press('ArrowRight');
   assert.equal(await p.locator('#deck').getAttribute('data-room'),'garage');
   await p.keyboard.press('ArrowLeft');await click('#deskBindings');await p.locator('#bind-gas').click();
   await p.keyboard.press('KeyI');await click('#assist-close');await focus('deskBindings');
   assert.match(await p.locator('.assist-nudge').textContent(),/按住 I/);
   await p.locator('#go').focus();await p.keyboard.press('Enter');
   await p.waitForFunction(()=>!document.querySelector('#hud').hidden,{},{polling:75});await focus('view');
   assert.match(await p.locator('#info').innerText(),/按住 I/);
   await p.keyboard.press('KeyP');await p.locator('#resultAction').waitFor();await focus('resultAction');
   await p.keyboard.press('Escape');await p.locator('#player').waitFor();await focus('view');
   console.log('PASS ordinary file:, keyboard tabs, remap, Enter flight, pause, Escape, native focus');return
  }
  const go=(check,max=2800)=>p.evaluate(([check,max])=>{
   const pass=Function('m','return '+check);
   let m=relayMetrics(),i=0;while(!pass(m)&&i++<max){advanceFrame();m=relayMetrics()}
   if(!pass(m))throw Error('Unreached '+check+' after '+i+' at '+m.stage);
   return m
  },[check,max]);
  const vps=layout?[[960,640],[1280,720],[1366,768],[1920,1080],[3440,1440],[2560,1080],[800,600],[390,844]]:[[1280,720],[1920,1080],[3440,1440]];
  for(const pair of vps){
   await resize(...pair);await audit('brief'+pair[0],brief,briefPairs);await shot('brief'+pair[0])
  }
  await resize(1280,720);
  if(!layout){
   for(const name of ['fog','sun','sunset']){
    await click('#weatherToggle');await move(8);await shot(name);
   }
  }
  await click('#preview-pickup-v04');await move(9);await shot('truck');
  await click('#preview-person');await move(10);await shot('person');
  await click('#preview-air-A');await move(10);await p.mouse.move(10,10);
  const tip=p.locator('#note-routeInfo'),route=p.locator('#routeInfo');
  await route.hover();assert.equal(await tip.isVisible(),false);
  await tip.waitFor({state:'visible',timeout:2100});await tip.hover();
  await p.waitForTimeout(320);assert.ok(await tip.isVisible());
  await audit('hover',['#go','#routeInfo','#note-routeInfo'],[['#go','#note-routeInfo'],['#hunt-brief','#note-routeInfo'],['#routeInfo','#note-routeInfo']]);
  await shot('route');
  await p.mouse.move(10,10);await tip.waitFor({state:'hidden',timeout:1200});
  await p.locator('#inspect-hunt').focus();await p.keyboard.press('Tab');await focus('routeInfo');
  assert.ok(await tip.isVisible());await p.keyboard.press('Escape');await focus('routeInfo');
  assert.ok(!await tip.isVisible());await p.locator('#go').focus();
  await click('#deskGuide');assert.ok(await p.locator('#note-deskGuide').isVisible());
  await p.keyboard.press('Escape');await focus('deskGuide');
  console.log('PASS hover delay, pointer entry and exit, keyboard focus, Escape, click help');
  await click('#inspect-hunt');await focus('inspect-hunt');await shot('inspect');
  const hunt=(await snap()).lobbies.plannedTarget;
  assert.equal((await snap()).objects.vault.id,hunt);
  await click('#preview-gallery-back');await focus('inspect-hunt');
  await click('[data-tab=shop]');await click('#try-moto-amberline');await move(10);
  await audit('shop',['#try-moto-amberline','#try-ski-searibbon','#credits','#preview-name'],briefPairs);
  await shot('shop');await click('[data-tab=garage]');await click('#look-default-pickup-v04');await move(10);await shot('garage');
  await click('#vault-tab');await move(2);
  assert.equal((await snap()).objects.vault.visible,false);await shot('unowned');
  await p.keyboard.press('Escape');await move(9);assert.equal((await snap()).lobbies.tab,'brief');
  await click('#deskBindings');await shot('bindings');await p.keyboard.press('Escape');await focus('deskBindings');
  await click('#assistSettings');await shot('settings');await p.keyboard.press('Escape');await focus('assistSettings');
  await click('#assistHelp');await shot('help');await p.keyboard.press('Escape');await focus('assistHelp');
  await click('#go');await focus('view');await p.keyboard.down('KeyW');await move(16);
  await audit('flight',drive,drivePairs);await shot('flight');
  await p.locator('#info').hover();await p.locator('#guide').waitFor({state:'visible',timeout:2200});
  await p.keyboard.press('Escape');assert.equal((await snap()).stage,'air');
  assert.equal(await p.locator('#guide').isVisible(),false);await p.mouse.move(10,10);
  await p.keyboard.down('KeyF');await go("m.stage==='landing'",210);await p.keyboard.up('KeyF');await p.keyboard.up('KeyW');
  await go('m.transfer.exit?.ready===true',230);await move(7);
  await audit('handoff',['#nextAction','#swap','#nextKey','#goal','#pause'],[['#nextAction','#goal']]);
  for(const id of ['#player','#enemy','#lesson'])assert.equal(await p.locator(id).isVisible(),false);
  await shot('handoff');await key('Digit2');await key('KeyE');await go("m.stage==='land'",94);
  await p.keyboard.down('KeyW');await move(35);
  await audit('land1',drive,drivePairs);await shot('land-truck');await key('KeyP');await focus('resultAction');await shot('paused');await key('Escape');await focus('view');
  await p.keyboard.up('KeyW');await p.keyboard.down('KeyW');await p.keyboard.down('KeyF');await go("m.stage==='won'",1400);await p.keyboard.up('KeyW');await p.keyboard.up('KeyF');
  await move(9);await go("m.parking?.phase==='parked'",75);await audit('won',['#headline','#resultAction','#resultCollection','#resultStats','#trophy']);await shot('won');
  {
   const m=await snap(),centres=m.parkedVisible;
   assert.equal(m.tick,1912,'original 60-Hz victory tick');assert.equal(m.settled.timeMs,31867);assert.equal(m.progress.balance,100);
   assert.equal(m.parking.phase,'parked');assert.equal(centres.length,2);
   assert.ok(centres.every(car=>car.kind===2&&car.wheels.length===4));
   const detail={centres,parked:m.parking,tick:m.tick,reward:m.settled.points,reason:m.reason,timeMs:m.settled.timeMs};
   const head=process.env.REPORT?.replace(/\.json$/,'')||path.resolve('evidence','r12p1');
   fs.mkdirSync(path.dirname(head),{recursive:true});fs.writeFileSync(head+'-clearance.json',JSON.stringify(detail,null,2));
   const {stdout}=require('node:child_process').spawnSync(process.execPath,[path.join(__dirname,'physics/audit-final.mjs'),head+'-clearance.json'],{encoding:'utf-8'});
   const check=JSON.parse(stdout);
   assert.equal(check.all,0);assert.equal(check.body,0);assert.ok(check.bestSeparatingAxisGap>.050);
   assert.ok(check.wheelContact.flatMap(Object.values).every(d=>Math.abs(d)<.004));
   fs.writeFileSync(head+'-mesh.json',JSON.stringify(check,null,2));
   console.log('PASS original tick and 100 points; actual GLBs no triangle intersections and positive gap',check.bestSeparatingAxisGap)
  }
  assert.equal((await snap()).progress.balance,100);
  await click('#resultCollection');await focus('treasure-'+hunt);assert.equal((await snap()).objects.vault.id,hunt);
  await audit('collection',['#treasure-'+hunt,'#preview-name','#preview-skin','#orbit-right'],briefPairs);
  await shot('owned');
  await click('#specimenDetail');await shot('record');
  await p.keyboard.press('Escape');assert.equal((await snap()).lobbies.tab,'collection');
  await click('[data-tab=shop]');await click('#try-air-indigotide');await click('#buy-air-indigotide');assert.equal((await snap()).progress.balance,0);
  await click('[data-tab=garage]');await click('#equip-air-indigotide');assert.equal((await snap()).progress.equipped['air-A'],'air-indigotide');
  await move(10);await shot('equipped');
  await click('[data-tab=save]');await shot('save');
  await click('[data-tab=brief]');await click('#go');
  await p.keyboard.down('KeyW');await p.keyboard.down('KeyF');
  await go("m.stage==='landing'",190);await p.keyboard.up('KeyF');await p.keyboard.up('KeyW');
  await go('m.transfer.exit?.ready===true',235);await key('Digit1');await key('KeyE');await go("m.stage==='land'",100);
  await p.keyboard.down('KeyW');await go("m.player.road==='AS'&&m.player.cursor>=404",4200);
  for(const pair of vps){
   await resize(...pair);
   await audit('land'+pair[0],[...drive,'#slot'],drivePairs);
   await shot('land'+pair[0])
  }
  await resize(1280,720);await go('m.dockReady',5200);await p.keyboard.up('KeyW');await go('m.enemyAtDock',6000);
  await key('KeyE');await go("m.stage==='sea'",125);
  await move(44);await audit('sea',[...drive,'#slot','#target'],drivePairs);await shot('sea');await go("m.seaTicks>=6970",1320);await audit('fuel',[...drive,'#slot','#target'],drivePairs);assert.equal(await p.locator('#lap').getAttribute('data-fuel'),'critical');await shot('fuel');
  await go("m.stage==='lost'",70);await shot('lost');
  assert.equal(await p.locator('#resultCollection').isVisible(),false);
  assert.equal((await snap()).progress.collection.discovered,1);
  console.log('PASS controlled UI in file: original controls, mount, pause and land win, real exhibit, paint exchange, re-launch, sea timeout, previous collectible retained.')
 }finally{
  if(process.env.REPORT)fs.writeFileSync(process.env.REPORT,JSON.stringify({browser:b.version(),mode,errors,requests,steps},null,2));
  console.log('requests/errors',requests,errors);await b.close();assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 }
})().catch(e=>{console.error(e);process.exitCode=1})

