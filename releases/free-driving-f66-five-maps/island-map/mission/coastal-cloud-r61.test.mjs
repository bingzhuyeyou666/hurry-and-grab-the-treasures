import test from 'node:test';
import assert from 'node:assert/strict';
import {bakedCoastalCloud,cloudGain61,coastSpec,newCoastalCloud} from './relief/coastal-cloud-r61.mjs';
import {approach} from '../routes.js';

const [X,Y,Z]=coastSpec.size,index=(x,y,z)=>(z*Y+y)*X+x;
test('original baked world volume has depth and fades to padding on every face',()=>{
 const r=bakedCoastalCloud();
 assert.equal(r.length,X*Y*Z);
 let filled=0;
 for(let z=0;z<Z;z++)for(let y=0;y<Y;y++)for(let x=0;x<X;x++){
  const v=r[index(x,y,z)];
  if(v){
   filled++;
   const q=[x,y,z].map((k,i)=>coastSpec.min[i]+(coastSpec.max[i]-coastSpec.min[i])*(k+.5)/coastSpec.size[i]);
   assert.ok(coastSpec.blocks.some(([lo,hi])=>q.every((p,i)=>p>=lo[i]&&p<=hi[i])));
  }
  if(x<2||x>=X-2||y<2||y>=Y-2||z<2||z>=Z-2)assert.equal(v,0);
 }
 assert.ok(coastSpec.blocks.length>3&&coastSpec.blocks.length<=12);
 assert.ok(filled>16000&&filled<r.length*.25);
 const texture=newCoastalCloud();
 assert.equal(texture.isData3DTexture,true);assert.deepEqual(texture.image.data,r);
 assert.equal(texture.generateMipmaps,false);texture.dispose();
});
test('cloud rendering gate follows the real encounter stage, not input, HP or camera view',()=>{
 const len=approach.getLength();
 const ok={stage:'air',player:{arc:len*.28,kind:0}};
 assert.equal(cloudGain61(ok,110,len),1);
 assert.equal(cloudGain61({...ok,stage:'paused',resumeAs:'air'},110,len),1);
 for(const stage of ['ready','landing','land','dock','sea','won','lost']){
  assert.equal(cloudGain61({...ok,stage},110,len),0);
 }
 assert.equal(cloudGain61(ok,20,len),0);
 assert.ok(cloudGain61(ok,60,len)>0&&cloudGain61(ok,60,len)<1);
 assert.equal(cloudGain61({...ok,player:{arc:len+120,kind:0}},110,len),0);
 assert.equal(cloudGain61({...ok,player:{arc:40,kind:2}},110,len),0);
});
