process.chdir(__dirname)
const fs=require('fs')
const js=require('esbuild').buildSync({entryPoints:['main.js'],bundle:true,minify:true,write:false,legalComments:'inline'}).outputFiles[0].text
fs.writeFileSync('追风海岸.html',fs.readFileSync('shell.html','utf8').replace('/*bundle*/',()=>js.replaceAll('</script','<\\/script'))+'\n<!-- '+fs.readFileSync('../node_modules/three/LICENSE','utf8')+' -->')
