import test from 'node:test';
import A from 'node:assert/strict';
import {SEA_SUPPLY} from './pursuit-presence.mjs';
import {kitDirection,kitGuideCopy} from './sea-kit-guide.mjs';
const p=(x,z,heading=0)=>({p:{x,z},heading}),kit={picked:false},keys=k=>({left:'U',right:'I'})[k];
test('retains reachable moving berth geometry and gives actual left then a left return after the miss',()=>{
 const spawn=kitDirection(p(749,444),kit);
 A.equal(spawn.turn,'left');A.equal(spawn.half,'ahead');
 A.match(kitGuideCopy(spawn,keys),/左前方.*U 转向双杠浮标/);
 const missed=kitDirection(p(749,450.79417),kit);
 A.ok(missed.back&&missed.turn==='left');
 A.match(kitGuideCopy(missed,keys),/左后方.*U 回转拾取/);
 const turned=kitDirection(p(749,450.79417,Math.atan2(SEA_SUPPLY.x-749,SEA_SUPPLY.z-450.79417)),kit);
 A.equal(turned.turn,null);A.match(kitGuideCopy(turned,keys),/驶过拾取两枚/);
});
test('guide off, pickup, practice, stale distance, lost target or invalid position have no navigator',()=>{
 const near=p(749,444);
 for(const v of [{active:false},{guide:false},{healthy:false}])A.equal(kitDirection(near,kit,v),null);
 A.equal(kitDirection(near,{picked:true}),null);
 A.equal(kitDirection(p(749,1000),kit),null);
 A.equal(kitDirection(p(749,444,NaN),kit),null);
 A.equal(kitGuideCopy(null,keys),'');
});
