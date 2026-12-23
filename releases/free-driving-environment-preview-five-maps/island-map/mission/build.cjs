const fs=require('node:fs')
const {join}=require('node:path')
const esbuild=require('esbuild')
const {createHash}=require('node:crypto')
const root=join(__dirname,'fleet')
const heroPaths={ stand:'hero.glb', fly:'hero-fly.glb',bike:'hero-bike.glb',car:'hero-car.glb',ski:'hero-ski.glb' }
const parts=Object.entries(heroPaths).filter(([,p])=>fs.existsSync(join(root,p)))
if(parts.length<5 && process.env.FLEET_DRAFT!=='1'){
  throw Error('正式构建缺角色姿势，仅允许在跑内部开发检查时 FLEET_DRAFT=1：'+Object.keys(heroPaths).filter(k=>!parts.some(([x])=>x===k)).join(', '))
}
const shim=parts.map(([k,f])=>"import "+k+" from './"+f+"';").join('\n')+"\nexport default {"+parts.map(([k])=>k).join(',')+"}\n"
fs.writeFileSync(join(root,'hero-assets.generated.js'),shim)
const items=['tide_compass','star_chart','obsidian_core','coral_casket','bridge_plaque','fog_beacon'];
const itemDir=join(__dirname,'treasure-assets');
const hasItems=items.filter(k=>fs.existsSync(join(itemDir,k+'.glb')));
const draft=process.env.TREASURE_DRAFT==='1';
if(!draft&&hasItems.length!==items.length)throw Error('发行版本需要六件真实模型：'+items.filter(k=>!hasItems.includes(k)).join(', '));
const itemShim=hasItems.map(k=>"import "+k+" from './"+k+".glb';").join('\n')+"\nexport default {"+hasItems.join(',')+"};\n"
 +"export const fingerprints="+JSON.stringify(Object.fromEntries(hasItems.map(k=>[k,createHash('sha256').update(fs.readFileSync(join(itemDir,k+'.glb'))).digest('hex')])))+";\n";
fs.writeFileSync(join(itemDir,'catalog.generated.js'),itemShim)
const reference=process.env.RELAY_STARTUP_REFERENCE==='1';
const src=esbuild.buildSync({entryPoints:[join(__dirname,'main.js')],loader:{'.glb':'base64','.jpg':'dataurl','.png':'dataurl','.glsl':'text'},bundle:true,minify:true,write:false,legalComments:'inline',define:{__RELAY_REFERENCE_STARTUP__:String(reference)},banner:{js:"performance.mark('relay-bundle-exec');"}}).outputFiles[0].text
const html=fs.readFileSync(join(__dirname,'shell.html'),'utf8')
 .replace('/*deck-style*/',()=>fs.readFileSync(join(__dirname,'hub/hub.css'),'utf8'))
 .replace('<!--deck-shell-->',()=>fs.readFileSync(join(__dirname,'hub/shell.inc.html'),'utf8'))
 .replace('/*comfort-style*/',()=>fs.readFileSync(join(__dirname,'hub/comfort.css'),'utf8'))
 .replace('/*drill-style*/',()=>fs.readFileSync(join(__dirname,'hub/drill.css'),'utf8'))
 .replace('/*atv-style*/',()=>fs.readFileSync(join(__dirname,'hub/atv-instruments.css'),'utf8'))
 .replace('<!--assist-shell-->',()=>fs.readFileSync(join(__dirname,'hub/assist.inc.html'),'utf8'))
for(const id of ['vault-tab','preview-gallery-back','preview-note','resultCollection','resultIssue','enemyCargo']){
 if(!html.includes('id="'+id+'"'))throw Error('缺收藏界面控件：'+id)
}
const license=fs.readFileSync(require.resolve('three').replace(/[\\/][^\\/]+[\\/][^\\/]+$/,'/LICENSE'),'utf8')
const legal="\n<!-- Rapier 0.21.0 Apache-2.0\n"+fs.readFileSync(join(__dirname,"physics/RAPIER-LICENSE.txt"),"utf8")+" -->";
const exteriorCredit=fs.readFileSync(join(root,'Pickup-Exterior-Credits.md'),'utf8');
if(exteriorCredit.includes('-->'))throw Error('Malformed pickup attribution.');
const output=parts.length===5&&!draft?'群岛追缉-五图联航.html':'群岛追缉-收藏联调草稿.html'
const retainedNoticeNames=['ULTRA-WATER-MIT.txt','ULTRA-WATER-THIRD-PARTY-NOTICES.md','White-Reef-PlantCatalog-Attribution.md','Motopedia-Instrument-Pods-Attribution.md','Tidal-Port-Mapzen-Relief-Attribution.md','Tidal-Port-Warehouses-CC0-Attribution.md','Original-Islands-PD-City-Viaduct-Attribution.md','Tidal-Port-Dock-Street-Attribution.md','White-Reef-NOAA-CUDEM-Attribution.md','Cloud-Ridge-swisstopo-PolyHaven-Attribution.md','Polar-Bay-ArcticDEM-Attribution.md'];
const retainedNotices=retainedNoticeNames.map(name=>{
 const notice=fs.readFileSync(join(__dirname,'../../licenses',name),'utf8');
 if(notice.includes('-->'))throw Error('Malformed distribution attribution '+name);
 return '\n<!-- '+name+'\n'+notice+'\n-->';
}).join('');
fs.writeFileSync(join(__dirname,'../'+output),html.replace('/*bundle*/',()=>src.replaceAll('</script','<\\/script'))+'\n<!-- '+license+' -->'+legal+'\n<!-- '+exteriorCredit+' -->'+retainedNotices)
console.log('Built '+output)
