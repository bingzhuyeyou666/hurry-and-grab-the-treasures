const {chromium}=require('playwright'),assert=require('node:assert/strict'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 // Plain offline entry, browser's own frames and real input: no #qa, fake clock or clipped raster.
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({offline:true,viewport:{width:1280,height:720}}),p=await ctx.newPage();
 const rows=[],errors=[],http=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url())});
 const read=()=>p.evaluate(()=>{
  const $=s=>document.getElementById(s),gl=$('view').getContext('webgl2');
  return {ms:Math.round(performance.now()),stage:$('phase').textContent,speed:$('speed').textContent,action:$('swap').textContent,actionHidden:$('swap').hidden,
   h:$('cover').hidden,fault:!$('err').hidden,focus:document.hasFocus(),lost:gl.isContextLost(),w:gl.drawingBufferWidth,hp:$('driverHealth').textContent,
   jsHeap:performance.memory?.usedJSHeapSize??null};
 });
 try{
  const app=pathToFileURL(resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href;
  await p.goto(app,{waitUntil:'load',timeout:120000});
  await p.waitForFunction(()=>!document.getElementById('deck').inert&&document.getElementById('load').hidden,{},{polling:100,timeout:120000});
  await p.locator('#audio').click();await p.locator('#go').click();
  await p.keyboard.down('w');await p.keyboard.down('f');
  const begin=Date.now(),planned=Number(process.env.SOAK_SECONDS||75),done=()=>Date.now()-begin>=planned*1000;
  let pausedOnce=false,actualSwap=false;
  while(!done()){
   await new Promise(r=>setTimeout(r,2750));
   const s=await read();assert.ok(!s.fault&&!s.lost);assert.equal(s.w,1280);
   if(!s.actionHidden&&(s.action.includes('摩托')||s.action.includes('上车'))&&!actualSwap&&!s.stage.includes('外湾')){
    await p.keyboard.up('w');await p.keyboard.up('f');
    // Start the real boarding from the live UI. Wait for the seat, not a tick shortcut.
    await p.locator('#swap').click();actualSwap=true;
   }
   if(s.stage.includes('陆地')&&actualSwap){
    await p.keyboard.down('w');await p.keyboard.down('f');
   }
   if((Date.now()-begin)>22000&&!pausedOnce&&s.h){
    let pauseThen;
    const pauseStart=Date.now();
    await p.keyboard.up('w');await p.keyboard.up('f');await p.keyboard.press('p');
    await p.locator('#resultAction').waitFor({state:'visible',timeout:8000});
    const before=await read();
    await new Promise(r=>setTimeout(r,1300));pauseThen=await read();
    assert.equal(before.speed,pauseThen.speed);assert.equal(before.stage,pauseThen.stage);
    await p.locator('#resultAction').click();
    if(!actualSwap||s.stage.includes('陆地')){await p.keyboard.down('w');await p.keyboard.down('f')}
    pausedOnce=true;console.log('pause and resume on real elapsed time',Date.now()-pauseStart,pauseThen)
   }
   rows.push(s);console.log(JSON.stringify(s));
  }
  await p.keyboard.up('w');await p.keyboard.up('f');
  assert.ok(pausedOnce);assert.deepEqual(errors,[]);assert.deepEqual(http,[]);
  const stages=[...new Set(rows.map(r=>r.stage))];
  console.log('PASS: natural browser clock soak',Math.round((Date.now()-begin)/1000)+'s',JSON.stringify({samples:rows.length,stages,actualSwap,pausedOnce,http,errors,browser:b.version()}));
  if(process.env.SHOT)try{await p.screenshot({path:process.env.SHOT,quality:88,type:'jpeg',timeout:25000})}
  catch(err){console.warn('Optional natural-flight screenshot timed out; the flight, pause and lifecycle checks above already passed.',err.message)}
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
