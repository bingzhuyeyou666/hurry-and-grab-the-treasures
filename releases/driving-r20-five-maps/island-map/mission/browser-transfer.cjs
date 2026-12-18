const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),A=require('node:assert/strict');
const at=pathToFileURL(path.resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href,errs=[],remote=[],dir=process.env.SHOTS;
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 if(dir)fs.mkdirSync(dir,{recursive:true});
 async function page(reducedMotion='no-preference',hash='#qa'){
  const c=await b.newContext({viewport:{width:1360,height:780},offline:true,reducedMotion});const p=await c.newPage()
  p.on('pageerror',e=>errs.push(String(e)));p.on('console',x=>{if(x.type()==='error')errs.push(x.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
  if(hash)await p.addInitScript(()=>{
   let now=0,queue=[],id=0;
   window.requestAnimationFrame=fn=>{queue.push([++id,fn]);return id}
   window.cancelAnimationFrame=i=>{queue=queue.filter(q=>q[0]!==i)}
   window.tick=(ms=100)=>{if(!now)now=performance.now();now+=ms;const q=queue;queue=[];for(const [,f] of q)f(now)};
   window.key=(code,on,repeat=false)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,repeat}))
   window.__skipRelayRaster=true
  });
  await p.goto(at+hash,{waitUntil:'load',timeout:130000});
  await p.locator('#load').waitFor({state:'hidden',timeout:130000});
  A.equal(await p.locator('#err').isVisible(),false);
  return {c,p}
 }
 const x=await page(),p=x.p;
 const key=(p,k,d,r=false)=>p.evaluate(([k,d,r])=>window.key(k,d,r),[k,d,r])
 const click=(p,s)=>p.evaluate(s=>document.querySelector(s).click(),s)
 const state=p=>p.evaluate(()=>relayMetrics())
 const advance=(p,n=1,ms=100)=>p.evaluate(([n,ms])=>{for(let i=0;i<n;i++)tick(ms);return relayMetrics()},[n,ms])
 const until=(p,cond,limit=7000,ms=100)=>p.evaluate(([cond,limit,ms])=>{
  const wanted=Function('m','return '+cond);
  let j=0,s=relayMetrics();
  while(!wanted(s)&&j++<limit){tick(ms);s=relayMetrics()}
  if(!wanted(s))throw Error('No '+cond+' '+JSON.stringify(s));return s
 },[cond,limit,ms])
 const press=async(p,k)=>{await key(p,k,true);await advance(p);await key(p,k,false);return advance(p)}
 async function ready(p){
  await click(p,'#go');await key(p,'KeyW',true);await key(p,'KeyF',true);
  await until(p,"m.stage==='landing'",160);
  await key(p,'KeyW',false);await key(p,'KeyF',false);
  return until(p,"m.stage==='landing'&&m.transfer.exit?.ready===true",250)
 }
 async function frame(p,name){
  const selected=!!dir&&(!process.env.ONLY_FRAME||new RegExp(process.env.ONLY_FRAME).test(name));
  const rerender=process.env.PERF_FAST!=='1'||selected;
  const s=await p.evaluate(rerender=>{__skipRelayRaster=!rerender;tick(8.333);tick(8.334);__skipRelayRaster=true;return relayMetrics()},rerender);
  if(rerender)A.ok(s.raster>0&&s.drawCalls>0,'missing actual WebGL raster');
  if(selected)await p.screenshot({path:path.join(dir,name+'.jpg'),quality:91,timeout:120000,animations:'disabled'});
  return s;
 }
 const visible=(m,kind,clip)=>{
  const d=m.transfer.render,c=d?.camera;
  A.equal(d?.kind,kind);A.equal(d.clip,clip)
  A.ok(c?.head&&c?.subject&&d.joints.HandR&&d.joints.FootL)
  A.ok(Math.abs(c.head[0])<.83&&Math.abs(c.head[1])<.82&&c.head[2]<1,
   'camera must actually show the head '+JSON.stringify(d));
  A.ok(Math.hypot(...c.eye.map((v,i)=>v-d.origin[i]))>1.53,'camera too close to vehicle origin')
 }
 await ready(p);
 A.match(await p.locator('#swap').textContent(),/已停稳/)
 const landReady=await frame(p,'01-摩托等待');await key(p,'KeyE',true);
 let m=await advance(p,4);A.equal(m.stage,'landing');A.equal(m.transfer.starts,1);
 A.equal(m.tick,landReady.tick);A.equal(await p.locator('#skipTransfer').isVisible(),true);
 await key(p,'KeyE',true,true);await advance(p,1);await key(p,'KeyE',false);
 m=await frame(p,'02-摩托步行');visible(m,'bike','ShortRunLoop');
 A.equal(m.transfer.starts,1);A.equal(m.tick,landReady.tick)
 m=await until(p,"m.transfer.render?.clip==='BikeMount'&&m.transfer.render.u>=.17",180,33.333)
 const q1=m.transfer.render.joints;
 await frame(p,'03-摩托扶把');
 await press(p,'KeyP');const paused=await state(p);A.equal(paused.stage,'paused');
 m=await advance(p,21);A.equal(m.tick,paused.tick);A.equal(m.transfer.land.t,paused.transfer.land.t);
 await press(p,'Escape');
 await until(p,"m.transfer.render?.clip==='BikeMount'&&m.transfer.render.u>=.60",65,33.333);
 m=await frame(p,'04-摩托跨腿');visible(m,'bike','BikeMount')
 const q2=m.transfer.render.joints;
 A.ok(Math.hypot(...q2.FootR.map((v,i)=>v-q1.FootR[i]))>.12,'right leg did not actually animate');
 await until(p,"m.stage==='land'",70,100);m=await frame(p,'05-摩托操控');
 A.equal(m.player.kind,1);A.equal(m.transfer.last.skipped,false);A.equal(m.seaTicks,0);
 await key(p,'KeyW',true);await until(p,'m.dockReady',5000);
 await key(p,'KeyW',false);await until(p,'m.enemyAtDock',5000)
 await press(p,'KeyE');m=await state(p);A.equal(m.stage,'dock');A.equal(m.seaTicks,0);A.equal(m.left,120);
 await until(p,'m.stageTick>=245',100);m=await frame(p,'06-码头接近浮台');visible(m,'ski','ShortRunLoop')
 await until(p,"m.transfer.render?.clip==='SkiDockMount'&&m.transfer.render.u>=.05",45,33.33)
 m=await frame(p,'07-水艇踏板');visible(m,'ski','SkiDockMount')
 const f=m.transfer.render.joints.FootR;
 await until(p,"m.transfer.render?.clip==='SkiDockMount'&&m.transfer.render.u>=.52",45,33.33)
 m=await frame(p,'08-水艇跨鞍');visible(m,'ski','SkiDockMount')
 A.ok(Math.hypot(...m.transfer.render.joints.FootR.map((v,i)=>v-f[i]))>.11);
 A.equal(m.seaTicks,0);A.equal(m.left,120)
 await until(p,"m.stage==='sea'",40,16.6666667);m=await state(p)
 A.equal(m.player.kind,5);A.equal(m.seaTicks,0);A.equal(m.left,120);A.equal(m.transfer.dock.skip,false);
 await key(p,'KeyW',true);const drive=await advance(p,6);await key(p,'KeyW',false);
 A.ok(drive.player.speed>0&&drive.seaTicks>0);await frame(p,'09-外湾重新可操控')
 console.log('PASS: 2 distinct mount skeletons sampled, gait then mount, projected head, no double E, pause stable, fuel starts at 120.0s, W available');
 // Skip on bike: game positions/settled progress unchanged. Skip on dock: original sea checkpoint and full fuel.
 await press(p,'KeyP');await click(p,'#restart');
 await key(p,'KeyF',true);await key(p,'KeyW',true);await until(p,"m.stage==='landing'",160);
 await key(p,'KeyF',false);await key(p,'KeyW',false);await until(p,'m.transfer.exit?.ready===true',235);
 await press(p,'KeyE');await press(p,'KeyK');m=await state(p);
 A.equal(m.stage,'land');A.equal(m.transfer.starts,1);A.equal(m.transfer.last.skipped,true);A.equal(m.progress.balance,0)
 await key(p,'KeyW',true);await until(p,'m.dockReady',5000);await key(p,'KeyW',false);
 await until(p,'m.enemyAtDock',6000);await press(p,'KeyE');
 m=await state(p);A.equal(m.stage,'dock');
 A.equal(await p.locator('#skipTransfer').isVisible(),true);
 await click(p,'#skipTransfer');m=await advance(p,1,16.6667);
 A.equal(m.stage,'sea');A.equal(m.left,120);A.equal(m.player.x,749);A.equal(m.player.z,444);
 A.equal(m.transfer.dock.skip,true);A.equal(m.progress.balance,0);
 await x.c.close()
 const y=await page('reduce');await ready(y.p);A.equal((await state(y.p)).comfort.reduce,true);
 m=await press(y.p,'KeyE');A.equal(m.stage,'land');A.equal(m.transfer.land,null);
 await key(y.p,'KeyW',true);await until(y.p,'m.dockReady',5000);await key(y.p,'KeyW',false);
 await until(y.p,'m.enemyAtDock',6000)
 await key(y.p,'KeyE',true);await advance(y.p,1);await key(y.p,'KeyE',false);m=await advance(y.p,1);
 A.equal(m.stage,'sea');A.equal(m.left,120);A.equal(m.transfer.dock.skip,true);
 await y.c.close();
 const normal=await page('no-preference','');
 A.equal(await normal.p.locator('#go').isVisible(),true);
 await normal.c.close();
 A.deepEqual(remote,[]);A.deepEqual(errs,[]);
 console.log('PASS: keyboard and button skip, OS reduced motion, normal file: startup, original checkpoints, 0 HTTP requests and JS errors.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
