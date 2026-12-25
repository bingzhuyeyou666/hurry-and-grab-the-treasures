import test from 'node:test';
import A from 'node:assert/strict';
import {scenarioDriveSignal} from './feedback.mjs';
const pace={air:30,truck:14.6,atv:12.65,ski:19};
const state=(ski,mode)=>({phase:'sea',v:Math.abs(ski.signed),...(mode==='practice'?{practice:'physical-ski',practiceSki:ski}:{formalRapierSki:true,physicalSki:ski})});
function signal(ski,mode,input,enabled=true,extra={}){
 return scenarioDriveSignal({...state(ski,mode),...extra},input,pace,enabled);
}
test('Actual Tide Port rigid ski reverse bucket and opposed-motion braking route existing engine state in practice and formal mode',()=>{
 for(const mode of ['practice','formal']){
  // Measured solver states from the original normal practice and legal
  // formal launch; the full actual-input sequences are separately replayed.
  const forward={signed:7.765120983123779,thrust:11.274579670809187};
  const back={signed:-2.549934148788452,thrust:-2.063695660401473};
  const glide={signed:-2.2272696495056152,thrust:0};
  const rest={signed:5.78e-9,thrust:0};
  A.deepEqual(signal(forward,mode,{gas:true}),{type:'ski',speed:Math.abs(forward.signed)/19,throttle:1,reverse:false});
  A.deepEqual(signal(back,mode,{brake:true}),{type:'ski',speed:Math.abs(back.signed)/19,throttle:1,reverse:true});
  A.deepEqual(signal(glide,mode,{}),{type:'ski',speed:Math.abs(glide.signed)/19,throttle:0,reverse:true});
  A.deepEqual(signal(glide,mode,{gas:true}),{type:'ski',speed:Math.abs(glide.signed)/19,throttle:0,reverse:true});
  A.equal(signal(rest,mode,{brake:true}).throttle,0);
  A.equal(signal(rest,mode,{gas:true}).throttle,0);
  // Release and pedal overlap cannot manufacture a newly loaded voice
  // between two solver samples, even if the earlier sample had thrust.
  A.equal(signal(back,mode,{}).throttle,0);
  A.equal(signal(back,mode,{brake:true,gas:true}).throttle,0);
  A.equal(signal(forward,mode,{brake:true,gas:true}).throttle,0);
  A.deepEqual(signal(back,mode,{brake:true},false),{type:null,speed:0,throttle:0,reverse:false});
  A.deepEqual(signal(back,mode,{brake:true},true,{physicalRecovery:{contact:{}}}),
   {type:'ski',speed:Math.abs(back.signed)/19,throttle:0,reverse:false});
 }
});
test('Default ski and legacy land drive signals remain unchanged; nonfinite data never fabricates physical reverse',()=>{
 const ordinary={phase:'sea',v:8};
 A.deepEqual(scenarioDriveSignal(ordinary,{gas:true},pace,true),{type:'ski',speed:8/19,throttle:1,reverse:false});
 A.deepEqual(scenarioDriveSignal(ordinary,{brake:true},pace,true),{type:'ski',speed:8/19,throttle:0,reverse:false});
 A.deepEqual(scenarioDriveSignal({phase:'land',landVehicle:'trail_atv',v:-2},{brake:true},pace,true),
  {type:'atv',speed:2/pace.atv,throttle:1,reverse:true});
 A.deepEqual(scenarioDriveSignal({phase:'sea',v:8,formalRapierSki:true,physicalSki:{signed:-2,thrust:NaN}},{gas:true},pace,true),
  {type:'ski',speed:8/19,throttle:1,reverse:false});
});
