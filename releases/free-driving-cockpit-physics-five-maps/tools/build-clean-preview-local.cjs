/* Optional localhost static experiment. The official offline builder is not changed. */
const fs=require('node:fs'),path=require('node:path'),c=require('node:crypto'),{createRequire}=require('node:module');
const [source,dest]=process.argv.slice(2,4).map(p=>path.resolve(p));
if(!source||!dest||source===dest||dest.startsWith(source+path.sep))throw Error('Specify frozen release source and a fresh independent output directory.');
const ramPort=Number(process.env.ARCHIPELAGO_RAM_HTTP_PORT||0);
if(ramPort&&(!Number.isInteger(ramPort)||ramPort<1024||ramPort>65535))throw Error('Invalid local port');
const req=createRequire(path.join(source,'package.json')),esbuild=req('esbuild');
const mission=path.join(source,'island-map','mission'),island=path.join(source,'island-map');
const exactOffline=process.env.CUMULATIVE_OFFLINE_SHA256||null,assertSource=require('./complete-preview-split-source-lock.json');
const expectedTerrain='288b522449362074dfdc1d875db143e668a1320b15ec2c87baaa5da82ea6e3a4';
const hex=b=>c.createHash('sha256').update(b).digest('hex');
const read=p=>fs.readFileSync(p),txt=p=>fs.readFileSync(p,'utf8');
for(const [f,detail] of Object.entries(assertSource.changedFromRepairVerified))if(hex(read(path.join(source,f)))!==detail.afterSHA256)throw Error('Changed cumulative source differs: '+f);
for(const [f,checksum] of Object.entries(assertSource.alreadyIntegrated))if(hex(read(path.join(source,f)))!==checksum)throw Error('Previously accepted cumulative source differs: '+f);
const terrain=path.join(island,'assets','valley.json');
if(hex(read(terrain))!==expectedTerrain)throw Error('Verified terrain bytes required.');
if(!ramPort){fs.mkdirSync(dest);fs.mkdirSync(path.join(dest,'payload'));}
const generated=new Map,mods=new Set,variants=['tidal','ridge','reef','polar'];
const id='archipelago-local:asset-bank';
const patch=(src,from,to)=>{
 if(!src.includes(from)||src.indexOf(from)!==src.lastIndexOf(from))throw Error('Pinned source expectation not unique: '+from);
 return src.replace(from,to);
};
function emit(p,ext){
 const bytes=read(p),hash=hex(bytes),url='payload/'+hash+ext;
 if(!generated.has(url)){
  generated.set(url,{url,sha256:hash,bytes:bytes.length,originals:[],local:p});
 }
 let label=path.relative(source,p).replaceAll(path.sep,'/');
 if(label.startsWith('../')){if(ext!=='.json'||hash!==expectedTerrain)throw Error('Unexpected external asset path');label='island-map/assets/valley.json [verified shared terrain source]';}
 if(!generated.get(url).originals.includes(label))generated.get(url).originals.push(label);
 return url;
}
const bank=`
 const requests=new Map;
 async function load(rel,mode){
  const url=new URL(rel,document.baseURI);
  if(url.origin!==location.origin||!['http:','https:'].includes(url.protocol))throw Error('Local static assets require the same HTTP origin.');
  const key=mode+url.href;
  if(!requests.has(key)){
   const promise=fetch(url,{mode:'same-origin',credentials:'same-origin',redirect:'error'}).then(r=>{
    if(!r.ok)throw Error('Local asset returned HTTP '+r.status);
    return mode==='json'?r.json():r.arrayBuffer();
   });
   requests.set(key,promise);
   promise.catch(()=>requests.delete(key));
  }
  return requests.get(key);
 }
 export const model=p=>load(p,'binary'), terrain=p=>load(p,'json');
`;
const plugins=[{name:'local production-preserving split',setup(build){
 build.onResolve({filter:/^archipelago-local:asset-bank$/},()=>({path:'asset-bank',namespace:'archipelago-local'}));
 build.onLoad({filter:/^asset-bank$/,namespace:'archipelago-local'},()=>({contents:bank,loader:'js'}));
 build.onLoad({filter:/\.(glb|png|jpe?g)$/i},args=>{
  const ext=path.extname(args.path).toLowerCase(),url=emit(args.path,ext);
  if(ext==='.glb')return {contents:'import {model} from '+JSON.stringify(id)+'; export default await model('+JSON.stringify(url)+');',loader:'js'};
  return {contents:'export default new URL('+JSON.stringify(url)+',document.baseURI).href;',loader:'js'};
 });
 build.onLoad({filter:/[\\/]valley\.json$/},args=>{
  const url=emit(args.path,'.json');
  return {contents:'import {terrain} from '+JSON.stringify(id)+'; export default await terrain('+JSON.stringify(url)+');',loader:'js'};
 });
 build.onLoad({filter:/[\\/](embedded-assets\.mjs|map\.mjs|registry\.mjs|scenery\.mjs)$/},args=>{
  const relative=path.relative(island,args.path).replaceAll(path.sep,'/');let src=txt(args.path);
  if(relative==='embedded-assets.mjs'){
   src=patch(src,'export function embeddedBytes(value){','export function embeddedBytes(value){\n if(value instanceof ArrayBuffer)return value.slice(0);');
  }else if(relative==='mission/ridge/scenery.mjs'){
   src=patch(src,'Uint8Array.from(atob(cliffs64),c=>c.charCodeAt(0))','new Uint8Array(cliffs64.slice(0))');
  }else if(relative==='mission/maps/registry.mjs'){
   src=patch(src,'export const openScenario=(definition,renderer)=>makeScenario(renderer,definition);','export const openScenario=async (definition,renderer)=>{const assets=await definition.loadVisualAndPhysics();return makeScenario(renderer,{...definition,...assets});};');
  }else if(variants.some(area=>relative==='mission/'+area+'/map.mjs')){
   for(const from of ["import {buildWorld} from './art.mjs'\n","import {assemble} from './fleet.mjs'\n","import {initPhysics,Race} from './sim.mjs'\n","import {pilot} from './pilot.mjs'\n"])src=patch(src,from,'');
   src=patch(src,',initPhysics,Race,assemble,buildWorld,pilot,',`,loadVisualAndPhysics:async()=>{const [visual,fleet,simulation,controller]=await Promise.all([import('./art.mjs'),import('./fleet.mjs'),import('./sim.mjs'),import('./pilot.mjs')]);return {buildWorld:visual.buildWorld,assemble:fleet.assemble,initPhysics:simulation.initPhysics,Race:simulation.Race,pilot:controller.pilot};},`);
  }else return;
  mods.add(relative);
  return {contents:src,loader:'js',resolveDir:path.dirname(args.path)};
 });
}}];
(async()=>{
 const build=await esbuild.build({entryPoints:{game:path.join(mission,'main.js')},bundle:true,splitting:true,format:'esm',platform:'browser',
  write:!ramPort,preserveSymlinks:true,target:'es2022',loader:{'.glsl':'text'},plugins,outdir:dest,chunkNames:'chunks/[name]-[hash]',minify:true,legalComments:'inline',
  define:{__RELAY_REFERENCE_STARTUP__:'false'},metafile:true,banner:{js:"performance.mark('relay-bundle-exec');"}});
 if(mods.size!==7||Object.keys(build.metafile.inputs).some(x=>x.endsWith('/fleet/studio.js')))throw Error('Unexpected optional source surface: '+[...mods]);
 const shell=txt(path.join(mission,'shell.html'));
 let html=shell;
 for(const [tag,file] of [['/*deck-style*/','hub/hub.css'],['<!--deck-shell-->','hub/shell.inc.html'],['/*comfort-style*/','hub/comfort.css'],
  ['/*drill-style*/','hub/drill.css'],['/*atv-style*/','hub/atv-instruments.css'],['<!--assist-shell-->','hub/assist.inc.html']]){
  html=patch(html,tag,txt(path.join(mission,file)));
 }
 html=patch(html,'<script>/*bundle*/</script>',
  '<script type="module" src="./game.js"></script><script>addEventListener("error",(e)=>{if(e.target instanceof HTMLScriptElement&&e.target.type==="module"){const p=document.getElementById("load-step");if(p)p.textContent="本地静态资源没有读完。请通过同一 localhost 服务重开，或打开原离线单页。";}},true);</script>');
 const look=txt(path.join(mission,'fleet','Pickup-Exterior-Credits.md'));
 const three=txt(req.resolve('three').replace(/[\\/][^\\/]+[\\/][^\\/]+$/,'/LICENSE'));
 const rapier=txt(path.join(mission,'physics/RAPIER-LICENSE.txt'));
 html+='\n<!-- '+three+' -->\n<!-- Rapier 0.21.0 Apache-2.0\n'+rapier+' -->\n<!-- '+look+' -->\n<!-- Retain the existing licenses directory, including Ultra-Water notices. -->'
  +['ULTRA-WATER-MIT.txt','ULTRA-WATER-THIRD-PARTY-NOTICES.md','White-Reef-PlantCatalog-Attribution.md'].map(name=>{
   const legal=txt(path.join(source,'licenses',name));if(legal.includes('-->'))throw Error('Invalid attribution '+name);
   return '\n<!-- '+name+'\n'+legal+'\n-->';
  }).join('');
 if(!html.includes('id="free-practice-launch"')&&(!html.includes('id="deck"')||!html.includes('id="binding-scope"')))throw Error('Official menu shell checks failed.');
 if(!ramPort)fs.writeFileSync(path.join(dest,'index.html'),html,{flag:'wx'});
 const compiled=new Map((build.outputFiles||[]).map(o=>[o.path,Buffer.from(o.contents)]));
 const graph=Object.fromEntries(Object.entries(build.metafile.outputs).map(([n,r])=>[path.resolve(n),r]));
 const entry=path.join(dest,'game.js'),needed=new Set([entry]);
 function walk(file){
  for(const imp of graph[file]?.imports??[]){
   if(imp.kind==='dynamic-import'||imp.external)continue;
   const p=path.resolve(imp.path);
   if(!graph[p]||needed.has(p))continue;
   needed.add(p);walk(p);
  }
 }
 walk(entry);
 const stat=p=>ramPort?compiled.get(p).length:fs.statSync(p).size;
 const initial=[...needed].map(p=>({file:path.relative(dest,p),bytes:stat(p)}));
 const deferred=Object.keys(graph).filter(p=>!needed.has(p));
 const all=[...generated.values()].sort((a,b)=>a.url.localeCompare(b.url));
 const manifest={offlineSHA256:exactOffline,terrainSHA256:expectedTerrain,
  initialHTMLBytes:Buffer.byteLength(html),initialStaticJS:{bytes:initial.reduce((a,b)=>a+b.bytes,0),files:initial},
  optionalRouteJS:{bytes:deferred.reduce((a,b)=>a+stat(b),0),count:deferred.length},sameOriginAssetBytes:all.reduce((a,b)=>a+b.bytes,0),
  immediatelyFetchedModelsAndTerrain:'Count actual requests from the browser; initialStaticJS alone is not initial full network payload.',
  codeChangesOnlyInOptionalBuild:[...mods].sort(),assets:all.map(({local,...publicEntry})=>publicEntry)};
 if(!ramPort)fs.writeFileSync(path.join(dest,'asset-checksums.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 if(ramPort){
  if(process.env.CUMULATIVE_SPLIT_MANIFEST)fs.writeFileSync(process.env.CUMULATIVE_SPLIT_MANIFEST,JSON.stringify(manifest,null,2)+'\n');
  const memory=new Map([...compiled].map(([file,bytes])=>['/'+path.relative(dest,file),{bytes,mime:'text/javascript; charset=utf-8'}]));
  const index={bytes:Buffer.from(html),mime:'text/html; charset=utf-8'};
  memory.set('/',index);memory.set('/index.html',index);
  const type={'.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
  const app=require('node:http').createServer((req,res)=>{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   const key=req.url.split('?',1)[0],m=memory.get(key);
   if(m){res.writeHead(200,{'Content-Type':m.mime,'Content-Length':m.bytes.length,'X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:m.bytes);return;}
   const found=generated.get(key.slice(1));
   if(!key.startsWith('/')||!found){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':type[path.extname(found.url)],'Content-Length':found.bytes,'X-Content-Type-Options':'nosniff'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(found.local).pipe(res);
  });
  app.listen(ramPort,'127.0.0.1',()=>console.log('Ready http://127.0.0.1:'+ramPort));
 }else console.log(JSON.stringify({...manifest,assets:all.map(({local,...publicEntry})=>publicEntry).length,initialStaticJS:{bytes:manifest.initialStaticJS.bytes,files:initial.length}}));
})().catch(e=>{console.error(e);process.exitCode=1;});
