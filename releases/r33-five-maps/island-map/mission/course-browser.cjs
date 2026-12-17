const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1220,height:710},offline:true});
  const errors=[],request=[];
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))request.push(r.url())});
  await p.addInitScript(()=>{
   let now=0,queue=[],id=0;
   window.requestAnimationFrame=f=>{queue.push([++id,f]);return id};
   window.cancelAnimationFrame=i=>{queue=queue.filter(([k])=>k!==i)};
   window.step=()=>{if(!now)now=performance.now();now+=100;const q=queue;queue=[];q.forEach(([,fn])=>fn(now))};
   window.key=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
   window.__skipRelayRaster=true
  });
  const file=pathToFileURL(path.resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href
  await p.goto(file+'#qa',{waitUntil:'load',timeout:120000});
  await p.waitForFunction(()=>window.relayMetrics?.().stage==='ready'&&document.querySelector('#load').hidden,{}, {timeout:120000,polling:50});
  const state=()=>p.evaluate(()=>relayMetrics())
  const itemKey=process.env.ITEM_KEY||'KeyG';
  if(itemKey!=='KeyG'){
   await p.locator('#deskBindings').click();await p.locator('#bind-use').click();await p.keyboard.press(itemKey);
   assert.equal((await state()).keyboard.bindings.use,itemKey);await p.locator('#assist-close').click()
  }
  const click=sel=>p.evaluate(sel=>document.querySelector(sel).click(),sel)
  const key=(k,a)=>p.evaluate(([k,a])=>window.key(k,a),[k,a]);
  const ticks=n=>p.evaluate(n=>{for(let i=0;i<n;i++)step()},n)
  const press=async k=>{await key(k,true);await ticks(1);await key(k,false);await ticks(1)}
  const useReal=async()=>{await p.keyboard.down(itemKey);await ticks(1);await p.keyboard.up(itemKey);await ticks(1)};
  const drive=(condition,limit=2500,action={})=>p.evaluate(([source,limit,action])=>{
   const condition=Function('m','return '+source)
   let m=relayMetrics(),i=0
   if(action.w!==undefined)key('KeyW',action.w);
   if(action.s!==undefined)key('KeyS',action.s);
   for(;i<limit&&!condition(m);i++){
    if(action.lane!==undefined){
     const lane=action.lane*(action.canonical&&m.player.reverse?-1:1)
     const d=lane-m.player.lateral;
     key('KeyA',d<-.047);key('KeyD',d>.047);
    }
    step();m=relayMetrics()
   }
   key('KeyA',false);key('KeyD',false)
   if(!condition(m))throw Error(source+' not reached after '+i+' simulated frames; '+JSON.stringify(m))
   return m
  },[condition,limit,action]);
  const frame=async(name)=>{
   const m=await p.evaluate(()=>{window.__skipRelayRaster=false;step();window.__skipRelayRaster=true;return relayMetrics()});
   assert.ok(m.raster>0&&m.drawCalls>0)
   let o={stage:m.stage,weather:m.weather,player:m.player,enemy:m.enemy,inventory:m.inventory,flags:m.courseAssets.flags,counts:m.counts}
   console.log(name,JSON.stringify(o));
   if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.jpg'),quality:91,timeout:120000,animations:'disabled'})
   return m
  }
  const begin=async(kind=1,reset=false)=>{
   if(reset){await press('KeyP');await click('#restart')}else await click('#go');
   await key('KeyW',true);await key('KeyF',true);await drive("m.stage==='landing'",180);
   await key('KeyF',false);await key('KeyW',false);
   await drive('m.transfer.exit?.ready===true',230);await press(kind===1?'Digit1':'Digit2');await press('KeyE');await drive("m.stage==='land'",90);
   assert.equal((await state()).stage,'land');assert.equal((await state()).player.kind,kind);
  }
  // Scenario A: unpowered safe A/S alignment, ride alongside a visible obstruction in fog.
  if(process.env.SHOTS)fs.mkdirSync(process.env.SHOTS,{recursive:true});
  assert.equal(await p.locator('#err').isVisible(),false);
  await begin();
  await press('KeyT');assert.equal((await state()).weather,'雾海');
  await drive("m.player.road==='AS'&&m.player.cursor>=416",2500,{w:true,lane:-.49});
  let m=await frame('01-雾海安全绕行');assert.equal(m.deck,3.72);assert.equal(m.inventory,'scan')
  assert.ok(m.courseAssets.items.every(i=>i.meshes>0));assert.equal(m.counts.hard+m.counts.soft,0)
  await drive("m.player.road==='AS'&&m.player.cursor>=450",290,{w:true,lane:-.49});
  assert.equal((await state()).player.hp,100);assert.equal((await state()).counts.aiStops,0);
  // Scenario B: click-run, consume scanner near a real obstacle, graze it, repair, take and use phantom.
  await begin(1,true);await press('KeyT');assert.equal((await state()).weather,'晴空');
  await drive("m.inventory==='scan'",2450,{w:true,lane:-.44});
  if(itemKey!=='KeyG'){
   assert.equal(await p.locator('#slot-key').textContent(),itemKey.slice(3)+' 使用');
   await press('KeyG');assert.equal((await state()).inventory,'scan');
  }
  await useReal();m=await state();
  assert.equal(m.inventory,null);assert.ok(m.scanTicks>0);assert.deepEqual(m.ahead.map(x=>x.id),['valley-crates'])
  await drive("m.player.cursor>=414",110,{w:true,lane:-.42});
  m=await frame('02-扫描真实障碍');assert.deepEqual(m.courseAssets.flags,['valley-crates']);
  await drive("m.player.cursor>=432",320,{w:true,lane:.36})
  m=await state();assert.equal(m.stalled,null);assert.equal(m.counts.soft,1);assert.equal(m.player.hp,88)
  await drive("m.inventory==='repair'",170,{w:true,lane:1.13});
  await frame('03-风险线维修包拾取');await useReal();m=await state();
  assert.equal(m.player.hp,100);assert.equal(m.inventory,null);assert.equal(m.counts.used,2)
  await drive("m.player.road==='HF'&&m.player.cursor>=83",3000,{w:true,lane:-.46});
  await drive("m.inventory==='phantom'",200,{w:true,lane:1.15});
  await useReal();await ticks(12);
  m=await frame('04-幻影信标效果');assert.equal(m.counts.used,3);assert.ok(m.phantomTicks>0);
  assert.ok(m.enemy.speed<2.02);assert.equal(m.enemy.hp,100);assert.equal(m.signal,0)
  // Scenario C: the truck is behind (give the AI a head start), then batter into the right lane.
  await begin(2,true);await ticks(600);
  await drive("m.player.road==='AS'&&m.player.cursor>=417",3000,{w:true,lane:-.44});
  await drive("m.stalled==='valley-crates'",250,{w:true,lane:.88});
  m=await frame('05-皮卡正撞停机');assert.equal(m.player.speed,0);assert.equal(m.player.hp,69);
  await key('KeyW',false);await key('KeyR',true);await drive('m.counts.recovered===1',30);await key('KeyR',false);
  m=await state();assert.equal(m.stalled,null);
  assert.ok(m.lastRecovery.to>m.lastRecovery.from);assert.ok(m.lastRecovery.to>=m.lastRecovery.enemy+2);
  console.log('safe-recovery',JSON.stringify(m.lastRecovery));
  await drive("m.stalled==='valley-crates'",170,{w:true,lane:.90});
  await key('KeyW',false);const stop=(await state()).player.cursor;
  await press('KeyE');assert.equal((await state()).counts.restarted,1)
  await drive('m.player.cursor<'+(stop-1.04),100,{w:false,s:true,lane:.85});
  m=await frame('06-重启后倒车');assert.ok(m.player.speed<0);assert.equal(m.player.hp,38)
  await drive('m.player.lateral<-.45',110,{w:false,s:true,lane:-.57})
  await drive("m.player.road==='AS'&&m.player.cursor>453",400,{w:true,s:false,lane:-.54});
  assert.equal((await state()).stalled,null)
  assert.deepEqual(request,[]);assert.deepEqual(errors,[]);
  if(itemKey!=='KeyG')console.log('PASS: native',itemKey,'replaces G in inventory HUD and all three item effects; old G leaves scanner unspent.');
  console.log('PASS: three manual-control scenarios: safe in fog, real pickup/use x3, hard hit E/R/reverse/bypass. No requests or page errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
