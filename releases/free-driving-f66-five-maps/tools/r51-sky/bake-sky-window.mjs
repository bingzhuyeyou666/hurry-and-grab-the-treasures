import {buildSync} from 'esbuild';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve('.');
const scratch=mkdtempSync(join(tmpdir(),'r51-terrain-bake.'));
const out=join(scratch,'true-terrace.mjs');
buildSync({stdin:{contents:`export {terrain} from './island-map/land.js';export {lightWindowAtlas51,SKY_WINDOW51} from './island-map/mission/relief/sky-window-r51.mjs';`,resolveDir:root},
 bundle:true,platform:'node',format:'esm',loader:{'.glb':'base64','.jpg':'dataurl','.png':'dataurl','.glsl':'text'},
 define:{__RELAY_REFERENCE_STARTUP__:'false'},outfile:out});
const {terrain,lightWindowAtlas51,SKY_WINDOW51}=await import(pathToFileURL(out));
const data=Buffer.from(lightWindowAtlas51(terrain));
const hash=createHash('sha256').update(data).digest('hex');
const p=resolve(process.argv[2]||'island-map/mission/relief/sky-window-r51.generated.mjs');
writeFileSync(p,`// Baked from original game terrain; rebuild via tools/r51-sky/bake-sky-window.mjs.\nexport const skyWindow51Data='${data.toString('base64')}';\n`);
console.log(JSON.stringify({atlas:SKY_WINDOW51,bytes:data.length,sha256:hash}));
