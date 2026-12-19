/* Replays the actual mission with accelerated visual ticks. The actual WebAudio
   graph, trusted DOM gestures, analyser clock, mute and recording are not mocked. */
const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs'),{pathToFileURL}=require('node:url');
const app=pathToFileURL(P.join(__dirname,'../群岛追缉-寻宝收藏.html')).href;
const out=process.env.EVIDENCE, errors=[],http=[],samples={};
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required']});
 try{
 if(out)F.mkdirSync(out,{recursive:true});
 async function page(reducedMotion='no-preference'){
  const c=await browser.newContext({viewport:{width:1330,height:760},reducedMotion,offline:true});const p=await c.newPage();
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url())})
  await p.addInitScript(()=>{
   let t=0,q=[],id=0;
   window.requestAnimationFrame=f=>(q.push([++id,f]),id);window.cancelAnimationFrame=k=>q=q.filter(([i])=>i!==k);
   window.jump=(ms=100)=>{if(!t)t=performance.now();t+=ms;const tasks=q;q=[];tasks.forEach(([,f])=>f(t))};
   window.key=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
   window.__skipRelayRaster=true
  })
  await p.goto(app+'#qa',{waitUntil:'load',timeout:120000});await p.locator('#load').waitFor({state:'hidden',timeout:120000});
  A.equal(await p.locator('#err').isVisible(),false);return {p,c}
 }
 const snap=p=>p.evaluate(()=>relayAudioSnapshot());
 const read=p=>p.evaluate(()=>relayMetrics());
 const tap=(p,k)=>p.evaluate(k=>{key(k,true);jump(17);key(k,false);jump(17);return relayMetrics()},k);
 const click=(p,id)=>p.evaluate(id=>document.getElementById(id).click(),id);
 const key=(p,k,on)=>p.evaluate(([k,on])=>key(k,on),[k,on]);
 const tick=(p,ms=100)=>p.evaluate(ms=>{jump(ms);return relayMetrics()},ms);
 const go=(p,cond,max=5000,ms=100)=>p.evaluate(([cond,n,ms])=>{
  let i=0,s=relayMetrics(),yes=Function('m','return '+cond);
  while(!yes(s)&&i++<n){jump(ms);s=relayMetrics()}
  if(!yes(s))throw Error('Stage not reached: '+cond+' '+JSON.stringify(s));return s;
 },[cond,max,ms]);
 const measure=(p,label,n=9)=>p.evaluate(async ([label,n])=>{
  const rows=[];
  for(let i=0;i<n;i++){
   await new Promise(r=>setTimeout(r,38));rows.push(relayAudioSnapshot())
  }
  return {label,peak:Math.max(...rows.map(r=>r.peak)),rms:rows.reduce((a,b)=>a+b.rms,0)/rows.length,
    bands:Object.fromEntries(['bottom','body','presence','air'].map(q=>[q,rows.reduce((a,b)=>a+((b.bands||{})[q]||0),0)/rows.length])),last:rows.at(-1)}
 },[label,n]);
 async function photograph(p,label){
  if(!out||label.startsWith('01-'))return; // Keep the scan proof in the raw draw/DOM/spectrum log; no cloud-heavy image gate.
  await p.evaluate(()=>{__skipRelayRaster=false;jump(17);__skipRelayRaster=true;});
  try{await p.screenshot({path:P.join(out,label+'.jpg'),quality:92,timeout:22000,animations:'disabled'});}
  catch(err){console.log('IMAGE TIMEOUT',label,String(err).split('\n')[0]);}
 }
 const active=async(p,kind,label)=>{
  const a=await measure(p,label);
  A.equal(a.last.type,kind);A.equal(a.last.loops,1);
  A.ok(a.peak>.006&&a.peak<.72, label+' audio '+JSON.stringify(a));
  A.ok(a.rms>.002);
  samples[label]=a;console.log('PLAYING',label,JSON.stringify(a));
  return a
 };
 const quiet=async(p,label)=>{
  await p.waitForTimeout(270);
  const a=await snap(p);A.equal(a.loops,0);A.equal(a.voices,0);A.ok(a.peak<.001,label+' '+JSON.stringify(a));
  samples[label]=a;console.log('QUIET',label,JSON.stringify(a));return a;
 }
 async function startLand(p,kind){
  await click(p,'go');await key(p,'KeyW',true);await key(p,'KeyF',true);
  await go(p,"m.stage==='landing'",180);await key(p,'KeyW',false);await key(p,'KeyF',false);
  if(!(await read(p)).transfer.exit?.ready){await go(p,"m.transfer.exit!==null",170);await tap(p,'KeyK');}
  await go(p,"m.transfer.exit?.ready",120);
  await tap(p,kind===2?'Digit2':'Digit1');await tap(p,'KeyE');
  if((await read(p)).stage==='landing')await tap(p,'KeyK');
  A.equal((await read(p)).stage,'land');A.equal((await read(p)).player.kind,kind);
 }
 async function landedFromAir(p,kind){
  await key(p,'KeyF',true);await key(p,'KeyW',true);
  await go(p,"m.stage==='landing'",220);await key(p,'KeyF',false);await key(p,'KeyW',false);await go(p,"m.transfer.exit!==null",155);
  await quiet(p,'视觉离座无循环');
  await tap(p,'KeyK');await go(p,'m.transfer.exit?.ready',120);
  await tap(p,kind===2?'Digit2':'Digit1');await tap(p,'KeyE');
  if((await read(p)).stage==='landing')await tap(p,'KeyK');
  A.equal((await read(p)).player.kind,kind)
 }
 const pos=await page(),p=pos.p;
 let v=await snap(p);A.equal(v.enabled,false);A.equal(v.unlocked,false);A.equal(v.state,'idle');
 await p.locator('#audio').evaluate(e=>e.click());v=await snap(p);
 A.equal(v.enabled,true);A.equal(v.unlocked,false);A.equal(v.state,'idle');
 await p.locator('#audio').click();A.equal((await snap(p)).enabled,false);
 await p.locator('#audio').click();
 await p.waitForFunction(()=>relayAudioSnapshot().unlocked&&relayAudioSnapshot().enabled,{}, {polling:50,timeout:5000});
 console.log('PASS: first open and synthetic toggle have no AudioContext; real game button unlocks.')
 if(out){
  await p.evaluate(()=>{
   const media=relayAudioRecording();if(!media||media.getAudioTracks().length!==1)throw Error('No exact mix recording stream');
   const rec=new MediaRecorder(media,{mimeType:'audio/webm;codecs=opus'}),chunks=[];
   window.savedAudio=new Promise(resolve=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    rec.onstop=()=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks,{type:'audio/webm'}))}});
   window.stopAudioRecord=()=>rec.stop();
   window.recordStart=performance.now();rec.start(100);
  });
 }
 await p.locator('#go').click();await key(p,'KeyW',true);await go(p,'m.player.speed>4',70);await tick(p);
 const air=await active(p,'air','飞机动力');
 // Muting does not affect visual feedback or progress. No probe switches the action machine.
 const flown=(await read(p)).tick;await p.locator('#audio').click();await tick(p);
 await quiet(p,'空中静音');A.ok((await read(p)).tick>flown);
 await p.locator('#audio').click();await tick(p);await active(p,'air','空中重新开声');
 await landedFromAir(p,1);A.equal((await snap(p)).lastCue,'swap');
 await key(p,'KeyW',true);await go(p,'m.player.speed>2.70',130);await tick(p);
 const bike=await active(p,'bike','摩托动力');
 // Actual pause button then focus-loss lifecycle at the real page boundary.
 await p.locator('#pause').click();A.equal((await read(p)).stage,'paused');await quiet(p,'摩托暂停');
 const same=(await read(p)).tick;await tick(p);A.equal((await read(p)).tick,same);
 await p.locator('#resultAction').click();await tick(p);
 await key(p,'KeyW',true);
 await p.evaluate(()=>dispatchEvent(new Event('blur')));await quiet(p,'摩托失焦');
 await p.bringToFront();await p.evaluate(()=>dispatchEvent(new Event('focus')));await tick(p);
 await key(p,'KeyW',true);await active(p,'bike','焦点恢复');await go(p,'m.inventory==="scan"',3600);
 let a=await snap(p);console.log('PICKUP',JSON.stringify(a));A.equal(a.lastCue,'pickup');await p.waitForTimeout(270);
 await tap(p,'KeyG');a=await snap(p);A.equal(a.lastCue,'use');A.ok((await read(p)).scanTicks>0);
 await photograph(p,'01-道具扫描文字同步');
 await key(p,'KeyW',true);await go(p,'m.dockReady',6200);await key(p,'KeyW',false);
 await go(p,'m.enemyAtDock',6100);await tap(p,'KeyE');
 A.equal((await read(p)).stage,'dock');A.equal((await snap(p)).type,null);
 await quiet(p,'码头过场无循环');
 await go(p,'m.stage==="sea"',90);A.equal((await read(p)).left,120);A.equal((await snap(p)).lastCue,'swap');
 await active(p,'ski','跨艇就位');await key(p,'KeyW',true);await go(p,'m.player.speed>3.3',150);await tick(p);
 const ski=await active(p,'ski','单人艇动力');
 const relative=x=>x.bands.air/Math.max(.000001,x.bands.bottom+x.bands.body+x.bands.presence+x.bands.air)
 A.ok(Math.abs(relative(ski)-relative(bike))>.028,'水艇/摩托相对高频无可测差异 '+JSON.stringify({bike:bike.bands,ski:ski.bands}));
 await key(p,'KeyW',false);
 await go(p,'m.seaTicks>=6900',1300);
 await p.waitForTimeout(360);await tick(p,8.333);
 if((await snap(p)).lastWarning===null){await p.waitForTimeout(350);await tick(p,8.333)}
 let alert=await snap(p);A.equal(alert.lastWarning,5);A.equal(await p.locator('#lap').getAttribute('data-fuel'),'critical')
 await photograph(p,'02-末5秒可见燃油提醒');
 await p.locator('#pause').click();await tick(p,8.333);await quiet(p,'海上末秒暂停');
 let count=(await snap(p)).cues;
 await p.locator('#resultAction').click();await tick(p,8.333);
 A.equal((await snap(p)).lastWarning,5);A.equal((await snap(p)).cues,count);
 await go(p,'m.seaTicks>=6960',30);await p.waitForTimeout(660);await tick(p,8.333);
 A.equal((await snap(p)).lastWarning,4);
 if(out){
  const native=await p.evaluate(async()=>{const seconds=(performance.now()-recordStart)/1000;stopAudioRecord();return {base64:await savedAudio,seconds}})
  F.writeFileSync(P.join(out,'实机-驾驶声与提示原始回放.webm'),Buffer.from(native.base64,'base64'));
  console.log('MIX RECORDING',native.seconds)
 }
 await go(p,'m.stage==="lost"',100);await quiet(p,'结算停止循环');
 await pos.c.close()
 const tr=await page('reduce'),t=tr.p;
 await t.locator('#audio').click();await t.waitForFunction(()=>relayAudioSnapshot().unlocked,{}, {polling:50,timeout:6000});
 await startLand(t,2);await key(t,'KeyW',true);await go(t,'m.player.speed>2.45',110);await tick(t);
 await active(t,'truck','皮卡动力');
 await go(t,"m.player.road==='AS'&&m.player.cursor>=418",4200);
 // Existing closed lane, not an injected crash.
 await t.evaluate(()=>{for(let i=0;i<220&&!relayMetrics().stalled;i++){
  const lat=relayMetrics().player.lateral;key('KeyD',lat<.90);key('KeyA',lat>1.01);jump();
 }key('KeyD',false);key('KeyA',false);});
 let m=await read(t);
 A.equal(m.stalled,'valley-crates');A.equal((await snap(t)).lastCue,'stalled');
 A.match(await t.locator('#engineState').textContent(),/熄火.*E/);
 A.equal(await t.locator('#impact').evaluate(e=>getComputedStyle(e).display),'none')
 await photograph(t,'03-减少动效时熄火文字明确');
 await t.locator('#audio').click();await quiet(t,'停机后保持静音');
 await tap(t,'KeyE');m=await read(t);
 A.equal(m.stalled,null);A.equal(m.counts.restarted,1);A.match(await t.locator('#engineState').textContent(),/已重启/);
 await t.locator('#assistSettings').click();
 const slider=t.locator('#comfort-volume');await slider.focus();await t.keyboard.press('Home');
 for(let i=0;i<16;i++)await t.keyboard.press('ArrowRight');
 A.equal((await snap(t)).volume,.16);
 await photograph(t,'04-静音仍可改变音量');
 await t.reload({waitUntil:'load',timeout:120000});await t.locator('#load').waitFor({state:'hidden',timeout:120000});
 a=await snap(t);A.equal(a.enabled,false);A.equal(a.volume,.16);A.equal(a.state,'idle');
 await tr.c.close()
 A.deepEqual(errors,[]);A.deepEqual(http,[]);
 if(out)F.writeFileSync(P.join(out,'实机音频样本.json'),JSON.stringify(samples,null,2));
 console.log('PASS: real Chromium four engines, actual event route, mute/pause/blur, timed distinct output, 120.0s and 5→4 countdown no duplicate, reduced-motion visual rescue, persistence. 0 HTTP/JS errors.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
