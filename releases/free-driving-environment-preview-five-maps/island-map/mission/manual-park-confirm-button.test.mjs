import {test} from 'node:test';
import A from 'node:assert/strict';
import {createDockTap} from './dock-tap-rc4.mjs';
import {canConfirmManualPark,offerManualParkConfirm} from './handoff-input.mjs';

const owner={},focus={},context={owner,focus,code:'KeyZ',allowed:true};
test('White Tower manual parking requires no actual throttle even with the service brake held',()=>{
 for(const [input,ok] of [[{},true],[{brake:true},true],[{gas:true},false],[{gas:true,brake:true},false]])
  A.equal(canConfirmManualPark(input),ok);
});
test('Visible manual parking offers one current intent to the real next fixed step, and an active-throttle refusal never waits for release',()=>{
 const tap=createDockTap();
 for(const u of [{gas:true},{gas:true,brake:true}]){
  A.equal(offerManualParkConfirm(tap,u,context,true),false);A.equal(tap.take({...context,steps:true}),false);
 }
 A.equal(offerManualParkConfirm(tap,{brake:true},context,true),true);
 A.equal(offerManualParkConfirm(tap,{},context,true),false);A.equal(tap.take({...context,steps:false}),false);
 A.equal(tap.take({...context,steps:true}),true);A.equal(tap.take({...context,steps:true}),false);
 A.equal(offerManualParkConfirm(tap,{},context,true),true);
 A.equal(offerManualParkConfirm(tap,{gas:true},context,true),false);
 A.equal(tap.take({...context,steps:true}),false);
});
test('A manual park confirmation cannot survive a focus, attempt, binding or allowed-state change',()=>{
 const tap=createDockTap();
 A.equal(offerManualParkConfirm(tap,{},context,false),false);
 A.equal(offerManualParkConfirm(tap,{}, {...context,allowed:false},true),false);
 for(const update of [{owner:{}},{focus:{}},{code:'KeyO'},{allowed:false}]){
  A.equal(offerManualParkConfirm(tap,{},context,true),true);A.equal(tap.take({...context,...update,steps:true}),false);A.equal(tap.active(),false);
 }
});
