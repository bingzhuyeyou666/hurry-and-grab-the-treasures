const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const main=pathToFileURL(path.resolve(__dirname,'../../群岛追缉-候选试玩.html')).href;
const errs=[],reqs=[],shots=process.env.SHOTS;
const qstats=(p)=>p.evaluate(()=>({v:[innerWidth,innerHeight],width:document.querySelector('canvas').width,height:document.querySelector('canvas').height,right:getComputedStyle(document.getElementById('labels')).right,icon:document.getElementById('audio').getAttribute('aria-pressed')}));
async function session(b,viewport,qa=false){
 const ctx=await b.newContext({offline:true,viewport});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('CONTEXT_LOST_WEBGL'))errs.push(m.text())});
 p.on('request',r=>{if(/^https?:/.test(r.url()))reqs.push(r.url())})
 if(qa)await p.addInitScript(()=>{
  let queue=[],t=0,seq=0;
  window.requestAnimationFrame=fn=>{queue.push([++seq,fn]);return seq};
  window.cancelAnimationFrame=k=>{queue=queue.filter(([id])=>k!==id)};
  window.advance=(n=1)=>{if(!t)t=performance.now();for(let i=0;i<n;i++){t+=100;const q=queue;queue=[];for(const [,f] of q)f(t)}};
  window.key=(code,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code}));
  window.__skipRelayRaster=true;
 })
 const t=performance.now()
 await p.goto(main+(qa?'#qa':''),{waitUntil:'load',timeout:150000});
 await p.locator('#load').waitFor({state:'hidden',timeout:150000});
 assert.equal(await p.locator('#err').isVisible(),false);
 return {p,ctx,coldMs:Math.round(performance.now()-t)}
}
async function paint(p,name,qa=false){
 if(qa)await p.evaluate(()=>{window.__skipRelayRaster=false;advance();window.__skipRelayRaster=true})
 if(shots)await p.screenshot({path:path.join(shots,name+'.jpg'),quality:89,timeout:120000,animations:'disabled'})
}
async function inside(p,selectors){
 for(const q of selectors){
  const result=await p.evaluate(q=>{
   const r=document.querySelector(q).getBoundingClientRect();
   return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1;
  },q);assert.ok(result,q+' extends beyond viewport')
 }
}
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 if(shots)fs.mkdirSync(shots,{recursive:true})
 const draws={}
 for(const [w,h] of [[1280,720],[1920,1080],[3440,1440]]){
  const n=await session(b,{width:w,height:h});const p=n.p;
  assert.equal(await p.locator('#audio').getAttribute('aria-pressed'),'false')
  await inside(p,['#go','#deck-notice','#labels','#preview-vehicles'])
  const d=await qstats(p);draws[w]=d;
  console.log('normal-cold-'+w,n.coldMs,JSON.stringify(d));
  await n.ctx.close()
 }
 const qa=await session(b,{width:1280,height:720},true),a=qa.p;
 await a.locator('#skipGuide').click();assert.equal(await a.locator('.assist-nudge').count(),0)
 await a.keyboard.press('h');assert.equal(await a.locator('#assist-guide').isVisible(),true)
 await a.keyboard.press('Escape');assert.equal(await a.locator('#assist-panel').isVisible(),false)
 await a.locator('#assistSettings').click()
 await a.locator('#comfort-quality').selectOption('low')
 await a.locator('#comfort-reduce').check()
 assert.equal(await a.evaluate(()=>getComputedStyle(document.getElementById('impact')).display),'none');
 assert.ok((await qstats(a)).width<draws[1280].width)
 await paint(a,'设置与说明',true)
 await a.reload({waitUntil:'load',timeout:150000});
 await a.locator('#load').waitFor({state:'hidden',timeout:150000})
 assert.equal(await a.locator('.assist-nudge').count(),0)
 await a.locator('#assistSettings').click()
 assert.equal(await a.locator('#comfort-quality').inputValue(),'low')
 assert.equal(await a.locator('#comfort-reduce').isChecked(),true)
 await a.locator('#comfort-quality').selectOption('standard')
 await a.locator('#comfort-guide').check()
 await a.locator('#assist-close').click()
 await paint(a,'720p-首次备战',true);
 const guide=await a.locator('.assist-nudge').textContent();assert.match(guide,/按住 W/);
 await a.evaluate(()=>{
  document.getElementById('go').click();key('KeyW',true);key('KeyF',true);
  let j=0;while(relayMetrics().stage==='air'&&j++<160)advance();
  key('KeyW',false);key('KeyF',false);j=0;
  while(relayMetrics().stage==='landing'&&relayMetrics().stageTick<660&&j++<170)advance();
 });
 await paint(a,'720p-首次换乘',true);
 await inside(a,['#nextAction','#swap','#nextKey']);
 assert.equal(await a.locator('#nextKey').textContent(),'E');
 assert.match(await a.locator('#swap').textContent(),/已停稳/)
 const initial=await a.evaluate(()=>relayMetrics());assert.equal(initial.stage,'landing')
 await a.evaluate(()=>{key('KeyE',true);advance();key('KeyE',false);advance()});
 assert.equal(await a.evaluate(()=>relayMetrics().stage),'land')
 await a.setViewportSize({width:1920,height:1080})
 await a.waitForFunction(()=>innerWidth===1920&&document.getElementById('view').clientWidth===1920)
 await inside(a,['#player','#enemy','#goal','#labels','#slot']);
 await a.setViewportSize({width:3440,height:1440});
 await a.waitForFunction(()=>innerWidth===3440&&document.getElementById('view').clientWidth===3440)
 const hot=await qstats(a);assert.deepEqual([hot.width,hot.height],[draws[3440].width,draws[3440].height])
 console.log('hot-resize-standard',JSON.stringify(hot))
 await paint(a,'3440超宽-陆地HUD',true);
 await inside(a,['#player','#enemy','#goal','#labels','#slot']);
 // Synthetic GPU context failure through Chromium's standard WebGL test extension, while already paused.
 const tick=await a.evaluate(()=>{
  key('KeyP',true);key('KeyP',false);advance();
  const q=relayMetrics();if(q.stage!=='paused')throw Error('Expected paused before context loss');
  const gl=document.querySelector('canvas').getContext('webgl2'),extension=gl.getExtension('WEBGL_lose_context');
  if(!extension)throw Error('GPU context test unavailable');extension.loseContext();return q.tick
 });
 await a.locator('#safeReload').waitFor({state:'visible',timeout:20000});
 const halted=await a.evaluate(()=>{advance(36);return relayMetrics()});
 assert.equal(halted.stage,'paused');assert.equal(halted.tick,tick);assert.equal(halted.comfort.contextLost,true);
 console.log('PASS: candidate 720p first guide and visible E, actual swap, ultrawide layout, forced GPU loss stays paused at tick '+tick)
 await qa.ctx.close();
 assert.deepEqual(reqs,[]);assert.deepEqual(errs,[])
 console.log('PASS: final polish; no HTTP calls or unexpected page/console errors outside deliberately lost WebGL.')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
