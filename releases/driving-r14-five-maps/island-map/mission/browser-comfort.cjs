const {chromium}=require('playwright'),A=require('node:assert/strict'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce'}),p=await ctx.newPage();
 let errors=[],http=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url())});
 try{
  await p.addInitScript(()=>{let q=[],c=0,t=0;window.requestAnimationFrame=f=>(q.push([++c,f]),c);window.cancelAnimationFrame=i=>q=q.filter(a=>a[0]!==i);window.__skipRelayRaster=true;
   window.qaStep=()=>{if(!t)t=performance.now();t+=100;const s=q;q=[];for(const [,f] of s)f(t)}
  });
  const app=pathToFileURL(resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href+'#qa';
  const ready=()=>p.waitForFunction(()=>document.getElementById('load').hidden&&!document.getElementById('deck').inert,{},{polling:50,timeout:120000});
  const state=()=>p.evaluate(()=>({m:relayMetrics(),focus:document.activeElement.id,help:!document.getElementById('assist-panel').hidden}));
  const run=async(sel,key)=>{if(sel)await p.locator(sel).focus();await p.keyboard.press(key);await p.evaluate(()=>qaStep());return state()};
  await p.goto(app,{waitUntil:'load',timeout:120000});await ready();
  A.equal((await state()).m.comfort.reduce,true);
  await p.locator('#go').click();await p.evaluate(()=>qaStep());
  A.equal((await state()).focus,'view');
  A.equal((await run('#weatherToggle','Space')).m.weather,'雾海');
  A.equal((await run('#pause','Space')).focus,'resultAction');
  A.equal((await run(null,'Enter')).m.stage,'air');
  A.equal((await run('#view','KeyH')).help,true);
  A.equal((await run(null,'Escape')).help,false);
  await p.locator('#assistSettings').click();await p.selectOption('#comfort-quality','low');
  const low=await state();A.ok(low.m.comfort.drawWidth<=986);
  await p.setViewportSize({width:3440,height:1440});
  await p.waitForFunction(()=>document.getElementById('view').clientWidth===3440,{},{polling:50,timeout:10000});
  const resized=await state();A.ok(resized.m.comfort.drawWidth<=1280);
  await p.selectOption('#comfort-quality','standard');
  const standard=await state();A.ok(standard.m.comfort.drawWidth<=1840);
  await p.reload({waitUntil:'load',timeout:120000});await ready();
  const restored=await state();A.equal(restored.m.stage,'ready');A.equal(restored.m.comfort.quality,'standard');
  A.deepEqual(http,[]);A.deepEqual(errors,[]);
  console.log('PASS: native guide and keyboard focus, weather, pause, reduced motion, quality resize caps and persistence.',low.m.comfort.drawWidth,resized.m.comfort.drawWidth,standard.m.comfort.drawWidth);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
