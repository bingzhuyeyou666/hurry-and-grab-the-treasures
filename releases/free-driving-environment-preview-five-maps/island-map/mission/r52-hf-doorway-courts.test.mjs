import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {layoutDoorwayCourts52,COURTS52} from './urban/hf-doorway-courts-r52.mjs';

function route(A,B){
 const curve=new T.CatmullRomCurve3([new T.Vector3(...A),new T.Vector3(...B)]),len=curve.getLength(),points=curve.getSpacedPoints(Math.ceil(len/.75));
 return {curve,len,points};
}
const p=(x,z)=>[x,3,z];
const geo={HF:route(p(495,350),p(575,350)),HT:route(p(526,347),p(526,355))};
const ht=()=>1.14, ground=(x,z)=>2.55+.003*(x-495)+.006*(z-350);
const plots=[{x:509,z:354.2,d:1.7,w:2.65,type:'warehouse'},{x:543,z:345.6,d:2.2,w:3.15,type:'workshop'}];
test('ground follows the old original slope, not a floating or vehicle-usable slab',()=>{
 const b=layoutDoorwayCourts52(geo,ht,ground,plots);
 assert.ok(b.stats.pavedTriangles>500 && b.stats.totalArea>90 && b.stats.courts===2);
 const nearColumn=b.foliageOnCourt(513,348.1,.06);
 assert.equal(nearColumn,true);
 assert.equal(b.foliageOnCourt(513,350,.1),false);
 assert.equal(b.foliageOnCourt(562,354,.35),false);
 for(const tri of b.triangles) for(const {v:[x,y,z],k} of tri){
  assert.ok(y-ground(x,z)>=.019&&y-ground(x,z)<=.124);
  assert.ok(b.trace(x,z).clear>=COURTS52.guard-1e-7);
  assert.ok(k===14.08||k===14.24);
 }
 assert.ok(b.stats.minimumRoadGap>=COURTS52.guard);
});
test('all existing left and right route boundaries remain excluded inside intersections',()=>{
 const fake={HF:geo.HF,HT:geo.HT,PD:route(p(534,345),p(534,356))};
 const b=layoutDoorwayCourts52(fake,ht,ground,plots);
 assert.ok(!b.foliageOnCourt(526,347.4)&&!b.foliageOnCourt(534,347.3));
 const A=b.triangles.filter(t=>t.some(q=>q.k===14.24)).length;assert.ok(A>0);
 for(const t of b.triangles){
  let x=0,z=0;
  for(const {v} of t){x+=v[0]/3;z+=v[2]/3;}
  assert.ok(b.trace(x,z).clear>=COURTS52.guard-1e-8);
 }
});
