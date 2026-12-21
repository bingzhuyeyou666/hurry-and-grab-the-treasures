import {checkRecoveryInput} from './maps/pursuit-test-pedal.mjs'
import test from 'node:test';
import assert from 'node:assert/strict';
import {unconfirmedSeaCue,rapidSecondClear} from './polar/sea-cues.mjs';
import {solids,target} from './polar/routes.mjs';
import {Race,initPhysics} from './polar/sim.mjs';
import {pilot} from './polar/pilot.mjs';
const key=k=>({left:'U',brake:'B',gas:'J'})[k];
const before={sea:'rapid',s:344,side:.73,v:17.3,objective:56,decodeProgress:0,confirmed:false};
const s=(data={})=>unconfirmedSeaCue({...before,...data},key);
test('the exact existing second float and ski hull bound keep steering first until the craft is clear',()=>{
 const f=solids.find(o=>o.id==='float-rapid6');
 assert.ok(rapidSecondClear>353&&rapidSecondClear<355&&rapidSecondClear>-f.center.z+f.half.z);
 assert.equal(s().kind,'float');assert.match(s().text,/U 先向左绕浮台.*B 减速/);
 assert.doesNotMatch(s().text,/补扫|0%|真船/);
 assert.equal(s({s:rapidSecondClear,side:-2.85}).kind,'float');
 assert.match(s({s:rapidSecondClear,side:-2.85}).text,/保持左线/);
 assert.equal(s({s:rapidSecondClear+.001}).kind,'scan');
});
test('the quiet route is not sent around the rapid float; prepare is distinct from active scan',()=>{
 assert.equal(s({sea:'quiet',s:352.99}).kind,'prepare');
 assert.doesNotMatch(s({sea:'quiet',s:352.99}).text,/%|左绕/);
 assert.equal(s({sea:'quiet',s:353,v:8}).kind,'scan');
 assert.match(s({sea:'quiet',s:353,decodeProgress:16,v:8}).text,/40%.*保持速度/);
 assert.match(s({s:357,v:0}).text,/轻按 J/);
});
test('after passing the real scan window text never says 0%, and unconfirmed hints never reveal a boat code',()=>{
 assert.equal(s({s:392,objective:-3}).kind,'passed');
 assert.doesNotMatch(s({s:392,objective:-3}).text,/补扫 \d%/);
 assert.equal(s({s:377,confirmed:true}),null);
 assert.equal(s({s:343}),null);
 assert.equal(s({sea:null}),null);
 for(const n of [345,351,354,358,379,416])assert.doesNotMatch(s({s:n}).text,/真目标|双短条|单长条|○|△/);
});
await initPhysics();
test('real scan still requires 40 fixed steps and rejects overspeed; it does not start on the old premature cue',()=>{
 const r=new Race();
 try{
  r.preferSea='rapid';r.enter('sea');r.sea='rapid';
  // Use real simulation and real deploy; the authored boat is checked in
  // the browser test on a continuous course, not by the fixture below.
  let count=0;
  for(let i=0;i<10_500&&!r.done;i++){
   let gas=true,brake=false;
   let desired=r.s<245?0:r.s<307?3.32:r.s<367?-2.95:0;
   if(r.s>349&&!r.confirmed){brake=r.v>6.9;gas=!brake}
   if(r.confirmed)break;
   const prev=r.s,passed=r.decodeProgress;
   const e=desired-r.offset-r.steer*.086;
   r.step({gas,brake,left:e<-.15,right:e>.15});
   if(r.s<353){assert.equal(r.decodeProgress,0);if(r.s>343)count++}
   if(r.v>8.1&&!r.confirmed)assert.equal(r.decodeProgress,0);
   if(r.confirmed){assert.equal(passed,39);assert.equal(r.decodeProgress,40);assert.ok(r.s>=353&&prev>=352)}
  }
  assert.ok(count>6&&r.confirmed);
 }finally{r.free()}
});
function reassess(r,o){
 r.reset();r.tokenSeed=o.token;r.choose(o.land||1);
 for(let i=0;i<11400&&!r.done;i++){
  if(r.stage==='dock')r.choose(o.sea||1);
  r.step(checkRecoveryInput(r,pilot(r,o),'item',{wrong:o.falseBoat}));
 }
 return r.snapshot()
}
test('moving fake still fails both signal variants, and a real supplemental read can win without changing the limit',()=>{
 const r=new Race();
 try{
  for(const token of [0,1]){
   const miss=reassess(r,{token,marks:true,falseBoat:true});
   assert.equal(miss.reason,'decoy');
   assert.equal(miss.tagged,false);
   const won=reassess(r,{token,falseAll:true,secondary:true,land:2,sea:2});
   assert.equal(won.stage,'won');assert.ok(won.confirmed&&won.t<80&&won.bonus===0);
   assert.ok(won.events.some(e=>e.id==='secondary-scan'&&e.sign===target(won.t,token).mark));
  }
 }finally{r.free()}
});
