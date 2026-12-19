const f=require('node:fs'),p=require('node:path'),b=require('esbuild');
const file=b.buildSync({entryPoints:[p.join(__dirname,'studio.js')],loader:{'.glb':'base64'},bundle:true,minify:true,write:false,legalComments:'inline'}).outputFiles[0].text
f.writeFileSync(p.join(__dirname,'车辆转台.html'),f.readFileSync(p.join(__dirname,'studio.html'),'utf8').replace('/*bundle*/',()=>file.replaceAll('</script','<\\/script')));
