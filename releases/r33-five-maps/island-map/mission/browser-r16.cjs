const {chromium}=require('playwright'),A=require('node:assert/strict'),P=require('node:path'),F=require('node:fs');
const {pathToFileURL}=require('node:url');
const app=P.resolve(__dirname,'../群岛追缉-五图联航.html');
const prev=process.env.BASELINE;
const shot=process.env.SHOTS,raw=process.env.REPORT;
const maps=['islands','tidal-port','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'];
const checks={islands:[/120 秒/,/256 km\/h/], 'tidal-port':[/65 秒/,/68 \/ 65 km\/h/],
 'ridge-reservoir':[/82 秒/,/62 km\/h/], 'white-reef-lagoon':[/86 秒/,/63 \/ 66 km\/h/],
 'polar-lantern-bay':[/80 秒/,/6 秒/,/62 km\/h/,/换乘不扣时/]};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],http=[],rows=[],frames=[],esc={};
 try{
  async function make(file,qa=false){
   const c=await b.newContext({offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce'}),p=await c.newPage();
   p.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url())});
   p.on('pageerror',e=>{errors.push(String(e));console.log('PAGE',String(e))});
   p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log('CONSOLE',e.text())}});
   if(qa)await p.addInitScript(()=>{
    let id=0,q=[];window.__skipRelayRaster=true;
    window.requestAnimationFrame=cb=>{q.push([++id,cb]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!==i)};
    window.rafSample=()=>{const set=q;q=[];for(const [,f] of set)f(performance.now())}
   });
   await p.goto(pathToFileURL(P.resolve(file)).href+(qa?'#qa':''),{waitUntil:'load',timeout:120000});
   await p.waitForFunction(()=>document.querySelector('#load').hidden&&!document.querySelector('#deck').inert,{},{timeout:120000,polling:80});return {p,c}
  }
  async function picture(p,name){
   if(!shot)return;
   F.mkdirSync(shot,{recursive:true});
   await p.screenshot({path:P.join(shot,name+'.png'),timeout:42000})
  }
  async function choose(p,id){await p.locator('#map-'+id).click()}
  async function preview(p,id){
   await p.locator('#preview-'+id).click();await p.locator('#rideDetail').hover();
   await p.locator('#note-rideDetail').waitFor({state:'visible',timeout:8500});
   return p.locator('#note-rideDetail').innerText()
  }
  async function openReef(p){await choose(p,'white-reef-lagoon');const q=await p.locator('#go').boundingBox();await p.mouse.click(q.x+q.width*.5,q.y+q.height*.5);await p.waitForFunction(()=>document.body.dataset.activeMap==='white-reef-lagoon'&&!document.querySelector('#hud').hidden,{},{timeout:95000,polling:60})}
  const get=async p=>p.evaluate(()=>({focus:document.activeElement.id,hint:!document.querySelector('#map-route-info').hidden,stage:document.body.dataset.stage,cover:!document.querySelector('#cover').hidden}));
  async function description(p,sel){
   const cdp=await p.context().newCDPSession(p),doc=await cdp.send('DOM.getDocument'),{nodeId}=await cdp.send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:sel});
   const {nodes}=await cdp.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false});await cdp.detach();return nodes[0]?.description?.value
  }
  if(process.env.BASELINE_NATIVE){
   const ref=JSON.parse(F.readFileSync(process.env.BASELINE_NATIVE,'utf8'));
   A.deepEqual(ref.errors,[]);A.deepEqual(ref.network,[]);
   const copy=ref.polarBoatBrief.note;A.match(copy,/120 秒/);A.match(copy,/256 km\/h/);
   rows.push(['R15极夜旧错项',copy]);esc.before=ref.reefRouteEscape.before;esc.beforeEsc=ref.reefRouteEscape.after;
   A.equal(esc.beforeEsc.stage,'paused');A.equal(esc.beforeEsc.focus,'resultAction');
  }else if(prev){
   const {c,p}=await make(prev);
   await choose(p,'polar-lantern-bay');const copy=await preview(p,'water-ski');
   A.match(copy,/120 秒/);A.match(copy,/256 km\/h/);rows.push(['R15极夜旧错项',copy]);await p.keyboard.press('Escape');
   await openReef(p);await p.locator('#tidal-route-2').focus();
   A.match(await p.locator('#map-route-info').innerText(),/青色圈/);esc.before=(await get(p));await p.keyboard.press('Escape');
   await p.waitForFunction(()=>!document.querySelector('#cover').hidden,{},{timeout:10000,polling:65});esc.beforeEsc=await get(p);
   A.equal(esc.beforeEsc.focus,'resultAction');A.equal(esc.beforeEsc.stage,'paused');await c.close();
  }
  {
   const {c,p}=await make(app);console.log('READY R16 native');
   for(const id of maps){
    await choose(p,id);const copy=await preview(p,'water-ski');for(const rx of checks[id])A.match(copy,rx,id);
    if(id!=='islands'){A.doesNotMatch(copy,/120 秒|256 km\/h|初始耐久/)}
    rows.push([id,copy]);console.log('PARAM',id);if(id==='polar-lantern-bay')await picture(p,'01-极夜艇参数不再误用三岛');
    await p.keyboard.press('Escape');A.equal(await p.locator('#note-rideDetail').isVisible(),false);
   }
   await choose(p,'polar-lantern-bay');const jog=await preview(p,'road-moto');
   A.match(jog,/不使用|仍可在三岛/);A.doesNotMatch(jog,/km\/h/);await p.keyboard.press('Escape');
   await openReef(p);
   const c2=p.locator('#tidal-route-2'),c1=p.locator('#tidal-route-1');
   await c2.focus();A.match(await p.locator('#map-route-info').innerText(),/2 号菱形/);
   A.equal(await c1.getAttribute('aria-describedby'),'map-route-desc-1');A.equal(await c2.getAttribute('aria-describedby'),'map-route-desc-2');
   esc.desc=[await description(p,'#tidal-route-1'),await description(p,'#tidal-route-2')];
   A.match(esc.desc[0],/1 号圆圈/);A.match(esc.desc[1],/2 号菱形/);
   esc.focus=await get(p);console.log('AX',esc.desc);
   await p.keyboard.press('Escape');esc.afterEsc=await get(p);
   A.equal(esc.afterEsc.focus,'tidal-route-2');A.equal(esc.afterEsc.hint,false);A.equal(esc.afterEsc.cover,false);A.equal(esc.afterEsc.stage,'air');
   await p.waitForTimeout(180);A.equal((await get(p)).hint,false);
   await p.keyboard.press('Escape');
   await p.waitForFunction(()=>!document.querySelector('#cover').hidden,{},{timeout:12000,polling:65});esc.secondEsc=await get(p);
   A.equal(esc.secondEsc.stage,'paused');A.equal(esc.secondEsc.focus,'resultAction');
   await p.locator('#resultBack').click();await p.waitForFunction(()=>!document.querySelector('#deck').hidden,{},{timeout:12000,polling:70});
   await c.close();
  }
  for(const [kind,file] of [['before',prev],['after',app]])if(file){
   const {c,p}=await make(file,true);await choose(p,'white-reef-lagoon');await p.locator('#go').click();
   await p.waitForFunction(()=>window.relayMapState?.().active==='white-reef-lagoon',{},{timeout:100000,polling:80});
   const draw=()=>p.evaluate(()=>relayScenarioTicks(0,{},true));
   let a=await draw();A.equal(a.runtime.phase,'air');A.equal(a.runtime.s,-278);A.ok(a.runtime.draws>0);
   if(kind==='after')await p.locator('#tidal-route-1').focus(),await picture(p,'02-白礁路线提示和亮天信标'),await p.locator('#view').focus();
   await picture(p,'beacons-'+kind+'-sun');
   await p.addStyleTag({content:'#view{filter:grayscale(1)}'});await picture(p,'beacons-'+kind+'-sun-gray');
   await p.locator('#weatherToggle').click();
   a=await draw();A.equal(a.runtime.s,-278);A.match(await p.locator('#weatherToggle').textContent(),/海雾/);
   await picture(p,'beacons-'+kind+'-mist-gray');
   frames.push({kind,station:a.runtime.s,draws:a.runtime.draws,darkFog:a.runtime.t===0,weather:await p.locator('#weatherToggle').textContent()});
   await c.close();
  }
  A.deepEqual(http,[]);A.deepEqual(errors,[]);
  if(raw)F.writeFileSync(raw,JSON.stringify({rows,esc,frames,noHttp:http.length,noErrors:errors.length,engine:b.version()},null,2));
  console.log('PASS: before and after native clock/pace, both independent Chromium accessible descriptions, first Escape dismisses and holds focus, second pauses; comparable bright/fog/grayscale frames, zero HTTP/JS errors.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
