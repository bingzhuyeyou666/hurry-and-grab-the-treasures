import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const a=source.indexOf('function retryRidgeRunway(){'),b=source.indexOf('function checkpoint(){',a);
A(a>=0&&b>a);
const actual=source.slice(a,b);
function exercise({ready=true,lost=false,loading=false,paused=true,practice=false,terminal=false,runway=false,visible=true,panel=false,hidden=false,focused=true,button=false}={}){
 const calls=[],liveMap={practiceRetryReady:()=>terminal},run=practice?null:{id:'same-run'};
 const args=['inputReady','contextLost','mapLoading','liveMap','activeStage','run','assist','document','$','canRetryRidgeRunway','checkpoint','handleStage','calls'];
 const result=Function(...args,actual+'\nreturn {result:'+(button?'retryRidgeRunway':'retryPausedScenarioCommand')+'(),calls};')(
  ready,lost,loading,liveMap,()=>paused?'paused':'run',run,{open:()=>panel},{hidden,hasFocus:()=>focused},id=>{A.equal(id,'ridge-runway-retry');return {hidden:!visible}},()=>runway&&!practice&&paused,()=>calls.push('same-target'),()=>calls.push('existing-practice-retry'),calls);
 return result;
}
test('Ordinary scenario and lesson pauses do not give the retry key ownership of Continue or Restart',()=>{
 for(const opts of [{},{practice:true},{practice:true,terminal:false},{paused:false},{runway:true,visible:false}]){
  A.deepEqual(exercise(opts),{result:false,calls:[]});
 }
});
test('Only a real visible same-target runway retry or existing terminal unscored practice can consume the paused retry key',()=>{
 A.deepEqual(exercise({runway:true}),{result:true,calls:['same-target']});
 A.deepEqual(exercise({runway:true,button:true}),{result:true,calls:['same-target']});
 A.deepEqual(exercise({practice:true,terminal:true}),{result:true,calls:['existing-practice-retry']});
 A.deepEqual(exercise({terminal:true}),{result:false,calls:[]});
});
test('Hidden, unfocused, loading, invalid or panel-owned paused game never retries from the safety key',()=>{
 for(const invalid of [{hidden:true},{focused:false},{panel:true},{loading:true},{ready:false},{lost:true}]){
  A.deepEqual(exercise({runway:true,...invalid}),{result:false,calls:[]});
  A.deepEqual(exercise({practice:true,terminal:true,...invalid}),{result:false,calls:[]});
  A.deepEqual(exercise({runway:true,button:true,...invalid}),{result:false,calls:[]});
 }
});
test('Actual key dispatch keeps P, Escape and Enter Continue and ordinary failed-run retry distinct from trusted paused safety/retry ownership',()=>{
 const keydown=source.slice(source.indexOf("addEventListener('keydown',e=>{\n if(e.defaultPrevented"),source.indexOf("addEventListener('keyup',e=>{\n if(e.isTrusted){endScenarioRearHold"));
 A(keydown.includes("if(action==='pause'||e.code==='Escape'){pause();return}"));
 A(keydown.includes("if(action==='resetHold'&&st==='paused'){\n   if(e.isTrusted)retryPausedScenarioCommand();\n   return;\n  }"));
 A(keydown.includes("if((action==='resetHold'||e.code==='Enter'||e.code==='NumpadEnter')&&['paused','lost','won'].includes(st)){handleStage();return}"));
 A(keydown.includes("if(action==='resetHold'&&['lost','won'].includes(mission.stage)){handleStage();return}"));
 A(source.includes("$('ridge-runway-retry').onclick=retryRidgeRunway;"));
});
