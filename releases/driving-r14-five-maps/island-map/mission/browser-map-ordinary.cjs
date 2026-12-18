const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const net=[],errors=[];p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await p.goto(pathToFileURL(P.resolve(__dirname,'../群岛追缉-五图联航.html')).href,{waitUntil:'load',timeout:110000});
  await p.waitForFunction(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert,{},{timeout:110000,polling:80});
  A.equal(await p.evaluate(()=>typeof relayMapState),'undefined');
  const n=await p.locator('#map-tidal-port').boundingBox(),go=await p.locator('#go').boundingBox();
  A.ok(n.x>=0&&n.y>=0&&n.y+n.height<=720&&go.y+go.height<=720);
  await p.locator('#map-tidal-port').click();A.equal(await p.locator('#map-tidal-port').getAttribute('aria-pressed'),'true');
  const time=(await p.locator('#hunt-brief').getAttribute('data-target'));
  if(process.env.SHOTS)try{await p.screenshot({path:P.join(process.env.SHOTS,'00-备战选择潮汐货港.jpg'),quality:89,timeout:25000})}catch(e){console.log('Optional',String(e).slice(0,320))}
  await p.locator('#go').click();await p.waitForFunction(()=>document.body.dataset.activeMap==='tidal-port'&&!document.querySelector('#hud').hidden,{},{timeout:85000,polling:75});
  await p.keyboard.down('w');
  await p.waitForFunction(()=>Number.parseInt(document.querySelector('#velocity').textContent)>69,undefined,{timeout:20000,polling:80});
  await p.keyboard.up('w');
  await p.locator('#pause').click();await p.locator('#resultBack').waitFor({state:'visible',timeout:17000});
  const clock=await p.locator('#tidal-clock').innerText();await p.waitForTimeout(450);
  A.equal(await p.locator('#tidal-clock').innerText(),clock);
  await p.locator('#resultBack').click();await p.locator('#map-islands').click();await p.locator('#go').click();
  await p.waitForFunction(()=>document.body.dataset.stage==='air'&&!document.querySelector('#hud').hidden,{},{timeout:18000,polling:80});
  A.notEqual(await p.evaluate(()=>document.body.dataset.activeMap),'tidal-port');
  A.deepEqual(net,[]);A.deepEqual(errors,[]);
  console.log('PASS: plain file without #qa or fixed clock, 720p selector reachable, Tidal accelerated by player, pause freezes, back to briefing then original islands takes off.',time);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
