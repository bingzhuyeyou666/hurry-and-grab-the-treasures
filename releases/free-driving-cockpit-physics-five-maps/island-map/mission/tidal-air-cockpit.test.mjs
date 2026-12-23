import {test} from 'node:test';
import A from 'node:assert/strict';
import {flightDisplay,flightPose} from './hub/air-instruments.mjs';
import {Race,initPhysics} from './tidal/sim.mjs';
import {flightAdvice} from './tidal/flight-world.mjs';
test('Tide Port cockpit receives exactly the stock movable game aircraft telemetry',async()=>{
 await initPhysics();
 const r=new Race({atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true});
 try{
  for(let j=0;j<64;j++)r.step({gas:true});
  const f=flightAdvice(r.fly),p=flightPose(r.fly);
  A.equal(p,'机头平 · 无侧倾');
  A.equal(flightDisplay({height:f.height,speedKmH:f.speed*3.6,heading:Number(f.degree)}).speed,'84');
  for(let j=0;j<49;j++)r.step({gas:true,climb:true,right:true});
  const n=flightAdvice(r.fly),np=flightPose(r.fly);
  A.ok(n.speed>f.speed&&n.height>f.height);
  A.equal(np,'机头仰 9° · 右倾 14°');
  A.equal(flightDisplay({height:n.height,speedKmH:n.speed*3.6,heading:Number(n.degree)}).direction,'北 007°');
  A.equal(flightPose({pitch:-.1,bank:.2}),'机头俯 6° · 左倾 11°');
  A.equal(flightPose({pitch:NaN,bank:0}),'');
  A.equal(flightPose({}),''); // Original islands continues to use its existing 2-strip display.
 }finally{r.free();}
});
