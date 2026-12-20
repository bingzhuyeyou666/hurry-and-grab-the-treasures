import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAirInstruments,flightDisplay} from './air-instruments.mjs';
test('format only real simulation fields without fabricated instruments, altitude reference, or flight phases',()=>{
  const anchor=Object.freeze({speedKmH:921.6,height:58.46,heading:45.4,phase:'climb',braking:true});
  assert.deepEqual(flightDisplay(anchor),{speed:'922',height:'58',direction:'东北 045°',state:'抬升'});
  assert.equal(flightDisplay({heading:359.6}).direction,'北 000°');
  assert.equal(flightDisplay({heading:-45}).direction,'西北 315°');
  assert.equal(flightDisplay({heading:811}).direction,'东 091°');
  assert.equal(flightDisplay({phase:'descend'}).state,'下降');
  assert.equal(flightDisplay({phase:'not-telemetry',braking:true}).state,'减速');
  assert.equal(flightDisplay({phase:'land'}).state,'');
  assert.deepEqual(flightDisplay({speedKmH:-1,height:Infinity,heading:NaN}),{speed:'—',height:'—',direction:'',state:''});
  assert(!('sight' in flightDisplay(anchor)||'rpm' in flightDisplay(anchor)||'flapAngle' in flightDisplay(anchor)||'airspeedType' in flightDisplay(anchor)));
});
test('same focusable switch, automatic cleanup and no control subscriptions or stage mutations',()=>{
 const elements=new Map(),handlers=new Map(),classes=new Set();
 const doc={body:{classList:{toggle(k,active){if(active)classes.add(k);else classes.delete(k)}}},getElementById(id){
   if(!elements.has(id)){
    const a=new Map();
    elements.set(id,{hidden:id==='air-instruments',dataset:{},addEventListener:(k,fn)=>handlers.set(id+'|'+k,fn),
     getAttribute:k=>a.get(k),setAttribute:(k,v)=>a.set(k,v),hasAttribute:k=>a.has(k),removeAttribute:k=>a.delete(k)});
   }
   return elements.get(id);
 }};
 let count=0;
 const ui=createAirInstruments(doc,()=>count++);
 const click=()=>handlers.get('air-view-control|click')();
 click();assert.equal(count,0);
 ui.paint({possible:true,view:'chase',key:'C'});
 click();assert.equal(count,1);assert.equal(elements.get('air-speed-panel').hidden,true);
 ui.paint({possible:true,view:'cockpit',key:'C',speedKmH:903,height:76,phase:'descend',heading:0});
 assert.equal(elements.get('air-speed-value').textContent,'903');
 assert.equal(elements.get('air-height-value').textContent,'76');
 assert.equal(elements.get('air-heading').hidden,false);
 assert.equal(elements.get('air-motion').textContent,'下降');
 assert(classes.has('air-cockpit'));
 assert.equal(elements.get('air-view-control').getAttribute('aria-keyshortcuts'),'C');
 ui.paint({possible:true,view:'cockpit',height:40});
 assert.equal(elements.get('air-heading').hidden,true);
 assert.equal(elements.get('air-motion').hidden,true);
 assert.equal(elements.get('air-view-key').hidden,true);
 assert.equal(elements.get('air-view-control').getAttribute('aria-keyshortcuts'),undefined);
 ui.paint({possible:false});assert(!classes.has('air-cockpit'));
 click();assert.equal(count,1);
});
