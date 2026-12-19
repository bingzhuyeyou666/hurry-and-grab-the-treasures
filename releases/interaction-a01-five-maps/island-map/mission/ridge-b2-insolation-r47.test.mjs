import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {b2LightResponse,b2ShoulderWeight,b2ShadowCandidates} from './ridge/b2-insolation-r47.mjs';
const gridX=Array.from({length:107},(_,i)=>i*1.5-40),gridS=Array.from({length:95},(_,i)=>i*1.5+31);
const flat=()=>16;
function process(trees=[],ground=flat,margin=()=>22){return b2LightResponse({ground,gridX,gridS,trees,margin});}
test('Scope has zero support off the actual B2 hillside, under water and inside road domain',()=>{
 A.ok(b2ShoulderWeight(54,102,19,12)>.89);
 for(const args of [[50,64,17,10],[130,104,17,10],[54,135,17,10],[54,101,.13,10],[54,101,15,-1]])A.equal(b2ShoulderWeight(...args),0,args);
 A.ok(b2ShoulderWeight(54,102,19,1)<b2ShoulderWeight(54,102,19,7));
 const away=process();A.equal(away(100,53,16),null);
 const a=away(54,103,16);A.equal(a[1],0);A.equal(a[3],0)
})
test('Actual overhead canopy affects its rooted ground and not the distant open gap',()=>{
 const a=process([{x:54,s:103,y:15.86,radius:2.3,h:6.2}]);
 const roots=a(54,103,16),between=a(64,102,16);
 A.ok(roots[1]>.58&&roots[3]>.48);
 A.ok(between[1]<.13);
 A.ok(roots[2]<between[2], 'rooted turf protects the base surface');
 const down=process([{x:54,s:103,y:-6,radius:2.3,h:6.2}]);A.equal(down(54,103,16)[1],0)
})
test('Constant slope is not darkened, but an actual facing ridge attenuates the sky',()=>{
 const slope=(x,s)=>16+.28*(x-54)-.14*(s-102);
 A.ok(process([],slope)(54,102,slope(54,102))[1]<.01);
 const wall=(x,s)=>16+Math.max(0,10-Math.abs(x-54)*1.08)*Math.min(1,Math.max(0,(s-104)*.38));
 const y=wall(54,102);A.ok(process([],wall)(54,102,y)[1]>.06)
})
test('Local effect leaves direct sun path unchanged and uses true licensed data inputs',()=>{
 const p=new URL('./ridge/b2-rock-surface-r47.mjs',import.meta.url),s=readFileSync(p,'utf8');
 A.match(s,/reflectedLight\.indirectDiffuse\*=/);
 A.match(s,/roughnessFactor=mix/);A.match(s,/r47reach=r47local\.x\*/);
 A.doesNotMatch(s,/reflectedLight\.directDiffuse\s*[*=]|gl_FragColor|depthWrite/);
 for(const f of ['aerial-rock-contact-r47.jpg','aerial-rock-contact-data-r47.png'])A.ok(readFileSync(new URL('./ridge/assets/'+f,import.meta.url)).length>10000)
})

test('The local existing tree subset is bounded, deterministic and excludes unrelated locations',()=>{
 const field=Array.from({length:50},(_,i)=>({x:5+i*1.5,s:96+i%4,y:15,h:6.2,radius:2}));
 const outside={x:-60,s:102,y:12,h:8,radius:2.8};
 const fx=b2ShadowCandidates([...field,outside]);
 A.equal(fx.size,24);A.equal(fx.has(outside),false);
 A.ok([...fx].every(x=>field.includes(x)));
 A.deepEqual([...fx],[...b2ShadowCandidates([...field].reverse())]);
});
