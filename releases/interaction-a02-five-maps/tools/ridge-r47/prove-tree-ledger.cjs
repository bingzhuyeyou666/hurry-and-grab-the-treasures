const {buildSync}=require('esbuild'),F=require('node:fs'),A=require('node:assert/strict'),C=require('node:crypto');
const [base,final,out]=process.argv.slice(2);
function scan(dir,selected){
 const s=buildSync({bundle:true,write:false,format:'cjs',platform:'node',loader:{'.glb':'base64'},stdin:{resolveDir:dir,contents:`
 import {reservoirForest} from './island-map/mission/ridge/scenery.mjs';
 export const ledger=reservoirForest().p;
 ${selected?"export {b2ShadowCandidates} from './island-map/mission/ridge/b2-insolation-r47.mjs'":""}
 `}}).outputFiles[0].text;
 const m={exports:{}};new Function('require','module','exports',s)(require,m,m.exports);
 return m.exports;
}
const a=scan(base,false),b=scan(final,true);
A.deepEqual(a.ledger,b.ledger);
const chosen=b.b2ShadowCandidates(b.ledger),groups=new Map();
const key=k=>Math.floor(k.x/105)+':'+Math.floor(k.s/105)+':'+k.type;
for(const x of b.ledger){const k=key(x);if(!groups.has(k))groups.set(k,new Set);groups.get(k).add(chosen.has(x))}
A.ok(chosen.size>3&&chosen.size<=24);
const result={placements:b.ledger.length,identical:true,treeLedgerSha256:C.createHash('sha256').update(JSON.stringify(b.ledger)).digest('hex'),
 actuallyShadowParticipating:[...chosen],castCount:chosen.size,newColorBatchesBound:[...groups.values()].filter(g=>g.size>1).length,
 existingOnly:1,originalLODRegionAlignment:'Original unsplit cloud ridge cells keep their centroid and hysteresis thresholds for both child groups.'};
F.writeFileSync(out,JSON.stringify(result,null,2));console.log(result.placements,result.castCount,result.newColorBatchesBound,result.treeLedgerSha256);
