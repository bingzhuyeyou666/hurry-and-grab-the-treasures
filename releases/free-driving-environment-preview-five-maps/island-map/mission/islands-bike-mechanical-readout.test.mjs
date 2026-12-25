import test from 'node:test';
import assert from 'node:assert/strict';
import {mechanicalBikeReadout,bikeDisplay,createBikeInstruments} from './hub/bike-instruments.mjs';
import {WORLD_PICKUP_KMH} from './pickup-world-route.mjs';

test('mechanical training reads actual lateral ground travel and only measured loaded wheels',()=>{
 const q={steps:1324,speed:.005788311461446094,groundSpeed:.27938356664946346,tire:[{load:112},{load:55}]};
 assert.deepEqual(mechanicalBikeReadout(q,WORLD_PICKUP_KMH),{speedKmH:3,support:2,label:'2/2',fill:100});
 assert.deepEqual(mechanicalBikeReadout({...q,tire:[{load:89}]},WORLD_PICKUP_KMH),{speedKmH:3,support:1,label:'1/2',fill:50});
 assert.equal(mechanicalBikeReadout({...q,tire:[]},WORLD_PICKUP_KMH).label,'0/2');
 assert.equal(mechanicalBikeReadout({...q,steps:0,tire:[]},WORLD_PICKUP_KMH).label,'—');
 assert.equal(mechanicalBikeReadout(null,WORLD_PICKUP_KMH).speedKmH,null);
});
test('mechanical wheel support display is independent of fictional formal durability and restores original HP',()=>{
 const elements=new Map();
 const doc={body:{classList:{toggle(){}}},getElementById(id){
  if(!elements.has(id)){
   const attrs=new Map(),styles=new Map();elements.set(id,{hidden:false,dataset:{},style:{getPropertyValue:k=>styles.get(k),setProperty:(k,v)=>styles.set(k,v)},addEventListener(){},getAttribute:k=>attrs.get(k),hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)});
  }
  return elements.get(id);
 }};
 const ui=createBikeInstruments(doc,()=>{});
 const p={possible:true,view:'rider',key:'V',speedKmH:3,hp:100};
 const mechanical=mechanicalBikeReadout({steps:57,groundSpeed:.2794,tire:[{load:92}]},WORLD_PICKUP_KMH);
 ui.paint({...p,mechanical});
 assert.equal(elements.get('bike-condition-label').textContent,'接地轮数');
 assert.equal(elements.get('bike-integrity').textContent,'1/2');
 assert.equal(elements.get('bike-integrity-fill').style.width,'50%');
 assert.equal(elements.get('bike-speed-value').textContent,'3');
 ui.paint({...p,hp:62,mechanical:null});
 assert.equal(elements.get('bike-condition-label').textContent,'车况');
 assert.equal(elements.get('bike-integrity').textContent,'62%');
 assert.equal(bikeDisplay({...p,hp:62}).health,62);
});
