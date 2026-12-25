import {readFileSync} from 'node:fs';
import test from 'node:test';import A from 'node:assert/strict';
const source=readFileSync(new URL('./main.js',import.meta.url),'utf8');
function block(){
 const f=source.indexOf('function refresh('),end=source.indexOf('function canLookIntoTravel(',f);
 A(f>=0&&end>f);const part=source.slice(f,end);
 const a=part.indexOf(' const velocity='),b=part.indexOf(' const freeFly='),last=part.indexOf(' // One map-north convention');
 A(a>=0&&b>=0&&last>Math.max(a,b));
 const start=Math.min(a,b),actual=part.slice(start,last);
 // Keep actual refresh's declaration/evaluation order. Supply only the
 // neighboring real HUD values and the actual DOM write target.
 return Function('mode','a','p','mechanicalBike','mission','readoutScale','writeText','$','hasWorldPickup','PARK_SPEED_SUFFIX','practice','NOMINAL','signal','document','st','vk','PICKUP_REST_EPS','kb',actual+'\nreturn {velocity,freeFly};');
}
function run(mode,actual,p,stageTick=0,mechanicalBike=null){
 const elems=new Map(),node=id=>{if(!elems.has(id))elems.set(id,{textContent:'',style:{},classList:{toggle(){}}});return elems.get(id)};
 const f=block(),result=f(mode,{freeAir:actual,enemy:{hp:100}},p,mechanicalBike,{stageTick,pickupControl:{}},()=>3.6,(n,v)=>{n.textContent=String(v)},node,()=>false,'',mechanicalBike?{bikePose:{groundSpeed:.5}}:null,[1,1],{speed:0},{body:node('body')},'run',()=>false,.02,()=>'?');
 return {result,velocity:node('velocity').textContent};
}
test('First production HUD after start: actual lexical scope is initialized and committed game flight speed renders without TDZ',()=>{
 let r=run('air',{pilot:{displayedNoseSpeed:18.25},gate:null},{speed:4});
 A.equal(r.result.velocity,66);A.equal(r.velocity,'66');A.equal(r.result.freeFly.pilot.displayedNoseSpeed,18.25);
 r=run('air',{pilot:{}},{speed:4});A.equal(r.velocity,'14');
});
test('First visible HUD uses original legacy/land/terminal/bike rules without undefined flight state',()=>{
 let r=run('land',null,{speed:6});A.equal(r.velocity,'22');A.equal(r.result.freeFly,null);
 r=run('landing',null,{speed:5},660);A.equal(r.velocity,'0');
 r=run('air',null,{speed:14});A.equal(r.velocity,'50');
 r=run('land',null,{speed:9},0,{speedKmH:23});A.equal(r.velocity,'23');
});
