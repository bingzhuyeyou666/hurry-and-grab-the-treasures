import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const start=source.indexOf('function settleLaunchedInputFocus(){'),end=source.indexOf('let run=null,settled=null',start);
A(start>=0&&end>start);
const actual=source.slice(start,end);
function exercise({hidden=false,focused=true,stage='run'}={}){
 const canvas={},doc={hidden,hasFocus:()=>focused},calls=[];
 return Function('document','activeStage','pause','ensureFocus','$','canvas','calls',
  'let resumeFocus=null;'+actual+'\nreturn {result:settleLaunchedInputFocus(),resumeFocus,calls};'
 )(doc,()=>stage,()=>calls.push('pause'),node=>{A.equal(node,canvas);calls.push('focus')},id=>{A.equal(id,'view');return canvas},canvas,calls);
}
test('Actual completed launch preserves normal focused first driving frame, including return before async completion',()=>{
 const x=exercise();A.equal(x.result,false);A.equal(x.resumeFocus,null);A.deepEqual(x.calls,['focus']);
});
test('Actual completed launch in hidden or merely unfocused window pauses only its real new run, without forcing focus or automatic resume',()=>{
 for(const [hidden,focused]of [[true,true],[true,false],[false,false]])for(const stage of ['run','air','land','sea']){
  const x=exercise({hidden,focused,stage});A.equal(x.result,true);A.ok(x.resumeFocus);A.deepEqual(x.calls,['pause']);
 }
});
test('Actual completed launch guard does not toggle a ready, already paused, lost or won state',()=>{
 for(const stage of ['ready','paused','won','lost']){
  const x=exercise({hidden:true,focused:false,stage});A.equal(x.result,false);A.equal(x.resumeFocus,null);A.deepEqual(x.calls,[]);
 }
});
test('Actual loading ownership reaches foreground gate only after the created scenario or selected original practice has been installed',()=>{
 const show=source.slice(source.indexOf('function showScenario(){'),source.indexOf('function stopScenario(){'));
 A(show.includes('lobby.setOpen(false);assist.sync();syncWeatherControl();settleLaunchedInputFocus()'));
 const practice=source.slice(source.indexOf('function launchPractice('),source.indexOf('function launch(kind='));
 A(practice.indexOf('mission=practice')<practice.indexOf('const backgroundPaused=settleLaunchedInputFocus()'));
 A(practice.includes('flightDrill&&!backgroundPaused)flightPointer?.launch(gesture)'));
 const load=source.slice(source.indexOf('async function loadMapScenario('),source.indexOf('function startScenario('));
 A(load.includes('made.start(null')&&load.includes('liveMap=made;made=null;settled=null;cargo.set(null)')&&load.includes('showScenario()'));
 A(load.includes('const hunt=planHunt({expectedTargetId});if(!hunt)return'));
});
