import {test} from 'node:test';
import A from 'node:assert/strict';
import {parkedFlightHandoffCue} from './game-flight-pointer.mjs';
import {readFileSync} from 'node:fs';
const key=(confirm='Z',gas='滚轮向上')=>k=>({gas,interact:confirm})[k];
test('Parked mouse aircraft HUD follows the actual three persistent speed requests, never a release of a wheel notch',()=>{
 A.equal(parkedFlightHandoffCue(key(),{mouse:true,speedLevel:1}),'青框就位 · 滚轮向下切至巡航/减速档，再按 Z 离机换乘');
 A.equal(parkedFlightHandoffCue(key(),{mouse:true,speedLevel:0}),'青框就位 · 巡航档 · 按 Z 离机换乘');
 A.equal(parkedFlightHandoffCue(key(),{mouse:true,speedLevel:-1}),'青框就位 · 减速档 · 按 Z 离机换乘');
 A.equal(parkedFlightHandoffCue(key('U'),{mouse:true,speedLevel:1}),'青框就位 · 滚轮向下切至巡航/减速档，再按 U 离机换乘');
});
test('Keyboard/legacy retain the real bound pedal and confirm labels; a missing wheel request remains an honest neutral instruction',()=>{
 A.equal(parkedFlightHandoffCue(key('U','I'),{mouse:false}),'青框就位 · 松开 I，按 U 离机换乘');
 A.equal(parkedFlightHandoffCue(key('E','W')),'青框就位 · 松开 W，按 E 离机换乘');
 A.equal(parkedFlightHandoffCue(key(),{mouse:true}),'青框就位 · 滚轮置于巡航/减速档，再按 Z 离机换乘');
});
test('The production HUD receives the same effective captured player wheel request as the unchanged host controls, only for its aircraft seat',()=>{
 const s=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 A.match(s,/const level=primary&&flightPointer\?\.held\(\)\?flightPointer\.speedLevel\(\):0;/);
 A.match(s,/const mousePark=a\.phase==='air'&&mouseAir\('flight'\)&&pointerFlightSeat\(\);/);
 A.match(s,/speedLevel:flightPointer\?\.held\(\)\?flightPointer\.speedLevel\(\):0/);
 for(const m of ['reef','ridge','polar']){
  const map=readFileSync(new URL('./'+m+'/map.mjs',import.meta.url),'utf8');
  A.match(map,/f\.park[\s\S]{0,18}parkedFlightHandoffCue\(key,flightControl\)/);
 }
});
