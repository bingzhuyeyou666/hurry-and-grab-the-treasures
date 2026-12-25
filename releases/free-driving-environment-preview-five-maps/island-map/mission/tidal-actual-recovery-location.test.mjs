import test from 'node:test';
import assert from 'node:assert/strict';
import {observeWaterway,recoveredTidalLocation} from './tidal/tidal-water-collision.mjs';

const state=(sea,open=true)=>({sea,open,shape:{halfExtents:{x:.46,y:.49,z:1.13}},activeWaterway:null,waterwayProof:{side:null,ticks:0},hit:null});
const position=(x,s)=>({x,y:.036,z:-s});
const observe=(r,x,s,n)=>{for(let i=0;i<n;i++)observeWaterway(r,position(x,s),0)};
test('Tidal archive records the actually confirmed channel, not the first fork heading',()=>{
 const r=state('ocean');
 assert.equal(recoveredTidalLocation(r),'sea:tidal-outer');
 observe(r,-10,350,19);
 assert.equal(r.activeWaterway,null);
 observe(r,-10,350,1);
 assert.equal(r.activeWaterway,'lock');
 assert.equal(recoveredTidalLocation(r),'sea:tidal-inner');
 observe(r,4,460,90); // merge must retain actual channel
 assert.equal(recoveredTidalLocation(r),'sea:tidal-inner');
 assert.equal(r.sea,'ocean'); // historical route is deliberately not rewritten
 const other=state('lock');
 observe(other,45,350,20);
 assert.equal(recoveredTidalLocation(other),'sea:tidal-outer');
 assert.equal(other.sea,'lock');
});
test('Tidal archive never claims an unconfirmed or closed inlet; old route fallback is retained',()=>{
 const closed=state('ocean',false);
 observe(closed,-10,350,50);
 assert.equal(closed.activeWaterway,null);
 assert.equal(recoveredTidalLocation(closed),'sea:tidal-outer');
 const edge=state('ocean');
 observe(edge,2.8,345,60); // partly inside visible breakwater
 assert.equal(edge.activeWaterway,null);
 assert.equal(recoveredTidalLocation(edge),'sea:tidal-outer');
 const legacy=state('lock');
 assert.equal(recoveredTidalLocation(legacy),'sea:tidal-inner');
});
