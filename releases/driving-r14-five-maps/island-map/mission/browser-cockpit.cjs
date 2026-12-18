const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),FS=require('node:fs'),{pathToFileURL}=require('node:url');
const html=pathToFileURL(P.resolve(__dirname,'../群岛追缉-寻宝收藏.html')).href,shots=process.env.SHOTS;
const errors=[],traffic=[];
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  if(shots)FS.mkdirSync(shots,{recursive:true})
  async function page(reducedMotion='no-preference',qa=true){
   const c=await b.newContext({viewport:{width:1360,height:780},offline:true,reducedMotion}),p=await c.newPage()
   p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
   p.on('request',q=>{if(/^https?:/.test(q.url()))traffic.push(q.url())})
   if(qa)await p.addInitScript(()=>{
    let t=0,q=[],id=0;
    window.requestAnimationFrame=f=>(q.push([++id,f]),id);window.cancelAnimationFrame=id=>q=q.filter(([k])=>k!==id)
    window.jump=(ms=100)=>{if(!t)t=performance.now();t+=ms;const r=q;q=[];r.forEach(([,f])=>f(t))};
    window.key=(code,on,repeat=false)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,repeat}));
    window.__skipRelayRaster=true
   })
   await p.goto(html+(qa?'#qa':''),{waitUntil:'load',timeout:130000});await p.locator('#load').waitFor({state:'hidden',timeout:130000})
   A.equal(await p.locator('#err').isVisible(),false);return {c,p}
  }
  const click=(p,id)=>p.evaluate(id=>document.getElementById(id).click(),id),take=p=>p.evaluate(()=>relayMetrics());
  const tick=(p,ms=100)=>p.evaluate(ms=>{jump(ms);return relayMetrics()},ms)
  const key=(p,k,on,repeat=false)=>p.evaluate(([k,d,r])=>key(k,d,r),[k,on,repeat]);
  const tap=(p,k)=>p.evaluate(k=>{key(k,true);jump();key(k,false);jump();return relayMetrics()},k);
  const go=(p,cond,limit=300,ms=100)=>p.evaluate(([cond,n,ms])=>{
   const f=Function('m','return '+cond);let i=0,s=relayMetrics();
   while(!f(s)&&i++<n){jump(ms);s=relayMetrics()}
   if(!f(s))throw Error('Condition unmet '+cond+' '+JSON.stringify(s));return s;
  },[cond,limit,ms]);
  async function airborne(p){
   await click(p,'go');await key(p,'KeyW',true);await key(p,'KeyF',true);
   await go(p,"m.stage==='landing'",190);await key(p,'KeyW',false);await key(p,'KeyF',false);
   return go(p,"!!m.transfer.exit",170);
  }
  async function shot(p,name){
   const m=await p.evaluate(draw=>{__skipRelayRaster=!draw;jump(16.67);__skipRelayRaster=true;return relayMetrics()},!!shots);
   if(shots){
    A.ok(m.raster&&m.drawCalls,'none of this evidence would be a real render');
    await p.screenshot({path:P.join(shots,name+'.jpg'),quality:90,timeout:80000,animations:'disabled'});
   }
   console.log(name,JSON.stringify({stage:m.stage,landPick:m.landPick,tick:m.tick,transfer:m.transfer}));
   return m
  }
  const projected=(m,clip)=>{
   const r=m.transfer.render,c=r?.camera;
   A.equal(r?.clip,clip)
   A.ok(c?.head&&c?.subject&&r.joints.FootL&&r.joints.HandR);
   A.ok(c.head.every(Number.isFinite)&&Math.abs(c.head[0])<.90&&Math.abs(c.head[1])<.92&&c.head[2]<1,JSON.stringify(r));
   A.ok(c.eye[1]>2.80)
  };
  const regular=await page(),p=regular.p;
  const arrived=await airborne(p);A.equal(arrived.stage,'landing');A.equal(arrived.transfer.exit.ready,false)
  A.equal(arrived.transfer.starts,0);A.equal(await p.locator('#swap').isVisible(),false)
  A.equal(await p.locator('#skipTransfer').isVisible(),true)
  await key(p,'KeyE',true);await tick(p);await key(p,'KeyE',true,true);await tick(p);await key(p,'KeyE',false)
  await tap(p,'Digit2');let m=await take(p)
  A.equal(m.stage,'landing');A.equal(m.landPick,2);A.equal(m.transfer.starts,0);A.equal(m.tick,arrived.tick)
  await go(p,'m.transfer.render?.u>=.35',100,16.667);
  m=await shot(p,'01-真实座舱盖开启');projected(m,'ExitAircraft');
  A.ok(m.transfer.render.hinges.canopy>1.04)
  await tap(p,'KeyP');const paused=await take(p);A.equal(paused.stage,'paused');
  for(let i=0;i<5;i++)await tick(p);
  m=await take(p);A.equal(paused.transfer.exit.t,m.transfer.exit.t);A.equal(paused.tick,m.tick);
  await tap(p,'Escape')
  await go(p,"m.transfer.render.clip==='ExitAircraft'&&m.transfer.render.u>=.71",120,16.667);
  m=await shot(p,'02-离座下踏点');projected(m,'ExitAircraft');
  await go(p,'m.transfer.exit.ready===true',110,16.667);
  m=await shot(p,'03-落地原位选车');projected(m,'Idle');
  A.equal(m.landPick,2);A.equal(m.player.kind,0);A.match(await p.locator('#swap').textContent(),/皮卡/);
  A.ok(Math.abs(m.transfer.render.boot[1]-2.817)<.01)
  const pre=await take(p);await tap(p,'KeyE');
  await go(p,"m.transfer.render?.clip==='ShortRunLoop'&&m.transfer.render.u>=.20",100);
  m=await shot(p,'04-绕机翼跑向皮卡');projected(m,'ShortRunLoop');
  A.equal(m.tick,pre.tick);A.equal(m.transfer.land.pick,2);A.equal(m.transfer.starts,1);
  A.equal(m.transfer.render.path.clearance,true)
  await key(p,'KeyE',true);await tick(p);await key(p,'KeyE',false)
  await go(p,"m.transfer.render?.clip==='PickupMount'&&m.transfer.render.u>=.40",165,33.33);
  m=await shot(p,'05-左车门开启脚上侧踏');projected(m,'PickupMount');
  A.ok(m.transfer.render.hinges.door< -1.22);
  const foot=m.transfer.render.joints.FootR;
  await go(p,"m.transfer.render?.clip==='PickupMount'&&m.transfer.render.u>=.86",90,33.33);
  m=await shot(p,'06-回坐驾驶席门随手收');projected(m,'PickupMount');
  A.ok(m.transfer.render.hinges.door> -1.17);
  A.ok(Math.hypot(...m.transfer.render.joints.FootR.map((v,i)=>v-foot[i]))>.10)
  await go(p,"m.stage==='land'",65,16.667)
  m=await shot(p,'07-驾驶重新可控');
  A.equal(m.player.kind,2);A.ok(m.actualModels[0].includes('fleet:pickup-v04'));A.ok(m.heroModels[0].includes('hero:car'));A.equal(m.transfer.starts,1)
  await key(p,'KeyW',true);m=await tick(p);await key(p,'KeyW',false);A.ok(m.player.speed>0)
  await regular.c.close()
  const k=await page();await airborne(k.p);await tap(k.p,'KeyK');
  m=await take(k.p);A.equal(m.stage,'landing');A.equal(m.transfer.exit.skip,true);A.equal(m.transfer.starts,0)
  await tap(k.p,'Digit1');await tap(k.p,'KeyE');A.equal((await take(k.p)).transfer.land.pick,1);
  await click(k.p,'skipTransfer');m=await tick(k.p);
  A.equal(m.stage,'land');A.equal(m.player.kind,1);A.equal(m.transfer.last.skipped,true)
  await k.c.close()
  const r=await page('reduce');m=await airborne(r.p);
  A.equal(m.comfort.reduce,true);A.equal(m.transfer.exit.ready,true);A.equal(m.transfer.exit.skip,true)
  await tap(r.p,'Digit2');m=await tap(r.p,'KeyE');A.equal(m.stage,'land');A.equal(m.player.kind,2);A.equal(m.transfer.last.skipped,true)
  await r.c.close()
  const normal=await page('no-preference',false);A.equal(await normal.p.locator('#go').isVisible(),true);await normal.c.close()
  A.deepEqual(traffic,[]);A.deepEqual(errors,[])
  console.log('PASS: fly seat→canopy→ground→choice and pickup board→door→road; original clock, K/click, reduced motion, pause, only one E, no network/errors.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
