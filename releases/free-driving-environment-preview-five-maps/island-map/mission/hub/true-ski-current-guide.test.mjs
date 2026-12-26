import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handlingGuide,trueTidalSkiControls} from './handling-guide.mjs';
const label=(key,scope)=>scope==='boat'?({gas:'N',brake:'I',left:'J',right:'L'}[key]??key):key;
const actual=(x={})=>handlingGuide('tidal-port',label,x);
test('Tide Port real ski guide teaches actual independently rebound stop, fresh reverse and release, not the contact-only rules',()=>{
 const real=actual({formalRapierSki:true,physicalFinish:true}),legacy=actual(),contact=actual({physicalFinish:true});
 for(const mode of [legacy,contact]){A.match(mode.sea,/艇不倒车/);A(mode.keys.some(([,s])=>s.includes('不能倒车')));}
 A.match(real.sea,/I 刹停；停稳后先完全松开，再长按 I 倒艇，松开取消反向推力/);
 A(!real.sea.includes('艇不倒车'));A(!real.keys.some(([,s])=>s.includes('不能倒车')));
 A.match(real.sea,/65 秒/);A.match(real.sea,/42 秒/);A.match(real.sea,/实碰回收/);
 A.equal(real.air,contact.air);A.equal(real.land,contact.land);
});
test('Both real ski practice guides describe only the active unscored mounted vehicle and their actual separate objectives',()=>{
 for(const lesson of [false,true]){
  const q=actual({physicalSkiPractice:true,skiControlLesson:lesson});
  A.deepEqual(q.headings,['练习内容：','真实艇操控：','练习目标：']);
  A.match(q.air,/没有飞行、陆车或换乘/);A.match(q.land,/长按 I 倒艇/);
  A.match(q.sea,lesson?/五步/:/自由驶行/);A.match(q.sea,/不计正式成绩、不入藏、不发奖励/);
  A(!JSON.stringify(q).includes('65 秒')&&!JSON.stringify(q).includes('70 秒')&&!JSON.stringify(q).includes('回收'));
  A(q.keys.every(([,s])=>!s.includes('不能倒车')));
 }
});
test('Actual other map traditional and contact guide behavior remains unchanged when a stale Tide Port-only flag is present',()=>{
 for(const id of ['islands','ridge-reservoir','white-reef-lagoon','polar-lantern-bay']){
  A.equal(trueTidalSkiControls(id,{formalRapierSki:true,physicalSkiPractice:true}),false);
  A.deepEqual(handlingGuide(id,label,{physicalFinish:true,formalRapierSki:true,physicalSkiPractice:true}),handlingGuide(id,label,{physicalFinish:true}));
 }
 A.equal(trueTidalSkiControls('tidal-port',{physicalFinish:true}),false);
});
test('Actual host forwards real propulsion from the selected option and from the current run or practice, never contact-only',()=>{
 const main=readFileSync(new URL('../main.js',import.meta.url),'utf8'),lobby=readFileSync(new URL('./lobby.js',import.meta.url),'utf8'),assist=readFileSync(new URL('./assist.js',import.meta.url),'utf8');
 A(lobby.includes('selectedRapierSki()?{formalRapierSki:true}:{}')&&lobby.includes('rapierSkiTrial.select(on);render();onRulesChange?.()'));
 A(main.includes('onRulesChange:()=>assist?.sync()'));
 A(main.includes('formalRapierSki:run.formalRapierSki')&&main.includes("liveMap?.definition.practiceMode==='physical-ski'?{physicalSkiPractice:true,skiControlLesson:liveMap.definition.skiControlLesson===true}"));
 A(assist.includes('trueTidalSkiControls(map?.(),rules?.())')&&assist.includes("else if(mode==='settings')updateButtons()"));
});
