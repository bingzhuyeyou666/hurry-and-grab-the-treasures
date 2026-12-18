const {chromium}=require('playwright'),A=require('node:assert/strict'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({offline:true,viewport:{width:1280,height:720}}),p=await ctx.newPage();
 const errors=[],http=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url())});
 const app=pathToFileURL(resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href;
 try{
  await p.goto(app,{waitUntil:'load',timeout:120000});
  await p.waitForFunction(()=>!document.getElementById('deck').inert&&document.getElementById('load').hidden,{},{polling:100,timeout:120000});
  await p.locator('#go').click();await p.keyboard.press('p');await p.locator('#resultAction').waitFor();
  await p.evaluate(()=>{
   const gl=document.getElementById('view').getContext('webgl2');window.testExtension=gl.getExtension('WEBGL_lose_context');
   if(!window.testExtension)throw Error('Browser cannot expose WEBGL_lose_context');window.testExtension.loseContext();
  });
  const reload=p.locator('#safeReload');await reload.waitFor();
  const state=()=>p.evaluate(()=>{
   const $=s=>document.getElementById(s),here=$('labels').getBoundingClientRect(),top=document.elementFromPoint(here.right-34,here.top+15);
   return {fault:!$('err').hidden,atTop:!!top?.closest('#err'),active:document.activeElement?.id,deck:$('deck').inert,labels:$('labels').inert,stage:$('phase').textContent,caption:$('headline').textContent};
  });
  let s=await state();A.ok(s.fault&&s.atTop&&s.deck&&s.labels);A.equal(s.active,'safeReload');
  await p.keyboard.press('p');await p.keyboard.press('h');await p.keyboard.press('t');await p.keyboard.press('r');
  A.deepEqual(await state(),s);
  await p.evaluate(()=>window.testExtension.restoreContext());
  await p.waitForFunction(()=>!document.getElementById('view').getContext('webgl2').isContextLost(),{},{polling:100,timeout:20000});
  A.deepEqual(await state(),s);
  await p.screenshot({path:'../evidence/实机-故障只允许安全重载.jpg',type:'jpeg',quality:90,timeout:20000});
  await p.keyboard.press('Enter');await p.waitForFunction(()=>!document.getElementById('load').hidden?false:!document.getElementById('deck').inert,{},{polling:100,timeout:100000});
  A.equal(await p.locator('#err').isVisible(),false);A.equal(await p.locator('#go').isVisible(),true);
  A.deepEqual(http,[]);A.deepEqual(errors,[]);
  console.log('PASS: real WebGL fault overlay owns focus above all controls, driving hotkeys inert, real driver restore never auto resumes and Enter reloads normal offline deck.',s);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
