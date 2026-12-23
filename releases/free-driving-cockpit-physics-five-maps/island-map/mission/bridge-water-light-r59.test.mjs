import test from 'node:test'
import assert from 'node:assert/strict'
import {BRIDGE_IRRADIANCE59 as cfg,bridgeWater59,bridgeWaterGain59 as gain,bridgeWaterReceiving59 as weight} from './relief/bridge-irradiance-r59.mjs'
test('Red bridge water light uses actual AS station in either direction, only during land',()=>{
 const x={road:'AS',cursor:342},len=486;
 assert.equal(gain(x,'land',len),1);
 assert.equal(gain({...x,reverse:true,cursor:len-x.cursor},'land',len),1);
 for(const stage of ['air','landing','dock','sea','won','idle'])assert.equal(gain(x,stage,len),0);
 for(const cursor of [0,309,368,404,NaN,Infinity])assert.equal(gain({...x,cursor},'land',len),0);
 assert.equal(gain({...x,road:'HF'},'land',len),0);
 assert.ok(gain({...x,cursor:322},'land',len)>.5&&gain({...x,cursor:322},'land',len)<1);
 for(const s of [cfg.begin,cfg.end])assert.equal(gain({...x,cursor:s},'land',len),0);
});
test('Water receives a soft edge under the original caster without traversing other scopes',()=>{
 assert.equal(weight(322,254),1);
 for(const [x,z] of [[270,254],[380,254],[322,210],[322,302],[750,430]])assert.equal(weight(x,z),0);
 assert.ok(weight(327,285)>0&&weight(327,285)<1);
 assert.equal((bridgeWater59.match(/texture2D\(shadowTex/g)||[]).length,4);
 assert.match(bridgeWater59,/sunVP\*vec4\(p,1\.\)/);
 assert.match(bridgeWater59,/mist>\.05/);
 assert.match(bridgeWater59,/if\(mask<\.001\)return rgb/);
 assert.doesNotMatch(bridgeWater59,/new T\.|texture2D\(cliff|texture2D\(cloudMap/);
});
