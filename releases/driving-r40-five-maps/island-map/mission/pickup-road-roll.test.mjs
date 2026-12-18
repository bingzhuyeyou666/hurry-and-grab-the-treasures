import assert from 'node:assert/strict';
import test from 'node:test';
import {pickupRoadRoll,driveSignal} from './feedback.mjs';
const truck={kind:2,road:'AS',speed:0};
const get=(v,stage='land',stalled=false,grace=0)=>pickupRoadRoll(stage,{...truck,speed:v},stalled,grace);
test('road sound uses actual forward or reverse motion, not a simulated gear or a pedal',()=>{
 assert.equal(get(0),0);assert.equal(get(.065),0);assert.equal(get(-.065),0);
 assert.equal(get(.6),get(-.6));assert.ok(get(.6)>0&&get(.6)<get(.92)&&get(.92)<get(1.6));
 assert.equal(get(2.56),1);assert.equal(get(11),1);
 assert.equal(get(NaN),0);assert.equal(get(Infinity),0);
 assert.equal(driveSignal('land',{...truck,speed:1.22},{gas:true}).speed,driveSignal('land',{...truck,speed:1.22},{}).speed);
});
test('no rolling layer at stall, during restart grace, in transfers or on another vehicle',()=>{
 for(const s of ['air','landing','dock','sea','paused','ready','won','lost'])assert.equal(get(2,s),0,s);
 assert.equal(get(2,'land',true),0);assert.equal(get(2,'land',false,1),0);
 assert.equal(pickupRoadRoll('land',{...truck,road:null,speed:2}),0);
 for(const kind of [0,1,5,7])assert.equal(pickupRoadRoll('land',{...truck,kind,speed:2}),0);
});
