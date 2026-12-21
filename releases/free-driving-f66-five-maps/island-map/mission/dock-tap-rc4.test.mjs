import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDockTap} from './dock-tap-rc4.mjs';
const mission={},canvas={},button={}, fresh={owner:mission,focus:canvas,code:'KeyE',allowed:true,trusted:true,repeat:false,held:false};
test('a live tap survives sub-step paints, exactly one eligible game step and no further',()=>{
 const tap=createDockTap();
 assert.equal(tap.offer(fresh),true);
 assert.equal(tap.offer(fresh),false);
 for(let i=0;i<6;i++)assert.equal(tap.take({...fresh,steps:false}),false);
 assert.equal(tap.active(),true);assert.equal(tap.take({...fresh,steps:true}),true);
 assert.equal(tap.active(),false);assert.equal(tap.take({...fresh,steps:true}),false);
});
test('a parked HUD alone cannot accept old repeats, synthetic events or a press before the actual prompt',()=>{
 for(const opt of [{allowed:false},{trusted:false},{repeat:true},{held:true},{code:null},{focus:null},{owner:null}]){
  const tap=createDockTap();assert.equal(tap.offer({...fresh,...opt}),false);
  assert.equal(tap.take({...fresh,steps:true}),false);
 }
});
test('blur, pause, changed eligibility or binding, focus, and replacement mission cancel without a deferred retry',()=>{
 for(const change of [{allowed:false},{focus:button},{owner:{}},{code:'KeyI'}]){
  const tap=createDockTap();assert.equal(tap.offer(fresh),true);
  assert.equal(tap.take({...fresh,...change,steps:false}),false);
  assert.equal(tap.take({...fresh,steps:true}),false);
 }
 const tap=createDockTap();assert.equal(tap.offer(fresh),true);tap.clear();
 assert.equal(tap.take({...fresh,steps:true}),false);
 assert.equal(tap.offer({...fresh,code:'KeyI'}),true);
 assert.equal(tap.take({...fresh,code:'KeyI',steps:true}),true);
});
