import test from 'node:test';
import assert from 'node:assert/strict';
import {WorldBikeMission} from './world-bike-route.mjs';
import {WorldPickupMission} from './pickup-world-mission.mjs';
import {roads} from '../routes.js';
// Real legal flight/ride, actual measured frame 46445; this is the isolated
// state-rule regression, not a replacement for production route replay.
const behind={x:399.0866216039449,y:3,z:248.8229277448558,h:2.294560985785074};
const ahead={x:397.8355609635199,y:3,z:249.6328661586963,h:1.4247179636863685};
function setup(kind){
 const roadWorld={support(){throw Error('scan eligibility does not step the vehicle');}};
 const m=kind===1?new WorldBikeMission({roadWorld}):new WorldPickupMission({roadWorld});
 m.stage='land';m.player.kind=kind;m.player.road='AS';m.player.reverse=false;m.player.cursor=427.4608796801238;m.carried='scan';
 let pose=behind;
 if(kind===1){m.worldBike=true;m.bike={read:()=>pose};}else{m.worldPickup=true;m.chassis={read:()=>pose};}
 return {m,front(){pose=ahead;m.player.cursor=426.3020855940006;},back(){pose=behind;m.player.cursor=427.4608796801238;}};
}
test('real landed motorcycle cannot spend a scanner on a wholly behind physical obstacle, but can after actively turning back',()=>{
 const {m,front,back}=setup(1);
 assert.deepEqual(m.landScanTargets(),[]);
 assert.equal(m.useItem(),false);assert.equal(m.carried,'scan');assert.equal(m.scanTicks,0);
 assert.deepEqual(m.drain(),[{type:'item-refused',cause:'no-ahead'}]);
 front();assert.deepEqual(m.landScanTargets().map(x=>[x.id,x.bypass]),[['valley-crates','左']]);assert(m.useItem());
 const remaining=m.scanTicks;assert.equal(remaining,540);assert.equal(m.carried,null);assert.equal(m.counts.used,1);
 back();assert.deepEqual(m.snapshot().ahead,[]);assert.equal(m.scanTicks,remaining);
 front();assert.deepEqual(m.snapshot().ahead.map(x=>x.id),['valley-crates']);assert.equal(m.scanTicks,remaining);
});
test('existing pickup and non-free route scan range, refusal, and bypass stay unchanged',()=>{
 const {m,front,back}=setup(2);assert.deepEqual(m.landScanTargets(),[]);assert.equal(m.useItem(),false);front();assert.equal(m.landScanTargets()[0].id,'valley-crates');
 m.player.cursor=roads.AS.len;assert.equal(m.landScanTargets().length,0);
 m.worldPickup=false;m.player.cursor=426.3;assert.equal(m.landScanTargets()[0].id,'valley-crates');
});
