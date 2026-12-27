import {test} from 'node:test';
import A from 'node:assert/strict';
import {createBindings,STORAGE_KEY} from './keybinds.mjs';
import {createVehicleBindings,VEHICLE_KEYS_STORAGE} from './vehicle-bindings.mjs';
const disk=(init={})=>{const m=new Map(Object.entries(init));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),m}};
test('All four non-air seats accept the aircraft-only arrows independently; real flight/same-seat/shared controls remain protected',()=>{
 const s=disk(),g=createBindings({storage:s}),v=createVehicleBindings(g,{storage:s});
 for(const id of ['pickup','bike','atv','boat']){
  A.equal(v.actionFor(id,'ArrowUp'),null);A.equal(v.actionFor(id,'ArrowDown'),null);
  A(v.bind(id,'gas',{code:'ArrowUp'}).ok);A(v.bind(id,'brake',{code:'ArrowDown'}).ok);
  A.equal(v.actionFor(id,'ArrowUp'),'gas');A.equal(v.actionFor(id,'ArrowDown'),'brake');
  A.equal(v.bind(id,'left',{code:'ArrowUp'}).code,'conflict');A.equal(v.bind(id,'right',{code:'KeyP'}).code,'conflict');
 }
 A.equal(v.actionFor('flight','ArrowUp'),'up');A.equal(v.actionFor('flight','ArrowDown'),'down');
 A.equal(v.bind('flight','gas',{code:'ArrowUp'}).code,'conflict');A.equal(v.bind('flight','brake',{code:'ArrowDown'}).code,'conflict');
 const reload=createVehicleBindings(g,{storage:s});
 for(const id of ['pickup','bike','atv','boat']){A.equal(reload.actionFor(id,'ArrowUp'),'gas');A.equal(reload.actionFor(id,'ArrowDown'),'brake');A.equal(reload.info(id).conflict,null);}
 A(reload.reset('pickup').ok);A.equal(reload.actionFor('pickup','ArrowUp'),null);A.equal(reload.actionFor('boat','ArrowUp'),'gas');
});
test('Ground arrows and inherited flight-only rebindings discard cross-seat holds, preserving existing common physical controls',()=>{
 const s=disk(),g=createBindings({storage:s}),v=createVehicleBindings(g,{storage:s});
 A(v.bind('pickup','gas',{code:'ArrowUp'}).ok);A(v.bind('pickup','brake',{code:'ArrowDown'}).ok);
 let held=new Set(['ArrowUp','ArrowDown','KeyE']);A(v.discardSwitch(held,'flight','pickup'));A.deepEqual([...held],['KeyE']);
 held=new Set(['ArrowUp','ArrowDown','KeyE']);A(v.discardSwitch(held,'pickup','flight'));A.deepEqual([...held],['KeyE']);
 // Same-motion legacy transfers still preserve an actual shared gas hold;
 // vertical commands nevertheless cannot leak into or from the other seat.
 held=new Set(['KeyW','ArrowUp','ArrowDown']);A.equal(v.discardSwitch(held,'flight','bike'),false);A.deepEqual([...held],['KeyW']);
 held=new Set(['KeyW','ArrowUp']);A.equal(v.discardSwitch(held,'bike','flight'),false);A.deepEqual([...held],['KeyW']);
 A(v.bind('pickup','gas',{code:'KeyI'}).ok);
 // A real global aircraft-only use of the same key is not a common
 // conflict with this ground profile. The aircraft still owns that key.
 A.equal(g.bind('up',{code:'KeyI'},v.commonConflicts).ok,true);v.refresh();
 A.equal(v.actionFor('pickup','KeyI'),'gas');A.equal(v.actionFor('flight','KeyI'),'up');
 A.equal(v.bind('flight','left',{code:'KeyI'}).code,'conflict');
 A.equal(v.actionFor('boat','KeyI'),null);
});
