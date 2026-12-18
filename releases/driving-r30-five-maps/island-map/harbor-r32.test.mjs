import test from 'node:test';
import A from 'node:assert/strict';
import {considerPort,considerOptics,visualDepth,HARBOR_ZONE} from './mission/harbor/site.mjs';
import {createPreferences} from './mission/hub/preferences.js';
test('near-port option is gated to the original dock and leaves ready/air/old visuals intact',()=>{
 const p={x:752,y:1.42,z:447};
 A.ok(considerPort('dock',p,'standard',false,false,true));
 A.ok(considerOptics('sea',p,true));
 A.ok(!considerOptics('dock',p,true));
 for(const st of ['ready','air','landing'])A.ok(!considerPort(st,p,'high',false,false,true));
 A.ok(!considerPort('sea',p,'low',false,false,true));
 A.ok(!considerPort('sea',p,'standard',true,false,true));
 A.ok(!considerPort('sea',p,'standard',false,true,true));
 A.ok(!considerPort('sea',p,'standard',false,false,false));
 A.ok(!considerPort('sea',{x:901,z:514},'high',false,false,true));
 A.ok(!considerOptics('sea',{x:751,y:19,z:446},true));
 A.equal(HARBOR_ZONE.waterRadius,30);
});
test('optical bottom is below zero across the entire local pass; no rule geometry is changed',()=>{
 const terrain=(x,z)=>Math.sin(x*.4)+Math.cos(z*.7)-2;
 for(let x=686;x<=812;x++)for(let z=410;z<491;z++){
  const q=visualDepth(x,z,terrain);
  A.ok(Number.isFinite(q)&&q<=-.115&&q>=-4.6);
 }
});
test('new option preserves legacy prefs, unknown inputs, and never writes to the save key',()=>{
 const k='archipelago.comfort.v1', memory=new Map([[k,JSON.stringify({version:1,wetOptics:true,classicSea:false,quality:'high',guide:false})],['archipelago.progress','precious']]);
 const storage={getItem:q=>memory.get(q),setItem:(q,v)=>memory.set(q,v)};
 const p=createPreferences({storage});
 A.equal(p.get().harborPhoto,false);A.equal(p.get().wetOptics,true);A.equal(p.get().quality,'high');
 p.update({harborPhoto:true});A.equal(p.update({harborPhoto:3}).harborPhoto,true);
 A.equal(createPreferences({storage}).get().harborPhoto,true);
 A.equal(memory.get('archipelago.progress'),'precious');
});

import {Matrix4,BufferGeometry,Float32BufferAttribute} from 'three';
import {splitOpticalIndex} from './mission/harbor/port-index.mjs';
test('selects true original triangles by world-halfspace and keeps real UV attributes',()=>{
 const g=new BufferGeometry();
 const points=new Float32BufferAttribute([0,-1,0,1,-.7,0,0,-.4,1, 0,1,0,1,1,0,0,1,1, 0,-.2,0,1,1,0,0,.02,1],3);
 const uv=new Float32BufferAttribute(new Float32Array(18),2);
 g.setAttribute('position',points);g.setAttribute('uv',uv);
 const deep=splitOpticalIndex(g,new Matrix4(),true),mirror=splitOpticalIndex(g,new Matrix4(),false);
 A.deepEqual(Array.from(deep.index.array),[0,1,2,6,7,8]);A.strictEqual(deep.getAttribute('uv'),uv);
 A.deepEqual(Array.from(mirror.index.array),[3,4,5,6,7,8]);A.strictEqual(mirror.getAttribute('position'),points);
 A.equal(splitOpticalIndex(g,new Matrix4().makeTranslation(0,-5,0),false),null);
});
