/* Local project QA; no source is served publicly. Pass CHROME_PATH or use Playwright's browser. */
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1050,height:620},offline:true});
  const errors=[],requests=[]
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  const game=pathToFileURL(path.resolve(__dirname,'../群岛追缉-首关.html')).href
  await p.goto(game+'#qa',{waitUntil:'load',timeout:120000})
  await p.waitForFunction(()=>window.relayMetrics?.().raster>0,{timeout:120000});
  console.log('entry',await p.evaluate(()=>window.relayMetrics()))
  await p.waitForFunction(()=>window.relayMetrics?.().vegetation,{timeout:120000});
  await p.screenshot({path:path.join(process.env.SHOTS||'/tmp','takeoff.jpg'),timeout:120000,quality:88});
  await p.evaluate(()=>document.getElementById('go').click());await p.keyboard.down('w');await p.keyboard.down('f');await p.waitForTimeout(1900);
  console.log('active',await p.evaluate(()=>window.relayMetrics()))
  assert.equal(await p.locator('#err').isVisible(),false)
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;})
