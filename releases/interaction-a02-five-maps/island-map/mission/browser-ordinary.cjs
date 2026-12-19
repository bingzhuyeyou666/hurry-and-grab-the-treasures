/** No developer hash, no RAF override, no simulated time. Cold start + ordinary player input. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true,reducedMotion:'reduce'}),errors=[],net=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
  const start=performance.now(),url=pathToFileURL(path.resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href;
  await p.goto(url,{waitUntil:'load',timeout:120000});
  await p.locator('#go').waitFor({state:'visible',timeout:120000});
  const ready=performance.now()-start;
  assert.equal(await p.evaluate(()=>new URL(location.href).hash),'');
  assert.equal(await p.evaluate(()=>typeof window.relayMetrics),'undefined');
  const prompt=p.locator('#hunt-brief');
  const id=await prompt.getAttribute('data-target');
  assert.match(id,/^[a-z]+_[a-z]+$/);
  await p.locator('#inspect-hunt').click();
  const name=await p.locator('#preview-name').innerText();
  assert.ok(name.length>=3&&!/飞机/.test(name),name);
  await p.locator('#go').click();
  await p.locator('#hud').waitFor({state:'visible',timeout:18000});
  assert.ok((await p.locator('#enemyCargo').innerText()).includes(name));
  await p.keyboard.down('KeyW');
  await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent,10)>20,undefined,{timeout:22000});
  await p.keyboard.up('KeyW');
  await p.locator('#pause').click();
  await p.waitForFunction(()=>document.querySelector('#pause').textContent.includes('继续'),undefined,{timeout:18000});
  const frozen=await p.locator('#speed').innerText();
  await p.waitForTimeout(400);
  assert.equal(await p.locator('#speed').innerText(),frozen);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>document.querySelector('#pause').textContent.includes('暂停'),undefined,{timeout:18000});
  assert.equal(await p.locator('#err').isVisible(),false);
  assert.deepEqual(net,[]);assert.deepEqual(errors,[]);
  console.log('PASS: unmodified file: entry (no #qa/RAF override); natural-time preview, air launch, acceleration, pause/resume; no outbound requests or page errors.',{readyMs:Math.round(ready),target:id});
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
