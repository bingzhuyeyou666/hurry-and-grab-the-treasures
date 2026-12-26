import {test} from 'node:test';
import A from 'node:assert/strict';
import {createDockTap} from './dock-tap-rc4.mjs';
import {canConfirmWorldLand,offerWorldLandConfirm} from './handoff-input.mjs';
const owner={},focus={},context={owner,focus,code:'KeyO',allowed:true};
test('Original world pickup service-brake priority and motorcycle no-throttle boarding remain distinct',()=>{
 for(const [input,pickup,bike] of [[{},true,true],[{gas:true},false,false],[{brake:true},true,true],[{gas:true,brake:true},true,false]]){
  A.equal(canConfirmWorldLand('pickup',input),pickup);A.equal(canConfirmWorldLand('bike',input),bike);
 }
 A.equal(canConfirmWorldLand('unknown',{}),false);
});
test('A real visible land button offers only an eligible intent for the next actual fixed step, never double or banked throttle confirmation',()=>{
 const tap=createDockTap();
 A.equal(offerWorldLandConfirm(tap,'pickup',{gas:true},context,true),false);
 A.equal(tap.take({...context,steps:true}),false);
 A.equal(offerWorldLandConfirm(tap,'bike',{gas:true,brake:true},context,true),false);
 A.equal(tap.active(),false);
 A.equal(offerWorldLandConfirm(tap,'pickup',{gas:true,brake:true},context,true),true);
 A.equal(offerWorldLandConfirm(tap,'pickup',{},context,true),false);
 A.equal(tap.take({...context,steps:false}),false);A.equal(tap.active(),true);
 A.equal(tap.take({...context,steps:true}),true);A.equal(tap.take({...context,steps:true}),false);
 A.equal(offerWorldLandConfirm(tap,'bike',{},context,true),true);
 A.equal(offerWorldLandConfirm(tap,'bike',{gas:true},context,true),false);
 A.equal(tap.take({...context,steps:true}),false);
});
test('An untrusted, hidden, stale focus, owner or re-bound button must not carry a parked confirmation',()=>{
 const tap=createDockTap();
 A.equal(offerWorldLandConfirm(tap,'pickup',{},context,false),false);
 A.equal(offerWorldLandConfirm(tap,'pickup',{}, {...context,allowed:false},true),false);A.equal(tap.active(),false);
 for(const update of [{owner:{}},{focus:{}},{code:'KeyE'},{allowed:false}]){
  A.equal(offerWorldLandConfirm(tap,'bike',{},context,true),true);
  A.equal(tap.take({...context,...update,steps:true}),false);A.equal(tap.active(),false);
 }
});
