import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {SKY_WINDOW51,windowWeight51,visibleSky51,lightWindowAtlas51} from './relief/sky-window-r51.mjs';
import {skyWindow51Data} from './relief/sky-window-r51.generated.mjs';

test('actual valley aperture uses directional occlusion and opens more above a bench',()=>{
 const flat=()=>0, ledge=(x,z)=>z>6?(z<14?14:0):0;
 const [unoccluded,ocean]=visibleSky51(flat,0,.18,0);
 assert.equal(unoccluded,1);assert.ok(ocean>.999&&ocean<1.001);
 const [trench,opening]=visibleSky51(ledge,0,.18,0);
 const [raised,higher]=visibleSky51(ledge,0,7.9,0);
 assert.ok(trench<.91&&opening<.85 && opening<trench);
 assert.ok(raised>trench+.05&&higher>opening+.05);
 const eastWall=(x,z)=>x>6?14:0;
 assert.ok(visibleSky51(eastWall,0,15,0)[0]>.999);
 assert.ok(visibleSky51(eastWall,0,.18,0)[1]>opening);
});

test('transition to exact legacy light at every boundary is smooth and fixed in world coordinates',()=>{
 for(const [x,z] of [[275,245],[276,245],[443.2,245],[444,245],[324,197],[324,196],[324,296],[324,297]])assert.equal(windowWeight51(x,z),0);
 for(const x of [304,325,365,406,415]) assert.equal(windowWeight51(x,247),1);
 assert.ok(windowWeight51(276.1,245)>0 && windowWeight51(276.1,245)<.001);
 assert.ok(windowWeight51(443.1,245)>0 && windowWeight51(443.1,245)<.001);
 assert.ok(windowWeight51(360,197.2)>0 && windowWeight51(360,197.2)<.001);
 for(const x of [276,298,304,367,415,443])for(const z of [201,216,238,249,276,291]){
  assert.ok(Math.abs(windowWeight51(x,z)-windowWeight51(x+.05,z+.05))<.01);
 }
});

test('small source-derived aperture has exact stored bytes and non-uniform surface / upper response',()=>{
 const data=Buffer.from(skyWindow51Data,'base64');
 assert.equal(data.length,SKY_WINDOW51.nx*SKY_WINDOW51.nz*4);
 assert.equal(createHash('sha256').update(data).digest('hex'),'79f5ec46bfb9996a98f8f34f646b43c1dd471acd449a77b39982b58185fe678a');
 let occluded=0,sheltered=0,open=0,directional=0;
 for(let i=0;i<data.length;i+=4){
  assert.ok(data[i+1]>=data[i]);
  if(data[i]<224)occluded++;
  if(data[i+1]-data[i]>24)sheltered++;
  if(data[i]>249)open++;
  if(data[i+3]<198)directional++;
 }
 assert.ok(occluded>620&&sheltered>280&&open>240&&directional>265);
 const f=lightWindowAtlas51(()=>0);
 for(let i=0;i<f.length;i+=4)assert.deepEqual(Array.from(f.subarray(i,i+4)),[255,255,11,255]);
});
