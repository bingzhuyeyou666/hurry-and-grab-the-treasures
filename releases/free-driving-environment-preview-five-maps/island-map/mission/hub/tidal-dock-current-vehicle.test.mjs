import test from 'node:test';
import assert from 'node:assert/strict';
import {ATV_DOCK,PICKUP_DOCK_MAX,atvDockAdvice,atvDockWindow} from '../tidal/atv-dock-feedback.mjs';
const make=(opts={})=>({s:237.95,x:.08,heading:.05,v:2.8,edge:false,hit:null,...opts});
const read=(opts={})=>atvDockAdvice(make(opts));
test('same physical 10-display pose tells the pickup to slow but allows the original ATV',()=>{
 assert.equal(PICKUP_DOCK_MAX,2.58);assert.equal(ATV_DOCK.max,3);
 assert.equal(Math.round(make().v*3.6),10);
 assert.equal(read().phase,'enter');assert.equal(read().safeKmh,10);
 assert.equal(read({pickup:true}).phase,'brake');assert.equal(read({pickup:true}).safeKmh,8);
 assert.equal(read({pickup:true,v:2.58}).phase,'enter');
 assert.equal(read({pickup:true,v:2.580001}).phase,'brake');
 assert.ok((read({pickup:true}).safeKmh+.5)/3.6<PICKUP_DOCK_MAX);
 assert.ok((read().safeKmh+.5)/3.6<ATV_DOCK.max);
});
test('outside the back edge shows a missed frame; the original window never accepts actual reverse',()=>{
 assert.equal(read({s:ATV_DOCK.last,v:2.3,pickup:true}).phase,'enter');
 assert.equal(read({s:ATV_DOCK.last+.0001,v:0,pickup:true}).phase,'passed');
 assert.equal(read({s:ATV_DOCK.last+1,v:2.8}).phase,'passed');
 assert.equal(read({s:ATV_DOCK.last+1,edge:true}),null);
 assert.equal(read({v:-.03,pickup:true}).phase,'approach');
 assert.equal(atvDockWindow(ATV_DOCK.first,0,0,0,0,-.026),false);
 assert.equal(atvDockWindow(ATV_DOCK.first-.001,0,0,0,0,0),false);
 assert.equal(atvDockWindow(ATV_DOCK.last+.001,0,0,0,0,0),false);
});
