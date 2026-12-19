import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSkiInstruments,skiBearing,skiDisplay} from './ski-instruments.mjs';
test('a target direction wraps, has a shape and has non-color Chinese wording',()=>{
 for(const [deg,word,arrow] of [[0,'前方',0],[380,'前方',0],[45,'右前',45],[-45,'左前',-45],[-90,'左侧',-90],[90,'右侧',90],[145,'右后',135],[-145,'左后',-135],[180,'后方',180],[-180,'后方',180]]){
  const b=skiBearing(deg*Math.PI/180);
  assert.deepEqual([b.word,b.arrow],[word,arrow],deg+'°');
 }
 assert.deepEqual(skiBearing(NaN),{dir:'unknown',word:'方位不明',arrow:0});
});
test('native game telemetry only: speed, actual slowing, immobilized target, range and no made-up gear',()=>{
 const source=Object.freeze({speedKmH:248,hp:94,enemyHp:0,metres:7.87,bearing:-1,target:'雾港航标'});
 const s=skiDisplay(source);
 assert.deepEqual([s.speed,s.state,s.enemy,s.distance,s.target],['248','','失去动力','7.9 m','雾港航标']);
 assert.deepEqual([skiDisplay({speedKmH:0,braking:true}).state,skiDisplay({speedKmH:13,braking:true}).state,skiDisplay({speedKmH:-2,braking:true}).state], ['静止','减速中','']);
 const missing=skiDisplay();
 assert.deepEqual([missing.speed,missing.state,missing.enemy,missing.distance,missing.direction.word],['—','','','— m','方位不明']);
 assert(!('fuel' in s||'gear' in s||'rpm' in s||'health' in s||'stalled' in s));
});
test('the same button remains available; chase/restored HUD and original fuel DOM are independent',()=>{
 const table=new Map(),classes=new Set(),pressed = new Map();
 const doc={body:{classList:{toggle(key,on){if(on)classes.add(key);else classes.delete(key)}}},getElementById(id){
  if(!table.has(id)){
   const a=new Map(),s=new Map();
   table.set(id,{hidden:id==='ski-instruments',dataset:{},style:{getPropertyValue:k=>s.get(k),setProperty:(k,v)=>s.set(k,v)},
    addEventListener:(k,fn)=>pressed.set(id+'|'+k,fn),getAttribute:k=>a.get(k),setAttribute:(k,v)=>a.set(k,v),removeAttribute:k=>a.delete(k),hasAttribute:k=>a.has(k)});
  }
  return table.get(id);
 }};
 let n=0;
 const ui=createSkiInstruments(doc,()=>n++);
 const go=()=>pressed.get('ski-view-control|click')();
 go();assert.equal(n,0);
 ui.paint({view:'chase',possible:true,key:'C'});
 go();assert.equal(n,1);assert.equal(table.get('ski-telemetry').hidden,true);
 ui.paint({view:'bow',possible:true,key:'C',speedKmH:0,metres:834});
 assert(classes.has('ski-bow'));assert.equal(table.get('ski-status').hidden,false);
 assert.equal(table.get('ski-view-control').getAttribute('aria-label'),'返回第三人称跟随（C）');
 assert.equal(table.get('ski-view-control').getAttribute('aria-keyshortcuts'),'C');assert(!table.has('lap'));
 ui.paint({view:'chase',possible:false});
 go();assert.equal(n,1);assert(!classes.has('ski-bow'));
});
