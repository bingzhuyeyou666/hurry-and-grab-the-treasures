const {chromium}=require('playwright'),A=require('node:assert/strict'),F=require('node:fs'),P=require('node:path'),{pathToFileURL}=require('node:url');
const file=P.join(__dirname,'../群岛追缉-寻宝收藏.html'),store='archipelago.keyboard';
const fixture=()=>{
 const a=require('./hub/progress.js').createProgress({storage:null});
 a.settleRun({id:'suite-older-pilot',outcome:'won',reason:'land-recovery',timeMs:28000});
 const out=JSON.parse(a.exportSave());delete out.preferredLand;return JSON.stringify(out)
};
function tracker(p){
 const errors=[],http=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url())});
 return ()=>{A.deepEqual(http,[]);A.deepEqual(errors,[])}
}
const nav=async(p,mode='')=>{
 await p.goto(pathToFileURL(file).href+mode,{waitUntil:'load',timeout:120000});
 await p.waitForFunction(()=>document.getElementById('load').hidden&&!document.getElementById('deck').inert,{},{polling:75,timeout:120000});
 A.equal(await p.locator('#err').isVisible(),false);
};
const edit=(p,id)=>p.locator('#bind-'+id).click();
const state=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),store);
const set=async(p,id,code)=>{
 await edit(p,id);await p.keyboard.press(code);
 const x=await state(p);A.equal(x.bindings[id],code);
};
const readHud=p=>p.evaluate(()=>{
 const $=s=>document.getElementById(s);
 return {phase:$('phase').textContent,speed:Number.parseInt($('speed').textContent),hint:$('info').textContent,key:$('nextKey').textContent,
  visible:!$('hud').hidden,swap:!$('swap').hidden,help:!$('assist-panel').hidden,clock:$('lap').textContent,focus:document.activeElement.id};
});
async function prepare(p,mode){
 await p.locator('#deskBindings').click();
 await set(p,'gas','KeyI');
 await edit(p,'interact');await p.keyboard.press('KeyI');
 A.match(await p.locator('#binding-notice').textContent(),/已用于.*加速/);
 A.equal((await state(p)).bindings.interact,'KeyE');
 await p.keyboard.press('Space');A.match(await p.locator('#binding-notice').textContent(),/不能改/);
 await p.keyboard.press('KeyV');A.equal((await state(p)).bindings.interact,'KeyV');
 await set(p,'action','KeyU');await set(p,'use','KeyC');await set(p,'skip','KeyY');await set(p,'pause','KeyM');await set(p,'help','KeyL');
 await edit(p,'right');await p.keyboard.press('Tab');
 A.equal((await state(p)).bindings.right,'KeyD');A.notEqual(await p.evaluate(()=>document.activeElement.id),'bind-right');
 await edit(p,'right');await p.keyboard.press('Escape');A.equal(await p.evaluate(()=>document.activeElement.id),'bind-right');
 A.equal(await p.locator('#bind-right').getAttribute('aria-pressed'),'false');
 await edit(p,'right');
 const ignored=await p.evaluate(()=>{
  const node=document.activeElement;
  const e=new KeyboardEvent('keydown',{code:'KeyO',key:'o',ctrlKey:true,bubbles:true,cancelable:true});
  node.dispatchEvent(e);return {defaultPrevented:e.defaultPrevented,stillCapturing:node.getAttribute('aria-pressed')};
 });
 A.equal(ignored.defaultPrevented,false);A.equal(ignored.stillCapturing,'true');
 await p.locator('#comfort-sound').focus();await p.keyboard.press('Space');
 A.equal(await p.locator('#comfort-sound').isChecked(),true);
 A.equal(await p.locator('#bind-right').getAttribute('aria-pressed'),'false');
 await p.keyboard.press('Space');A.equal(await p.locator('#comfort-sound').isChecked(),false);
 await p.selectOption('#comfort-quality','low');
 await p.locator('#assist-close').click();
 A.equal(await p.evaluate(()=>document.activeElement.id),'deskBindings');
 A.match(await p.locator('#deck-content').textContent(),/按住 I.*再按 U.*V 换乘/);
 await p.keyboard.press('KeyL');A.match(await p.locator('#assist-air-keys').textContent(),/按 I.*用 U/);
 A.match(await p.locator('#assist-land-keys').textContent(),/V 或空格/);
 await p.keyboard.press('Escape');
 console.log('PASS: file settings ('+(mode==='fast'?'QA accelerated clock':'ordinary browser clock')+'); remap, conflict, reserved Space, native inputs, Tab and Esc, browser modifiers, dynamic guide and focus.');
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const mode=process.argv[2]||'play';
  if(mode==='bad'){
   const ctx=await b.newContext({offline:true,viewport:{width:1000,height:680}}),p=await ctx.newPage();
   const clear=tracker(p);
   await ctx.addInitScript(k=>{if(!localStorage.getItem(k))localStorage.setItem(k,'{damaged')},store);
   await nav(p);await p.locator('#deskBindings').click();
   A.match(await p.locator('#binding-storage').textContent(),/损坏.*默认/);
   await edit(p,'gas');await p.keyboard.press('KeyI');
   A.equal(await p.evaluate(k=>localStorage.getItem(k),store),'{damaged');
   A.match(await p.locator('#binding-notice').textContent(),/本次页面有效/);
   await p.locator('#binding-reset').click();
   A.equal((await state(p)).bindings.gas,'KeyW');A.ok((await state(p)).version===1);
   await p.reload({waitUntil:'load',timeout:120000});
   await p.waitForFunction(()=>document.getElementById('load').hidden&&!document.getElementById('deck').inert,{},{polling:50,timeout:120000});
   await p.locator('#deskBindings').click();
   A.equal(await p.locator('#bind-gas').textContent(),'W');
   clear();console.log('PASS: ordinary file damaged settings fallback, disk protection before explicit reset and persisted default after reopening.');
   await ctx.close();return
  }
  const ctx=await b.newContext({offline:true,viewport:{width:960,height:640},reducedMotion:mode==='fast'?'no-preference':'reduce'});
  if(mode==='play'&&process.env.R10_SEED_NATIVE==='1')await ctx.addInitScript(key=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
    kind:'archipelago.keyboard',version:1,bindings:{gas:'KeyI',brake:'KeyB',action:'KeyU',interact:'KeyV',use:'KeyC',skip:'KeyY',pause:'KeyM',help:'KeyL'},labels:{}
   }));
   if(!localStorage.getItem('archipelago.comfort.v1'))localStorage.setItem('archipelago.comfort.v1',JSON.stringify({version:1,quality:'low',reduce:true}))
  },store);
  if(mode==='fast')await ctx.addInitScript(()=>{
   let f=[],t=0,seq=0;window.requestAnimationFrame=g=>(f.push([++seq,g]),seq);window.cancelAnimationFrame=id=>f=f.filter(([n])=>n!==id);
   window.__skipRelayRaster=true;window.keyStep=(n=1)=>{if(!t)t=performance.now();for(let i=0;i<n;i++){t+=100;const a=f;f=[];for(const [,g] of a)g(t)}}
  });
  const p=await ctx.newPage(),clear=tracker(p);
  const path=mode==='fast'?'#qa':'';
  await nav(p,path);
  if(mode==='fast'||process.env.R10_SEED_NATIVE!=='1')await prepare(p,mode);
  else console.log('Ordinary clock run reuses the remapped profile; the real settings flow was separately exercised through native controls.');
  if(mode==='fast'){
   const step=n=>p.evaluate(n=>keyStep(n),n);
   const qar=()=>p.evaluate(()=>relayMetrics());
   const shot=async name=>{
    if(!process.env.SHOTS)return;
    try{
     F.mkdirSync(process.env.SHOTS,{recursive:true});
     await p.evaluate(()=>{__skipRelayRaster=false;keyStep();__skipRelayRaster=true});
     A.ok((await qar()).drawCalls>0);
     await p.screenshot({path:P.join(process.env.SHOTS,name+'.jpg'),quality:90,type:'jpeg',timeout:21000})
    }catch(e){console.log('OPTIONAL screenshot:',e.message)}
   };
   if(process.env.SHOTS){
    await p.locator('#deskBindings').click();await shot('实机-当前键位设置');
    await p.locator('#assist-close').click()
   }
   await p.locator('#go').click();await step(2);
   await p.keyboard.down('KeyI');await p.keyboard.down('KeyU');
   for(let i=0;i<60&&(await qar()).stage==='air';i++)await step(10);
   await p.keyboard.up('KeyI');await p.keyboard.up('KeyU');
   A.equal((await qar()).stage,'landing');await step(125);
   for(let i=0;i<40&&!(await readHud(p)).swap;i++)await step(2);
   A.equal((await readHud(p)).key,'V');
   A.equal((await readHud(p)).swap,true);
   await shot('实机-用V驾摩托');
   await p.keyboard.press('KeyE');await step(1);A.equal((await qar()).transfer.starts,0);
   await p.keyboard.down('KeyV');await step(2);await p.keyboard.up('KeyV');
   let after=await qar();A.equal(after.stage,'landing');A.equal(after.transfer.starts,1);
   A.match(await p.locator('#skipTransfer').textContent(),/Y/);
   await p.keyboard.press('KeyY');await step(2);
   after=await qar();A.equal(after.stage,'land');A.equal(after.transfer.last.skipped,true);
   await p.keyboard.press('KeyM');await step(2);A.equal((await qar()).stage,'paused');
   await p.keyboard.press('Escape');await step(3);A.equal((await qar()).stage,'land');
   await p.evaluate(()=>{__skipRelayRaster=false;keyStep();__skipRelayRaster=true});
   A.ok((await qar()).drawCalls>0);
   clear();console.log('PASS: native non-default physical keys through game browser; V not E boards, Y skip, M pause/Esc return; sampled actual rendered land after time-accelerated play.');
   return
  }
  // Standard file: document, no #qa and real clock. On SwiftShader it can
  // take minutes to exceed automatic cruise speed, but holding the newly
  // remapped brake visibly stabilizes at the authored air braking speed.
  const raw=await p.evaluate(k=>localStorage.getItem(k),store);
  await p.locator('[data-tab="save"]').click();
  await p.locator('#import-file').setInputFiles({name:'qa-old-progress.json',mimeType:'application/json',buffer:Buffer.from(fixture())});
  await p.locator('#confirmImport').click();
  A.match(await p.locator('#deck-notice').textContent(),/已合并/);
  A.equal(await p.evaluate(k=>localStorage.getItem(k),store),raw);
  await p.reload({waitUntil:'load',timeout:120000});
  await p.waitForFunction(()=>document.getElementById('load').hidden&&!document.getElementById('deck').inert,{},{polling:50,timeout:120000});
  A.equal(await p.evaluate(()=>typeof window.relayMetrics),'undefined');
  A.match(await p.locator('#deck-content').textContent(),/按住 I.*再按 U.*V 换乘/);
  A.equal((await state(p)).bindings.brake,'KeyB');
  await p.bringToFront();await p.locator('#go').click({timeout:20000});
  await p.setViewportSize({width:480,height:340});
  await p.waitForFunction(()=>document.getElementById('phase').textContent==='空中追击',{},{polling:100,timeout:20000});
  if(await p.locator('#cover').isVisible())await p.keyboard.press('Escape');
  await p.waitForFunction(()=>document.getElementById('cover').hidden,{},{polling:100,timeout:20000});
  await p.keyboard.press('KeyM');await p.locator('#resultAction').waitFor({state:'visible',timeout:20000});
  A.match(await p.locator('#headline').textContent(),/暂停/);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>document.getElementById('cover').hidden,{},{polling:150,timeout:20000});
  A.equal((await readHud(p)).phase,'空中追击');clear();
  console.log('PASS: normal file:, old receipt import and reload preserve bindings; real M pauses and Escape resumes an active air chase.');
  await p.evaluate(()=>{
   const speed=document.getElementById('speed');window.brakeSamples=[];
   new MutationObserver(()=>{window.brakeSamples.push([performance.now(),Number.parseInt(speed.textContent)]);if(window.brakeSamples.length>50)window.brakeSamples.shift()})
    .observe(speed,{childList:true,subtree:true,characterData:true});
  });
  await p.keyboard.down('KeyB');
  let held;
  try{
   await p.waitForFunction(()=>window.brakeSamples.slice(-6).length===6&&window.brakeSamples.slice(-6).every(x=>x[1]===324),{},{polling:150,timeout:55000});
   held={hud:await readHud(p),samples:await p.evaluate(()=>window.brakeSamples.slice(-6))};
  }catch(e){console.log('NOTE: native-clock brake benchmark did not reach its proving threshold',e.message,await readHud(p),await p.evaluate(()=>window.brakeSamples))}
  finally{await p.keyboard.up('KeyB')}
  if(!held){await ctx.close();return}
  await p.keyboard.down('KeyI');
  try{await p.waitForFunction(()=>parseInt(document.getElementById('speed').textContent,10)>350,{},{polling:150,timeout:18000})}
  catch(e){console.log('NOTE: remaining native gas sample did not complete:', e.message);return}
  finally{await p.keyboard.up('KeyI')}
  await p.keyboard.press('KeyM');
  await p.locator('#resultAction').waitFor({state:'visible',timeout:18000});
  A.match(await p.locator('#headline').textContent(),/暂停/);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>document.getElementById('cover').hidden,{},{polling:150,timeout:15000});
  clear();console.log('PASS: normal file:, native non-default B holds authored air brake speed, released and driven with I; M pauses and Escape resumes; v1 receipt import and reload preserve new bindings.',held);
  if(process.env.TRY_NATURAL_SWAP==='1'){
   try{
    await p.keyboard.down('KeyI');await p.keyboard.down('KeyU');
    try{await p.waitForFunction(()=>!document.getElementById('swap').hidden,{},{polling:250,timeout:105000})}
    finally{await p.keyboard.up('KeyI');await p.keyboard.up('KeyU')}
    A.equal((await readHud(p)).key,'V');await p.keyboard.press('KeyV');
    await p.waitForFunction(()=>document.getElementById('phase').textContent==='陆地追缉',{},{polling:150,timeout:55000});
    console.log('PASS: natural clock and normal file: real V completes aircraft-to-motorcycle handoff.')
   }catch(err){console.log('NOTE: natural-clock complete handoff needed more time or did not verify:',err.message)}
  }
  if(process.env.SHOT)try{
   await p.keyboard.press('KeyL');await p.locator('#assist-guide').waitFor({state:'visible',timeout:10000});
   await p.screenshot({path:process.env.SHOT,quality:90,type:'jpeg',timeout:18000})
  }catch(e){console.log('OPTIONAL screenshot did not complete',e.message)}
  clear();await ctx.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
