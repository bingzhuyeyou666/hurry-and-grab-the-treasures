const {chromium}=require('playwright'),A=require('node:assert/strict'),F=require('node:fs'),P=require('node:path');
const {pathToFileURL}=require('node:url');
const newFile=P.resolve(__dirname,'../群岛追缉-五图联航.html');
const oldFile=P.resolve(process.env.R17);
const fixture={kind:'archipelago-pursuit.progress',version:4,runs:[{id:'mount-fixture',outcome:'won',reason:'sea-recovery',timeMs:63900,targetId:'tide_compass',locationId:'sea:ridge-quiet'}],
 purchased:[],equipped:{'air-A':null,'road-moto':null,'pickup-v04':null,'water-ski':null},preferredLand:2,
 rotation:{pool:1,draws:1,seed:5,lastTargetId:'tide_compass',remaining:['star_chart','bridge_plaque','obsidian_core','fog_beacon','coral_casket']}};
(async()=>{
 const out=process.env.SHOTS||null;const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report=process.env.RESUME==='1'&&F.existsSync(process.env.REPORT)?JSON.parse(F.readFileSync(process.env.REPORT)):{chrome:b.version(),samples:{},errors:[],http:[]};const shots=[];
 const pdf=()=>{if(process.env.REPORT)F.writeFileSync(process.env.REPORT,JSON.stringify(report,null,2))};
 async function record(label,file,{isPickup=false,isReduce=false,images=[]}={}){
  const row={frames:[],images:[]};report.samples[label]=row;
  const c=await b.newContext({offline:true,viewport:{width:1000,height:590},deviceScaleFactor:1,reducedMotion:'no-preference'}),p=await c.newPage();
  try{
   p.on('pageerror',x=>report.errors.push(String(x)));
   p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text())});
   p.on('request',r=>{if(/^https?:/.test(r.url()))report.http.push(r.url())});
   await p.addInitScript(({fixture})=>{
    localStorage.setItem('archipelago.progress',JSON.stringify(fixture));
    let now=0,q=[],n=0;window.__skipRelayRaster=true;
    window.requestAnimationFrame=cb=>{q.push([++n,cb]);return n};window.cancelAnimationFrame=id=>q=q.filter(v=>v[0]!==id);
    window.pump=()=>{if(!now)now=performance.now();now+=16.7;const g=q;q=[];for(const [,f] of g)f(now)};
   },{fixture});
   const wait=(f,a=null)=>p.waitForFunction(f,a,{polling:45,timeout:125000});
   await p.goto(pathToFileURL(file).href+'#qa',{waitUntil:'load',timeout:145000});
   await wait(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert);
   await p.locator('#map-tidal-port').click();
   await p.locator(isPickup?'#pref-pickup-v04':'#pref-trail-atv').click();
   await p.locator('#assistSettings').click();
   const motion=p.locator('#comfort-reduce');A.equal(await motion.isChecked(),false);
   if(isReduce){await motion.check();A.equal(await motion.isChecked(),true);}
   await p.locator('#assist-close').click();
   await p.locator('#go').click();
   await wait(()=>relayMapState().active==='tidal-port'&&!relayMapState().loading);
   await p.evaluate(()=>pump());await wait(()=>!document.querySelector('#hud').hidden);
   // Native keyboard pedals through the actual scenario, with deterministic app
   // ticks to avoid conflating rendering throughput and game duration.
   await p.keyboard.down('w');
   row.apron=await p.evaluate(()=>{
    let r=relayMapState().runtime,n=0;
    while(r.stage==='air'&&n++<1650)r=relayScenarioTicks(1).runtime;
    return {stage:r.stage,t:r.t,elapsed:r.elapsed,left:r.left}
   });
   await p.keyboard.up('w');
   A.equal(row.apron.stage,'apron');A.equal(row.apron.elapsed,0);
   await p.keyboard.press('1');
   const at=async(frame,draw=true)=>p.evaluate(([frame,draw])=>{
    let r=relayMapState().runtime,n=0;
    while(r.stage==='apron'&&Math.round((r.t-r.events.find(e=>e.id==='apron').t)*120)<frame&&n++<800)r=relayScenarioTicks(1).runtime;
    r=relayScenarioTicks(0,null,draw).runtime;
    return {view:r.view,phase:r.phase,t:r.t,left:r.left,elapsed:r.elapsed,motion:r.motion,quad:r.quad,mounted:r.mounted,stageMotion:r.atvMount??null,draws:r.draws,
     title:document.querySelector('#phase').textContent,caption:document.querySelector('#vehicle').textContent,notice:document.querySelector('#quiet').textContent,
     reduce:document.querySelector('#comfort-reduce').checked}
   },[frame,draw]);
   const n1=images.length?images:[isReduce||isPickup?699:699];
   for(const index of n1){
    const t=await at(index);row.frames.push(t);
    A.equal(t.phase,'apron');A.ok(t.draws>0);
    if(label==='R17')A.equal(t.title,'转乘皮卡');else A.equal(t.title,isPickup?'转乘皮卡':'转乘 ATV');
    A.equal(t.caption,isPickup?'飞机 → 皮卡':'飞机 → ATV');
    A.match(t.notice,isPickup?/换乘皮卡/:/换乘轻型 ATV/);
    A.equal(t.reduce,isReduce);
    if(isPickup){A.equal(t.motion,'PickupMount');A.equal(t.quad,false);A.equal(t.stageMotion,null);}
    else if(isReduce){A.equal(t.motion,'ATVSeat');A.equal(t.mounted,true);A.equal(t.stageMotion,null);}
    else if(label!=='R17'&&index>=628){A.equal(t.motion,'ATVMount');A.equal(t.mounted,false);A.ok(t.stageMotion>=0&&t.stageMotion<1);}
    else if(label==='R17')A.equal(t.motion,index===627?'ShortRunLoop':'ATVSeat');
    if(out&&images.includes(index)){
     F.mkdirSync(out,{recursive:true});const shot=P.resolve(out,label+'-'+index+'.jpg');
     await p.screenshot({path:shot,quality:91,timeout:55000});shots.push(shot);row.images.push(P.basename(shot));
    }
   }
   if(label==='R19'){
    const t=row.frames.at(-1).t;
    await p.keyboard.press('Escape');
    const paused=await p.evaluate(()=>relayScenarioTicks(100,null,true).runtime);
    A.equal(paused.view,'paused');A.equal(paused.t,t);A.equal(paused.motion,'ATVMount');
    await p.locator('#resultAction').click();A.equal((await p.evaluate(()=>relayMapState())).runtime.t,t);
    row.pause={gameTime:paused.t,motion:paused.motion,stayed:true};
   }
   row.enterLand=await p.evaluate(()=>{
    let r=relayMapState().runtime,n=0;
    while(r.stage==='apron'&&n++<180)r=relayScenarioTicks(1).runtime;
    r=relayScenarioTicks(0,null,true).runtime;
    return {stage:r.stage,t:r.t,elapsed:r.elapsed,left:r.left,motion:r.motion,mounted:r.mounted,atvMount:r.atvMount??null,events:r.events,
     profile:relayMapState().profile.stats,landVehicle:r.landVehicle,draws:r.draws,cargo:relayMapState().run.targetId}
   });
   A.equal(row.enterLand.stage,'land');A.equal(row.enterLand.t-row.apron.t,6.25);A.equal(row.enterLand.elapsed,0);
   A.equal(row.enterLand.motion,isPickup?'land':'ATVSeat');A.equal(row.enterLand.atvMount,null);
   A.equal(row.enterLand.profile.total??row.enterLand.profile.runs,1);A.equal(row.enterLand.cargo,'star_chart');
   A.equal(row.enterLand.events.filter(x=>x.id==='apron').length,1);A.equal(row.enterLand.events.filter(x=>x.id==='land').length,1);
   console.log('PASS',label,JSON.stringify({phase:row.frames.map(x=>[x.elapsed,x.title,x.motion,x.stageMotion]),clock:row.enterLand.t}));
  }finally{await c.close();pdf()}
 }
 try{
  if(!report.samples.R17?.enterLand||!report.samples.R17.images?.length)await record('R17',oldFile,{images:[627,629,699]});
  if(!report.samples.R19?.enterLand||!report.samples.R19.images?.length)await record('R19',newFile,{images:[639,699,748]});
  if(!report.samples.Reduced?.enterLand)await record('Reduced',newFile,{isReduce:true});
  if(!report.samples.Pickup?.enterLand)await record('Pickup',newFile,{isPickup:true});
  const all=Object.values(report.samples).map(x=>x.enterLand.t);
  A.ok(all.every(x=>x===all[0]));
  A.deepEqual(report.errors,[]);A.deepEqual(report.http,[]);
  report.passed=true;console.log('PASS: actual same-stage cockpit snapshots, real reduced-motion setting, ATV/pickup labels and identical mission time');
 }finally{pdf();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
