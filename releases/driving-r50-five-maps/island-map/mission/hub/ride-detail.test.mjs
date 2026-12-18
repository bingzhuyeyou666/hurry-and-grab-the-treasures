import {test} from 'node:test'
import A from 'node:assert/strict'
import {rideDetail} from './ride-detail.mjs'
const ski={kind:5},bike={kind:1};
test('Original islands retains post-handoff 120 seconds and its own speed representation',()=>{
 const lines=rideDetail(ski,{name:'三岛海域'},null).join(' ');
 A.match(lines,/三岛海域.*km\/h/);A.match(lines,/艇可操控时才开始计算 120 秒/);
});
test('Scenario speed and clock come from its descriptor and don’t fall back to islands',()=>{
 const spec={limit:80,ride:{speed:{5:17.3},bonus:6,freeTransfer:true}};
 const lines=rideDetail(ski,{name:'极夜灯湾'},spec).join(' ');
 A.match(lines,/62 km\/h/);A.match(lines,/80 秒/);A.match(lines,/6 秒/);A.match(lines,/两次换乘不扣时/);
 A.doesNotMatch(lines,/120 秒|256 km\/h|耐久/);
});
test('On unsupported modes, give actual availability or omit the unverified numeric spec',()=>{
 const mode={name:'路线图'};
 A.match(rideDetail(bike,mode,{limit:30}).join(' '),/不使用/);
 A.doesNotMatch(rideDetail({kind:2},mode,{limit:30}).join(' '),/km\/h|耐久/);
});
