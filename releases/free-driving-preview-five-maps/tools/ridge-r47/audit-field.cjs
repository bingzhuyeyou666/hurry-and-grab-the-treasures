const {buildSync}=require('esbuild'), F=require('node:fs'),assert=require('node:assert/strict');
const project=process.argv[2],out=process.argv[3];
const assembled=buildSync({bundle:true,write:false,format:'cjs',platform:'node',loader:{'.glb':'base64'},stdin:{resolveDir:project,contents:`
 import {ground,fieldX,fieldS} from './island-map/mission/ridge/terrain-data.mjs';
 import {reservoirForest,ridgeMargin} from './island-map/mission/ridge/scenery.mjs';
 import {b2LightResponse} from './island-map/mission/ridge/b2-insolation-r47.mjs';
 const {p:trees}=reservoirForest();
 const fx=b2LightResponse({ground,gridX:fieldX,gridS:fieldS,trees,margin:ridgeMargin});
 const out=[],strong=[],roots=[];
 for(const x of fieldX){
  if(x<0||x>123)continue;
  for(const s of fieldS){
   if(s<68||s>130)continue;
   const y=ground(x,s),skin=fx(x,s,y);
   if(skin){
    let a={x,s,y,skin};
    if(skin[0]>.25)out.push(a);
    if(skin[0]>.25&&skin[1]>.40)strong.push(a);
    if(skin[0]>.25&&skin[3]>.26)roots.push(a);
   }
  }
 }
 module.exports={counts:fx.stats(),totalGroundVertices:fieldX.length*fieldS.length,oldTrees:trees.length,observed:out.length,occludedPoints:strong.length,roots:roots.length,examples:[...strong.slice(0,4),...roots.slice(-4)]};
 `}}).outputFiles[0].text;
let m={exports:{}};new Function('require','module','exports',assembled)(require,m,m.exports);
const a=m.exports;assert.ok(a.observed>350);assert.ok(a.occludedPoints>12);assert.ok(a.roots>12);
F.writeFileSync(out,JSON.stringify(a,null,2));console.log(a.counts,a.occludedPoints,a.roots);
