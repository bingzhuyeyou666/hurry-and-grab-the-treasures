import {test} from 'node:test'
import A from 'node:assert/strict'
import {hairpins,brakePreview} from './ridge/brake-preview.mjs'
import {advisory,point,hardStops} from './ridge/routes.mjs'
test('cloud ridge preview uses only the three existing sweep bends and actual signed direction',()=>{
 A.deepEqual(hairpins.map(x=>x.apex),hardStops)
 A.deepEqual(hairpins.map(x=>x.turn),['右','左','右'])
 for(const x of hairpins){
  const rotated=point('switchback',x.apex+7).yaw-point('switchback',x.apex-7).yaw
  A.equal(x.turn,Math.sin(rotated)<0?'右':'左')
  A.ok(x.start<x.apex&&x.end>x.apex);
  for(let d=x.start;d<=x.end;d+=.032)A.ok(x.kph<=advisory('switchback',d)*3.6+.15)
 }
});
test('one stable value per bend, quiet for slow drivers until entry, closes outside its zone',()=>{
 for(const b of hairpins){
  const near=b.start-12;
  A.equal(brakePreview(near,17).kph,b.kph)
  A.equal(brakePreview(near,17).index,b.index)
  A.equal(brakePreview(near,b.kph/3.6),null)
  A.equal(brakePreview(b.start+1,b.kph/3.6).over,false)
  A.equal(brakePreview(b.apex,17).kph,b.kph)
  A.equal(brakePreview(b.end+1,0),null)
 }
 A.equal(brakePreview(222,17),null);A.equal(brakePreview(23,17),null)
 A.equal(brakePreview(60,NaN),null);A.equal(brakePreview(60,-1),null)
});
