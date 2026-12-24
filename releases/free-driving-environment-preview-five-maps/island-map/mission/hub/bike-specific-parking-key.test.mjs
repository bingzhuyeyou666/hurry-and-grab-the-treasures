import {test} from 'node:test';
import A from 'node:assert/strict';
import {createBindings,STORAGE_KEY}from './keybinds.mjs';
import {createVehicleBindings,VEHICLE_KEYS_STORAGE}from './vehicle-bindings.mjs';
import {handlingGuide}from './handling-guide.mjs';
const S=(seed={})=>{const data=new Map(Object.entries(seed)),writes=[];return {data,writes,getItem:k=>data.get(k)??null,setItem(k,v){writes.push(k);data.set(k,v)}}};
const disk=(profiles,version=1)=>JSON.stringify({kind:VEHICLE_KEYS_STORAGE,version,profiles});
const make=(s=S())=>{const common=createBindings({storage:s});return {common,v:createVehicleBindings(common,{storage:s}),s}};
test('old ordinary motorcycle profile inherits the saved common parking action without rewriting any records',()=>{
 const commonRaw=JSON.stringify({kind:STORAGE_KEY,version:0,bindings:{reverse:'KeyN'}}),vRaw=disk({bike:{brake:{code:'KeyY'}},pickup:{gas:{code:'KeyU'}}}),s=S({[STORAGE_KEY]:commonRaw,[VEHICLE_KEYS_STORAGE]:vRaw,'archipelago.progress':'kept'}),{v}=make(s);
 A.equal(v.code('bike','reverse'),'KeyN');A.equal(v.code('bike','brake'),'KeyY');A.equal(v.code('pickup','gas'),'KeyU');A.equal(v.code('boat','reverse'),'KeyN');A.deepEqual(s.writes,[]);A.equal(s.getItem(VEHICLE_KEYS_STORAGE),vRaw);
});
test('only motorcycle parking override upgrades the profile schema and reset restores common action and preserves other vehicles',()=>{
 const s=S({[VEHICLE_KEYS_STORAGE]:disk({bike:{brake:{code:'KeyY'}},flight:{gas:{code:'KeyI'}}}),'archipelago.progress':'kept'}),{common,v}=make(s);
 A(v.bind('pickup','gas',{code:'KeyU'}).ok);A.equal(JSON.parse(s.getItem(VEHICLE_KEYS_STORAGE)).version,1);
 A(v.bind('bike','reverse',{code:'KeyL'}).ok);A.equal(JSON.parse(s.getItem(VEHICLE_KEYS_STORAGE)).version,2);
 const r=createVehicleBindings(common,{storage:s});A.equal(r.code('bike','reverse'),'KeyL');A.equal(r.actionFor('bike','KeyX'),null);A.equal(r.actionFor('bike','KeyL'),'reverse');A.equal(r.code('bike','brake'),'KeyY');
 for(const id of ['pickup','boat','atv','flight']){A.equal(r.actionFor(id,'KeyL'),null);A.equal(r.actionFor(id,'KeyX'),'reverse');A.equal(r.bind(id,'reverse',{code:'KeyL'}).code,'unknown-action');}
 A(r.reset('bike').ok);A.equal(JSON.parse(s.getItem(VEHICLE_KEYS_STORAGE)).version,1);A.equal(r.code('bike','reverse'),'KeyX');A.equal(r.code('flight','gas'),'KeyI');A.equal(r.code('pickup','gas'),'KeyU');A.equal(s.getItem('archipelago.progress'),'kept');A(s.writes.every(k=>k===VEHICLE_KEYS_STORAGE));
});
test('motorcycle parking binding rejects all shared/reserved/camera/repeated conflicts and does not invalidate old or future records',()=>{
 const {v,common,s}=make();A.equal(v.bind('bike','reverse',{code:'KeyS'}).code,'conflict');A.equal(v.bind('bike','reverse',{code:'KeyJ'}).code,'conflict');A.equal(v.bind('bike','reverse',{code:'KeyV'}).code,'camera-key');A.equal(v.bind('bike','reverse',{code:'Space'}).code,'reserved');A.equal(v.bind('bike','reverse',{code:'KeyL',repeat:true}).code,'repeated');A.deepEqual(s.writes,[]);
 A(v.bind('bike','reverse',{code:'KeyL'}).ok);const before=s.getItem(VEHICLE_KEYS_STORAGE);A.equal(common.bind('jam',{code:'KeyL'},v.commonConflicts).code,'vehicle-conflict');A.equal(s.getItem(VEHICLE_KEYS_STORAGE),before);
 const future=disk({},3),futureDisk=S({[VEHICLE_KEYS_STORAGE]:future}),f=make(futureDisk).v;A.equal(f.info('bike').disk,'future');A.equal(f.bind('bike','reverse',{code:'KeyL'}).persistent,false);A.equal(futureDisk.getItem(VEHICLE_KEYS_STORAGE),future);
 const impossible=disk({bike:{reverse:{code:'KeyL'}}},1),bad=S({[VEHICLE_KEYS_STORAGE]:impossible}),ib=make(bad).v;A.equal(ib.info('bike').disk,'invalid');A.equal(ib.code('bike','reverse'),'KeyX');A.equal(bad.getItem(VEHICLE_KEYS_STORAGE),impossible);
});
test('bike-only parking key is cleared at seat boundaries while identical movement/pass-through gas is retained',()=>{
 const {v}=make();A(v.bind('bike','reverse',{code:'KeyL'}).ok);
 let held=new Set(['KeyW','KeyS','KeyL','KeyX','KeyE']);A.equal(v.sameMotion('bike','boat'),true);A.equal(v.discardSwitch(held,'bike','boat'),false);A.deepEqual([...held],['KeyW','KeyS','KeyE']);
 held=new Set(['KeyW','KeyL','KeyX','KeyE']);A.equal(v.discardSwitch(held,'flight','bike'),false);A.deepEqual([...held],['KeyW','KeyE']);
 A(v.bind('boat','gas',{code:'KeyL'}).ok);held=new Set(['KeyW','KeyL','KeyX','KeyE']);A.equal(v.discardSwitch(held,'bike','boat'),true);A.deepEqual([...held],['KeyE']);
 held=new Set(['KeyX','KeyE']);A.equal(v.discardSwitch(held,'flight','pickup'),false);A.deepEqual([...held],['KeyX','KeyE']);
});
test('ordinary original map refers to the actual bike parking chord, other maps retain their control descriptions',()=>{
 const {v}=make();const kb=(a,id)=>v.label(id,a),old=handlingGuide('tidal-port',kb);A(v.bind('bike','brake',{code:'KeyY'}).ok);A(v.bind('bike','reverse',{code:'KeyL'}).ok);
 const now=handlingGuide('islands',kb);A.match(now.land,/同时按住 L \/ Y/);A.ok(now.keys.some(([,txt])=>txt.includes('同时按住 L / Y')));A.deepEqual(handlingGuide('tidal-port',kb),old);
});
