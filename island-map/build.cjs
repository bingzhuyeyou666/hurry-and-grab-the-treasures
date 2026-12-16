const fs=require('fs')
process.chdir(__dirname)
const js=require('esbuild').buildSync({entryPoints:['main.js'],bundle:true,minify:true,write:false,legalComments:'inline'}).outputFiles[0].text
fs.writeFileSync('群岛追缉-3D地图.html',fs.readFileSync('screen.html','utf8').replace('/*bundle*/',()=>js.replaceAll('</script','<\\/script'))+'\n<!-- '+fs.readFileSync('../node_modules/three/LICENSE','utf8')+' -->')
