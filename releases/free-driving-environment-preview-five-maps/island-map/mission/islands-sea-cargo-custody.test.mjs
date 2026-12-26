import {test} from 'node:test';
import A from 'node:assert/strict';
import {actualSeaCargoFrame,actualSeaCargoStage,actualSeaCargoCopy} from './islands-sea-cargo-custody.mjs';
import {supportedCargoRoute} from './cargo-rail.mjs';
const from=[1,.50,2],to=[4.6,.50,2.3];
test('No supported sea route retains the actual moving rival anchor across the whole result and cannot claim transport',()=>{
 const a={route:null};
 for(const t of [0,.1,1,4,100]){
  const original=[from[0]+.01*t,from[1],from[2]];
  for(const halt of [false,true]){
   const f=actualSeaCargoFrame(a,original,to,t,halt);
   A.deepEqual(f.point,original);A.equal(f.progress,0);A.equal(f.open,0);
   A.equal(actualSeaCargoStage(f),'sea-secured-on-rival');A.match(actualSeaCargoCopy(f),/尚未搬运/);
  }
 }
});
const f0=[0,.48,0],f1=[1.5,.5,.42],back=[-.33,.94],shape=[.245,.0865,.31];
const guards=Array.from({length:2},()=>({ux:1,uz:0,vx:0,vz:1,slabs:[[.2,2,13,14,15,16]]}));
const route=supportedCargoRoute(f0,f1,back,back,guards,shape);
test('Existing certified rail begins on the real rival holder, progresses continuously and only reports stowed at actual destination',()=>{
 A.ok(route);const a={from:f0,to:f1,route},first=actualSeaCargoFrame(a,f0,f1,0),end=actualSeaCargoFrame(a,f0,f1,1.48);
 A.deepEqual(first.point,f0);A.equal(actualSeaCargoStage(first),'sea-secured-on-rival');
 let p=first.point;
 for(let i=1;i<=88;i++){const x=actualSeaCargoFrame(a,f0,f1,i/60);A.ok(Math.hypot(...x.point.map((v,j)=>v-p[j]))<.08);p=x.point;if(x.progress>0&&x.progress<1)A.equal(actualSeaCargoStage(x),'sea-transfer-supported');}
 A.deepEqual(end.point,f1);A.equal(actualSeaCargoStage(end),'player-recovered');
});
test('Stopping motion before or during a real supported transfer never moves the cargo to the other boat nor retracts the supporting rail underneath',()=>{
 const a={route,from:f0,to:f1},firstStopped=actualSeaCargoFrame(a,f0,f1,2,true);
 A.deepEqual(firstStopped.point,f0);A.equal(firstStopped.open,0);
 const moving=actualSeaCargoFrame(a,f0,f1,.7);A.ok(moving.progress>0&&moving.progress<1);A.equal(moving.open,1);
 const frozen=actualSeaCargoFrame({...a,lastFrame:moving},f0,f1,3,true);
 A.deepEqual(frozen.point,moving.point);A.equal(frozen.open,1);A.equal(frozen.progress,moving.progress);
 A.match(actualSeaCargoCopy(frozen),/未完成搬运/);
 const after=actualSeaCargoFrame({...a,lastFrame:frozen,stopped:true},f0,f1,9,false);
 A.deepEqual(after,frozen);
});
