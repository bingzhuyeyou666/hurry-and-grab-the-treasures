import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KEY,ATV,PICKUP,landOptions,landVehicleFor,createMapFleet} from './map-fleet.mjs';
import Progress from './progress.js';
const mem=()=>{const m=new Map;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('Tidal alone offers ATV; illegal vehicle or map does not change any dispatch',()=>{
 const a=createMapFleet({storage:null});assert.deepEqual(landOptions('tidal-port'),[PICKUP,ATV]);assert.equal(a.selected('tidal-port'),PICKUP);
 for(const map of ['islands','ridge-reservoir','white-reef-lagoon','polar-lantern-bay','__proto__','none']){
  assert.equal(a.selected(map),null);assert.equal(a.choose(map,ATV).ok,false)
 }
 assert.equal(a.choose('tidal-port',ATV).ok,true);assert.equal(a.selected('tidal-port'),ATV);
 assert.equal(landVehicleFor('tidal-port','invalid'),PICKUP)
});
test('Selecting vehicles does not change the reward ledger, old preference or backup; import replay cannot reward twice',()=>{
 const storage=mem(),p=Progress.createProgress({storage});
 const won={id:'old-r17',outcome:'won',reason:'land-recovery',timeMs:55000};
 assert.equal(p.settleRun(won).reward,100);p.setPreferredLand(1);
 const raw=storage.getItem('archipelago.progress'),backup=storage.getItem('archipelago.progress.backup');
 assert.equal(createMapFleet({storage}).choose('tidal-port',ATV).persistent,true);
 assert.equal(storage.getItem('archipelago.progress'),raw);assert.equal(storage.getItem('archipelago.progress.backup'),backup);
 assert.equal(createMapFleet({storage}).selected('tidal-port'),ATV);
 const q=Progress.createProgress({storage});q.importSave(raw);assert.equal(q.settleRun(won).reward,0);
 assert.equal(q.getState().balance,100);assert.equal(q.getState().preferredLand,1);assert.equal(createMapFleet({storage}).selected('tidal-port'),ATV)
});
test('Damaged/future preferences preserve original bytes, write failure still allows in-session use',()=>{
 for(const raw of ['broken','{"version":17,"maps":{}}']){
  const storage=mem();storage.setItem(KEY,raw);
  const a=createMapFleet({storage});assert.equal(a.choose('tidal-port',ATV).persistent,false);
  assert.equal(a.selected('tidal-port'),ATV);assert.equal(storage.getItem(KEY),raw)
 }
 const a=createMapFleet({storage:{getItem(){return null},setItem(){throw Error('denied')}}});
 assert.equal(a.choose('tidal-port',ATV).persistent,false);assert.equal(a.selected('tidal-port'),ATV)
});
