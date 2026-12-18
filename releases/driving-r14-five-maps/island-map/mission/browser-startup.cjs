// Standard browser playback. No QA hash, synthetic timestep, raster clipping,
// frame flush, performance throttling or offscreen canvas configuration.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync,writeFileSync}=require('node:fs')
const {createHash}=require('node:crypto')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const versions=process.argv.slice(2);
const pick=n=>Math.round(n*100)/100;
async function trial(file,version,i){
 const executablePath=process.env.CHROME_PATH||undefined
 const hardware=process.env.RELAY_USE_HARDWARE==='1';
 const b=await chromium.launch({executablePath,headless:!hardware,args:hardware?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1});
  const errors=[],network=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',x=>{if(/^https?:/.test(x.url()))network.push(x.url())})
  await p.addInitScript(()=>{
   window.longWork=[];
   try{new PerformanceObserver(r=>{for(const t of r.getEntries())window.longWork.push([t.startTime,t.duration])}).observe({entryTypes:['longtask']})}catch{}
   const ready=(event)=>{
    if(event.target.closest?.('#go'))performance.mark('audit-trusted-start');
   };
   document.addEventListener('click',ready,true);
   document.addEventListener('keydown',event=>{
    if(event.code==='KeyW'&&event.isTrusted)performance.mark('audit-trusted-w')
   },true);
  });
  await p.goto(pathToFileURL(resolve(file)).href,{waitUntil:'load',timeout:120000});
  await p.waitForFunction(()=>!document.getElementById('load')?.hidden?false:!document.getElementById('view')?.getContext('webgl2')?.isContextLost()&&!document.getElementById('deck').inert&&document.getElementById('go')?.checkVisibility(),
    null,{timeout:100000,polling:25});
  await p.evaluate(()=>performance.mark('audit-cta-seen'));
  const controls=await p.locator('#go').boundingBox();assert.ok(controls.y>=0&&controls.y+controls.height<720);
  if(i===0&&version==='candidate'&&process.env.STARTUP_CAPTURE){
   // Capture outside timed CTA/Click pair in a separate trial if paint is under audit.
   if(process.env.CAPTURE_ONLY==='1'){await p.screenshot({path:process.env.STARTUP_CAPTURE,quality:90,type:'jpeg'});return {capture:process.env.STARTUP_CAPTURE}};
  }
  await p.locator('#go').click({timeout:10000});
  await p.waitForFunction(()=>!document.getElementById('hud').hidden&&document.getElementById('phase').textContent.includes('空中追击'),
    null,{timeout:10000,polling:25});
  await p.evaluate(()=>performance.mark('audit-air-hud'));
  await p.keyboard.down('w');
  try{await p.waitForFunction(()=>Number.parseFloat(document.getElementById('speed').textContent)>20,null,{timeout:15000,polling:25})}
  finally{await p.keyboard.up('w')}
  const data=await p.evaluate(()=>{
   performance.mark('audit-w-response');
   const gl=document.getElementById('view').getContext('webgl2');
   const info=gl.getExtension('WEBGL_debug_renderer_info');
   const nav=performance.getEntriesByType('navigation')[0];
   return {marks:Object.fromEntries(performance.getEntriesByType('mark').map(x=>[x.name,x.startTime])),paint:Object.fromEntries(performance.getEntriesByType('paint').map(x=>[x.name,x.startTime])),
    html:nav.responseEnd,longWork:window.longWork,driver:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  });
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  const {marks:a}=data;
  assert.ok(a['relay-ready']<=a['audit-trusted-start']);
  assert.ok(a['relay-first-frame-submit']>=a['relay-first-frame-start']);
  assert.ok(a['relay-first-frame-submit']<=a['relay-ready']);
  assert.ok(a['relay-assets-ready']<=a['relay-ready']);
  assert.ok(a['audit-w-response']>=a['audit-trusted-start']);
  return {version,iteration:i,browser:b.version(),...data,errors,network,
   timings:{
    navigationToReady:pick(a['relay-ready']),parseBeforeExec:pick(a['relay-bundle-exec']-a['relay-shell']),
    moduleAndActiveUI:pick(a['relay-main']-a['relay-bundle-exec']),
    map:pick(a['relay-map']-a['relay-map-start']),coarseLand:pick(a['relay-coarse-terrain']-a['relay-map-start']),
    scanGeometry:pick(a['relay-scan-geometry']-a['relay-forest-placement']),
    courseGLBAndProps:pick(a['relay-course']-a['relay-course-start']),
    fleetGLB:pick(a['relay-models']-a['relay-fleet-start']),
    firstSubmit:pick(a['relay-first-frame-submit']-a['relay-first-frame-start']),
    clickToAirSubmit:pick(a['relay-first-air-frame-submit']-a['audit-trusted-start']),
    clickToWResponse:pick(a['audit-w-response']-a['audit-trusted-start'])
   }};
 }finally{await b.close()}
}
(async()=>{
 if(versions.length!==2)throw Error('Usage: node browser-startup.cjs reference.html candidate.html');
 const files={reference:versions[0],candidate:versions[1]},rows=[];
 const counts=Number(process.env.COLD_RUNS||3);
 for(let i=0;i<counts;i++)for(const name of i%2?['candidate','reference']:['reference','candidate']){
  if(process.env.CAPTURE_ONLY==='1'&&name!=='candidate')continue;
  let file=files[name];
  const row=await trial(file,name,i);
  row.fileSha=createHash('sha256').update(readFileSync(file)).digest('hex');
  rows.push(row);if(process.env.DATA)writeFileSync(process.env.DATA,JSON.stringify(rows,null,2));
  console.log(JSON.stringify(row));
 }
})().catch(e=>{console.error(e);process.exitCode=1})
