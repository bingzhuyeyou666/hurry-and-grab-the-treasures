import test from 'node:test';
import assert from 'node:assert/strict';
import {retainGasOnHandoff} from './handoff-input.mjs';
test('accepting a transfer preserves exactly the genuinely held configured gas, no other action',()=>{
 const keys=new Set(['KeyU','KeyW','KeyF','KeyA','KeyE','Space','Digit1']);
 assert.equal(retainGasOnHandoff(keys,{gas:'KeyU',brake:'KeyS'}),true);
 assert.deepEqual([...keys],['KeyU']);
 keys.delete('KeyU');
 assert.equal(retainGasOnHandoff(keys,{gas:'KeyU',brake:'KeyS'}),false);
 assert.deepEqual([...keys],[]);
});
test('no throttle manufactured: brake conflict, focus loss and a released or unmapped key clear everything',()=>{
 for(const [held,active,gas] of [[['KeyW','KeyS'],true,'KeyW'],[['KeyW'],false,'KeyW'],[['KeyF'],true,'KeyW'],[['KeyW'],true,null]]){
  const keys=new Set(held);
  assert.equal(retainGasOnHandoff(keys,{gas,brake:'KeyS',active}),false);
  assert.deepEqual([...keys],[]);
 }
});
test('a held key does not accumulate; clearing for skip/pause cannot recreate it',()=>{
 const keys=new Set(['KeyW']);
 const retain=()=>retainGasOnHandoff(keys,{gas:'KeyW',brake:'KeyS'});
 assert.equal(retain(),true);assert.equal(retain(),true);
 keys.clear();assert.equal(retain(),false);
 keys.add('KeyW');assert.equal(retain(),true);
});
