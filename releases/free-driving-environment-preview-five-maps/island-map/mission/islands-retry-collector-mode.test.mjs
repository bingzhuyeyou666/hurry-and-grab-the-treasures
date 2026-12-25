import {test} from 'node:test';import A from 'node:assert/strict';
import {readFileSync}from 'node:fs';import {createRequire}from 'node:module';
import {prepareIslandsRapier,createIslandsSeaBridge}from './islands-rapier-sea-bridge.mjs';
const require=createRequire(import.meta.url),{createProgress}=require('./hub/progress.js');
const src=readFileSync(new URL('./main.js',import.meta.url),'utf8');
function slice(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);A(i>=0&&j>i);return src.slice(i,j)}
const realBranch=slice('function newAttempt(hunt){','const targetName=')+slice('function checkpoint(){','function handleStage(');
function fixture({physical,stale,scenario=false}){
 const progress=createProgress({storage:null,requireHunt:true,random:()=>.13});
 const first=progress.beginHunt({id:'original-start'});A(first.ok);A(progress.settleRun({id:first.id,outcome:'lost',reason:'fuel',timeMs:120000,targetId:first.targetId}).ok);
 const before=JSON.parse(progress.exportSave()),bridge=physical?createIslandsSeaBridge():null,mission={originalSeaBridge:bridge,tickNo:9000,preferredAirMode:'legacy',retries:0,retry(){this.retries++}};
 let scenarioHunt=null,begin=0;const lobby={progress,getState:()=>progress.getState(),setOpen(){}},planHunt=opts=>{const q=progress.beginHunt({id:'original-retry-'+ ++begin,...opts});A(q.ok);return q;};
 const setup=`
  let run={id:first.id,targetId:first.targetId,physicalFinish:stale},settled={ok:true},activeEquipped={},seaNote=null,inputReady=true,contextLost=false,liveMap=scenario?{}:null,audioStage='',dockSkip=false,dockAudit=null,snapNext=false,interactHeld=false;
  const noop=()=>{},widget={reset:noop,set:noop,paint:noop,close:noop,clear:noop,countdown:noop};
  const truckView=widget,truckGlass=widget,cluster=widget,truckInstruments=widget,skiView=widget,skiInstruments=widget,bikeView=widget,bikeInstruments=widget,airView=widget,airGlass=widget,airInstruments=widget,rivalStop=widget,driverFeedback=widget,audio=widget,transfer=widget,landPlans=widget,cargo=widget,assist=widget;
  const clearCollectorDesk=noop,paintRivalStop=noop,clearHeld=noop,ensureFocus=noop,flightFeel={read:()=>({mode:'keyboard'})},$=()=>({hidden:false});
 `;
 const api=Function('mission','lobby','planHunt','startScenario','first','stale','scenario',setup+realBranch+'\nreturn {checkpoint,read:()=>({run,settled})};')(mission,lobby,planHunt,h=>scenarioHunt=h,first,stale,scenario);
 // Controlled entry-state regression uses the real checkpoint/newAttempt code
 // and a real progress bag and optional bridge. The separate actual world
 // replay supplies legal full fly/drive/failed capture/retry/contact evidence.
 api.checkpoint();const state=api.read(),after=JSON.parse(progress.exportSave());A.deepEqual(after,before);
 A.equal(progress.getActiveHunt().targetId,first.targetId);
 return {state,mission,bridge,first,scenarioHunt,progress};
}
test('Original checkpoint retry restores the real physical recovery selection and keeps the same treasure and saved progress',async()=>{
 await prepareIslandsRapier();
 const a=fixture({physical:true,stale:false});
 A.equal(a.mission.retries,1);A.equal(a.state.run.physicalFinish,true);A.equal(a.state.run.targetId,a.first.targetId);A(a.state.run.isRetry);A.equal(a.state.settled,null);A.equal(a.state.run.tideFlightFeel.mode,'keyboard');
 A.equal(a.mission.originalSeaBridge,a.bridge);a.bridge.clear();
 const b=fixture({physical:false,stale:true});
 A.equal(b.mission.retries,1);A.equal(b.state.run.physicalFinish,false);A.equal(b.state.run.targetId,b.first.targetId);A.equal(b.state.settled,null);
});
test('Scenario checkpoint keeps its existing startScenario path, not the original sea bridge-selection path',()=>{
 const a=fixture({physical:false,stale:true,scenario:true});
 A(a.scenarioHunt?.ok);A.equal(a.scenarioHunt.targetId,a.first.targetId);A(a.scenarioHunt.isRetry);A.equal(a.mission.retries,0);
});
