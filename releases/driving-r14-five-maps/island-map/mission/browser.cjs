const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1120,height:680},offline:true})
  const errors=[],requests=[]
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  await p.addInitScript(()=>{
   let now=0,queue=[],id=0
   window.requestAnimationFrame=fn=>{queue.push([++id,fn]);return id}
   window.cancelAnimationFrame=i=>{queue=queue.filter(a=>a[0]!==i)}
   window.jumpFrame=(ms=100)=>{if(!now)now=performance.now();now+=ms;const q=queue;queue=[];for(const [,f] of q)f(now)}
   window.keyDown=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
   window.__skipRelayRaster=true
  })
  const game=pathToFileURL(path.resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href
  await p.goto(game+'#qa',{waitUntil:'load',timeout:120000})
  await p.waitForFunction(()=>relayMetrics?.().stage==='ready'&&document.getElementById('load').hidden,{},{timeout:120000,polling:50})
  await p.waitForFunction(()=>relayMetrics().vegetation,{}, {timeout:30000,polling:50});
  const state=()=>p.evaluate(()=>relayMetrics())
  const act=async(key,down)=>p.evaluate(([key,down])=>keyDown(key,down),[key,down])
  const press=async key=>{await act(key,true);await p.evaluate(()=>jumpFrame());await act(key,false);await p.evaluate(()=>jumpFrame())}
  const click=selector=>p.evaluate(sel=>document.querySelector(sel).click(),selector)
  const go=(cond,max=9000)=>p.evaluate(([cond,max])=>{
   // Query only the public QA readout to choose when to stop; advance through real UI events.
   const predicate=Function('m','return '+cond);let s=relayMetrics(),i=0
   while(!predicate(s)&&i++<max){jumpFrame();s=relayMetrics()}
   if(!predicate(s))throw Error('Stage did not reach '+cond+': '+JSON.stringify(s))
   return s;
  },[cond,max])
  const frame=async (label,expect)=>{
   const m=await p.evaluate(()=>{
    window.__skipRelayRaster=false;jumpFrame(16.7);window.__skipRelayRaster=true
    return relayMetrics()
   });
   assert.ok(m.raster>0&&m.drawCalls>0);
   if(expect!==undefined){
    assert.equal(m.player.kind,expect)
    assert.equal(m.formalHero,true)
    assert.ok(m.heroModels[0].some(n=>n.startsWith('hero:')),JSON.stringify(m.heroModels))
    assert.ok(m.actualModels[0].some(n=>n.startsWith('fleet:')),JSON.stringify(m.actualModels))
   }
   console.log(label, m.stage, m.circle, m.island, m.player.road, m.actualModels, m.scans, m.left, m.reason)
   if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,label+'.jpg'),timeout:120000,quality:89,animations:'disabled'})
   return m
  }
  if(process.env.SHOTS)fs.mkdirSync(process.env.SHOTS,{recursive:true});
  assert.equal(await p.locator('#err').isVisible(),false)
  await click('#go');await act('KeyW',true);await act('KeyF',true)
  let m=await go("m.stage==='landing'",150)
  assert.equal(m.mode,'disabled');assert.equal(m.circle,0);assert.equal(m.island,'A')
  await act('KeyF',false);await act('KeyW',false)
  await go("m.stage==='landing'&&m.stageTick>=452",160);await frame('01-aircraft',0)
  await go('m.transfer.exit?.ready===true',230);assert.equal((await frame('05-hero-standing',0)).heroModels[0][0],'hero:transfer');await press('Digit1');await press('KeyE');await go("m.stage==='land'",80);assert.equal((await state()).stage,'land')
  await act('KeyW',true)
  await go("m.player.x>354&&m.player.x<445&&m.player.z>213&&m.player.z<280",4000)
  m=await frame('02-road',1)
  assert.ok(m.actualModels[1].includes('fleet:pickup-v04'),JSON.stringify(m))
  assert.ok(Object.values(m.scans).some(n=>n>0),JSON.stringify(m.scans))
  m=await go('m.dockReady',5200);assert.equal(m.stage,'land');assert.equal(m.enemyAtDock,false)
  await act('KeyW',false);await press('KeyE');assert.equal((await state()).stage,'land')
  assert.equal((await go('m.enemyAtDock',6000)).counts.aiStops,0);await press('KeyE');assert.equal((await state()).stage,'dock')
  await go("m.stage==='sea'",100);assert.equal((await state()).player.kind,5)
  // Pause without consuming simulation time. Then let a full 120 s elapse without pursuing.
  await press('KeyP');const onPause=await state()
  await p.evaluate(()=>{for(let j=0;j<400;j++)jumpFrame()})
  assert.equal((await state()).seaTicks,onPause.seaTicks);await press('Escape')
  m=await go("m.stage==='lost'",1300);assert.equal(m.seaTicks,7200);assert.equal(m.reason,'fuel');
  assert.equal(m.settled.points,0);assert.equal(m.progress.balance,0)
  assert.match(await p.locator('#headline').textContent(),/失败/);
  await press('KeyR');m=await state();assert.equal(m.stage,'sea');assert.ok(m.seaTicks<=12)
  // Helmsman uses read-only position/heading plus physical control keys, without teleportation.
  m=await p.evaluate(()=>{
   for(let i=0;i<1195;i++){
    const m=relayMetrics(),p=m.player,e=m.enemy
    if(m.stage!=='sea')return m
    const dx=e.x-p.x,dz=e.z-p.z,desired=Math.atan2(dx,dz),err=Math.atan2(Math.sin(desired-p.h),Math.cos(desired-p.h))
    const near=Math.hypot(dx,dz)
    keyDown('KeyA',err>.09);keyDown('KeyD',err<-.09);
    keyDown('KeyS',Math.abs(err)>1.08 || (e.hp===0&&near>.4&&near<.9&&p.speed>1.15));
    keyDown('KeyW',Math.abs(err)<=1.08);keyDown('KeyF',true);
    jumpFrame()
   }
   return relayMetrics()
  })
  console.log('sea recovery',m)
  assert.equal(m.stage,'won');assert.equal(m.reason,'sea-recovery');assert.equal(m.enemy.hp,0);assert.ok(m.gap<=8);assert.equal(m.progress.balance,100);assert.equal(m.progress.stats.runs,2)
  await frame('03-water',5)
  assert.match(await p.locator('#headline').textContent(),/外湾追回/)
  await press('KeyR');assert.equal((await state()).stage,'ready');await click('#go')
  m=await go("m.stage==='landing'",7500);assert.equal(m.mode,'third-loop');assert.equal(m.circle,3)
  await go('m.transfer.exit?.ready===true',230);await press('Digit2');await press('KeyE');await go("m.stage==='land'",90)
  await frame('04-land-pickup',2)
  await act('KeyW',true);await act('KeyF',true);await go("m.stage==='won'",1200)
  assert.equal((await state()).reason,'land-recovery')
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
  console.log('PASS: real offline map; early forced landing, third lap, both land choices, D-only transfer, sea pause/120s timeout/retry, sea and land recovery. No HTTP calls or page errors.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
