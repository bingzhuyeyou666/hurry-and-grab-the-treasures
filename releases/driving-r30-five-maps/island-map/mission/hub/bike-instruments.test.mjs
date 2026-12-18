import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bikeDisplay,createBikeInstruments} from './bike-instruments.mjs';
test('motorcycle receives immutable speed, durability, real actions and only declared forks',()=>{
 const source=Object.freeze({speedKmH:207,hp:69,bearing:.9,nextRoad:'白塔岛',reversing:false,braking:true});
 const d=bikeDisplay(source);
 assert.deepEqual(d,{speed:'207',health:69,motionName:'减速',motion:'brake',direction:{id:'right',text:'右前',degrees:45},fork:'白塔岛'});
 assert.equal(bikeDisplay({speedKmH:0,hp:20,braking:true}).motionName,'');
 assert.equal(bikeDisplay({speedKmH:8,braking:true,reversing:true}).motionName,'倒车');
 assert.equal(bikeDisplay({speedKmH:0,reversing:true,stalled:true}).motionName,'熄火');
 const unknown=bikeDisplay({speedKmH:-2,hp:NaN,nextRoad:'  '});
 assert.equal(unknown.speed,'—');assert.equal(unknown.health,null);assert.equal(unknown.fork,'');
 assert.equal(unknown.direction.id,'unknown');assert(!('gear' in d||'rpm' in d||'fuel' in d));
});
test('button is shared only within bike modes and unchanged chase starts/stops cleanly',()=>{
 const elements=new Map(),classes=new Set(),clicks=new Map();
 const doc={body:{classList:{toggle(key,value){if(value)classes.add(key);else classes.delete(key)}}},getElementById(id){
  if(!elements.has(id)){
   const attributes=new Map(),styles=new Map();
   elements.set(id,{hidden:id==='bike-instruments',dataset:{},style:{getPropertyValue:k=>styles.get(k),setProperty:(k,v)=>styles.set(k,v)},
    addEventListener:(k,fn)=>clicks.set(id+'|'+k,fn),getAttribute:k=>attributes.get(k),setAttribute:(k,v)=>attributes.set(k,v),hasAttribute:k=>attributes.has(k),removeAttribute:k=>attributes.delete(k)});
  }
  return elements.get(id);
 }};
 let n=0;
 const ui=createBikeInstruments(doc,()=>n++);
 const click=()=>clicks.get('bike-view-control|click')();
 click();assert.equal(n,0);
 ui.paint({possible:true,view:'chase',key:'C'});
 assert.equal(elements.get('bike-bearing-row').hidden,true);click();assert.equal(n,1);
 ui.paint({possible:true,view:'rider',key:'C',stalled:true,hp:17,bearing:-2,nextRoad:'白塔岛'});
 assert(classes.has('bike-rider'));
 assert.equal(elements.get('bike-bearing-row').hidden,false);
 assert.equal(elements.get('bike-view-control').getAttribute('aria-label'),'返回第三人称跟随（C）');
 assert.equal(elements.get('bike-fork').textContent,'岔路 白塔岛');
 assert.equal(elements.get('bike-motion').textContent,'熄火');
 assert.equal(elements.get('bike-speed-panel').dataset.low,'true');
 ui.paint({possible:false});
 assert(!classes.has('bike-rider'));assert.equal(elements.get('bike-bearing-row').hidden,true);
 click();assert.equal(n,1);
});
