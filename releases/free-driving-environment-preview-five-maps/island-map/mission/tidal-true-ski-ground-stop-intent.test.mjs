import {test} from 'node:test';
import A from 'node:assert/strict';
import * as api from './maps/free-pickup-brake-intent.mjs';
import {TRUE_SKI_REVERSE_REST,trueSkiReverseDwell,trueSkiReversePressAllowed} from './tidal/physical-ski-body.mjs';
const dt=1/120;
function driver(){
 const state=api.createBrakeIntent();let hold=0,reverse=false;
 return {state,step(brake,gas,signed,planar){
  const allowed=trueSkiReversePressAllowed(api,state,brake,gas,signed,planar);
  hold=trueSkiReverseDwell(allowed,reverse,signed,planar,hold,dt);
  reverse=allowed&&hold>=.33;
  return {allowed,hold,reverse};
 }};
}
test('Actual recorded breakwater sideways speed and low signed motion start only a service brake; holding through real stop cannot auto-arm reverse',()=>{
 const d=driver(),first=d.step(true,false,-.034494137487106426,.20419540262442423);
 A(!first.allowed&&d.state.stopOnly);
 for(let i=0;i<180;i++)A(!d.step(true,false,0,0).reverse);
 A(!d.step(false,false,0,0).allowed);A(!d.state.stopOnly);
 for(let i=0;i<39;i++)A(!d.step(true,false,0,0).reverse);
 A(d.step(true,false,0,0).reverse);
});
test('Forward braking and astern coasting are both actual moving stops; opposite signed values alone never admit a new reverse press',()=>{
 for(const [signed,planar]of [[4,4.5],[-2.4,2.5],[0,.087],[-.085,.09]]){
  const d=driver();A(!d.step(true,false,signed,planar).allowed);
  for(let i=0;i<60;i++)A(!d.step(true,false,0,0).reverse);
 }
});
test('Only the existing real ground stop tolerance accumulates initial dwell; genuine active reverse retains original signed continuation and release',()=>{
 const d=driver();A.equal(TRUE_SKI_REVERSE_REST,.086);
 for(let i=0;i<39;i++)A(!d.step(true,false,.01,.086).reverse);
 A(d.step(true,false,.01,.086).reverse);for(let i=0;i<120;i++)A(d.step(true,false,-1,1.1).reverse);
 A(!d.step(false,false,-1,1.1).reverse);A(!d.step(true,false,-1,1.1).allowed);
});
test('Dual pedals are stop-only for the whole current brake press, including releasing gas while still holding brake; a fresh legal press remains possible',()=>{
 const d=driver();A(!d.step(true,true,0,0).allowed);for(let i=0;i<120;i++)A(!d.step(true,false,0,0).reverse);
 d.step(false,false,0,0);for(let i=0;i<40;i++)d.step(true,false,0,0);
 A(d.step(true,false,-.3,.3).reverse);A(!d.step(true,true,-.3,.3).reverse);
 for(let i=0;i<120;i++)A(!d.step(true,false,0,0).reverse);
});
