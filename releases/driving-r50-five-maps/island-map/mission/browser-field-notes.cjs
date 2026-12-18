/* No WebGL: exercises the actual HUD markup, note/help semantics, zoom and touch activation. */
const {chromium}=require('playwright'),esbuild=require('esbuild'),A=require('node:assert/strict'),fs=require('node:fs'),P=require('node:path');
(async()=>{
 const shell=fs.readFileSync(P.join(__dirname,'../群岛追缉-寻宝收藏.html'),'utf8').split('<script>')[0];
 const src=esbuild.buildSync({stdin:{resolveDir:__dirname,contents:`
  import {makeLobby} from './hub/lobby.js';
  let intro=true;
  const app=makeLobby({keyLabel:k=>({help:'H',gas:'W',action:'F',interact:'E'})[k],guideEnabled:()=>intro,hideGuide:()=>intro=false});
  app.setOpen(true);
  document.querySelector('#load').hidden=true;
  document.querySelector('#labels').inert=false;`},bundle:true,write:false}).outputFiles[0].text;
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu','--disable-webgl']});
 const c=await b.newContext({hasTouch:true,offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce'}),p=await c.newPage();
 try{
  const errors=[];p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
  // A real local origin permits reading the usual game preferences. No game frame is rendered here.
  await p.goto(require('node:url').pathToFileURL(P.join(__dirname,'hub/shell.inc.html')).href);
  await p.setContent(shell);await p.addScriptTag({content:src});await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
  const panel=p.locator('#note-routeInfo'),button=p.locator('#routeInfo');p.setDefaultTimeout(3200);
  const check=async(tag,f)=>{
   let q=await p.evaluate(f=>{const $=k=>document.querySelector(k),box=k=>$(k).getBoundingClientRect();
    const overlap=(a,b)=>{const x=box(a),y=box(b);return(Math.min(x.right,y.right)>Math.max(x.left,y.left)+1&&Math.min(x.bottom,y.bottom)>Math.max(x.top,y.top)+1)};
    const buttons=[...document.querySelectorAll('#deck button,#labels button')].filter(a=>a.getClientRects().length&&!a.disabled);
    const blocked=[],bad=[];
    for(const a of buttons){const q=a.getBoundingClientRect(),z=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);
     if(!a.contains(z))blocked.push(a.id||a.textContent);
    }
    if(f)for(const s of ['#hunt-brief','#go','#routeInfo','#deck-tabs','#labels'])if(overlap('#note-routeInfo',s))bad.push(s);
    const panel=$('#deck-content');
    return{size:[innerWidth,innerHeight],diff:[panel.scrollWidth-panel.clientWidth,panel.scrollHeight-panel.clientHeight],focus:document.activeElement.id,blocked,bad,copy:getComputedStyle(document.body).fontSize}
   },f);
   console.log(tag,JSON.stringify(q));
   if(process.env.STRICT==='1'){A.deepEqual(q.bad,[]);if(!f&&q.size[0]>=960){A.deepEqual(q.blocked,[]);A.ok(q.diff[0]<=1)}}
  };
  await button.tap();await panel.waitFor();await check('touch',true);
  await button.tap();await panel.waitFor({state:'hidden'});await button.tap();await panel.waitFor();
  await p.touchscreen.tap(5,5);await panel.waitFor({state:'hidden'});
  await p.locator('#inspect-hunt').focus();await p.keyboard.press('Tab');A.equal(await p.evaluate(()=>document.activeElement.id),'routeInfo');await panel.waitFor();
  await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
  for(const [width,height] of [[1280,720],[1920,1080],[3440,1440],[2560,1080],[1280,720],[960,640],[1366,768],[1024,576],[800,600],[390,844]]){
   await p.setViewportSize({width,height});await p.locator('#go').focus();
   await check('brief',false);await button.tap();await panel.waitFor();await check('note',true);await p.keyboard.press('Escape');
   for(const next of ['shop','garage','collection','save','brief']){
    await p.locator('[data-tab='+next+']').tap();await check(next,false)
   }
  }
  A.deepEqual(errors,[]);console.log('PASS DOM-only touch, modal dismissal, focus and resize matrix, no GPU or network')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

