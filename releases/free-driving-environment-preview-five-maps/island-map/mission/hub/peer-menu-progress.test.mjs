import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Progress from './progress.js';
const lobbySource=readFileSync(new URL('./lobby.js',import.meta.url),'utf8');
const mainSource=readFileSync(new URL('../main.js',import.meta.url),'utf8');
function fragment(source,begin,end){
 const first=source.indexOf(begin),last=source.indexOf(end,first);A(first>=0&&last>first);return source.slice(first,last);
}
const actual=fragment(lobbySource,' function refreshOpenFromStorage(event=null){'," for(const b of $('deck-tabs')");
const host=fragment(mainSource,'function refreshDeckPeerProgress(event=null){',"addEventListener('storage',refreshDeckPeerProgress)");
const K=Progress.DEFAULT_KEY,B=K+'.backup';
const realReceipt=(id,target,outcome='won')=>({id,targetId:target,outcome,reason:outcome==='won'?'sea-recovery':'ridge-timeout',timeMs:outcome==='won'?80550:82000,...(outcome==='won'?{locationId:'sea:ridge-main'}:{})});
const mem=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),snapshot:()=>[...store]}};
function realWin(p,id){const h=p.beginHunt({id});A(h.ok);const q=p.settleRun(realReceipt(id,h.targetId));A.equal(q.reward,100);return {target:h.targetId,q};}
function make(){
 const storage=mem(),progress=Progress.createProgress({storage,requireHunt:true,random:()=>.2});
 const peer=Progress.createProgress({storage,requireHunt:true,random:()=>.2});
 const main={scrollTop:113},nodes=new Map(),deck={inert:false,contains:n=>!!n?.deck};
 const document={activeElement:null,querySelector:()=>nodes.get('tab')};
 const create=(id,disabled=false,deckOwned=true)=>({id,disabled,hidden:false,isConnected:true,deck:deckOwned,getClientRects:()=>[{}],focus(){document.activeElement=this}});
 const lookup=id=>id==='deck'?deck:nodes.get(id);
 function rebuild(state){
  for(const node of nodes.values())node.isConnected=false;
  nodes.clear();nodes.set('tab',create('tab'));nodes.set('try-air-indigotide',create('try-air-indigotide'));
  nodes.set('buy-air-indigotide',create('buy-air-indigotide',state.balance<100||state.owned.includes('air-indigotide')));
  main.scrollTop=0;
 }
 rebuild(progress.getState());main.scrollTop=113;nodes.get('try-air-indigotide').focus();
 const h=Function('progress','skiDisk','Progress','document','$','main','rebuild',
 "let tab='shop',open=true,state=progress.getState(),renderedProgressStatus=JSON.stringify(progress.getStorageStatus()),renders=0;\n"+
 "function render(){progress.peekNextTarget();state=progress.getState();renderedProgressStatus=JSON.stringify(progress.getStorageStatus());renders++;rebuild(state);}\n"+
 actual+
 "return {refresh:refreshOpenFromStorage,read:()=>({state,status:JSON.parse(renderedProgressStatus),renders}),tab:v=>{tab=v},open:v=>{open=v}};"
 )(progress,storage,Progress,document,lookup,main,rebuild);
 return {h,progress,peer,storage,document,main,nodes,deck,lookup,event:k=>({type:'storage',storageArea:storage,key:k})};
}
test('Actual account-page peer refresh re-reads wallet and collectible state without writes, only redraws changes, preserving focus and scroll',()=>{
 const a=make();
 const before=a.nodes.get('buy-air-indigotide');A(before.disabled);
 realWin(a.peer,'new-other');const disk=a.storage.snapshot();const focus=a.document.activeElement;
 A(a.h.refresh(a.event(K)));A.deepEqual(a.storage.snapshot(),disk);A.equal(a.h.read().state.balance,100);
 A.equal(a.h.read().state.collection.discovered,1);A(!a.nodes.get('buy-air-indigotide').disabled);
 A.equal(a.document.activeElement.id,focus.id);A(a.document.activeElement.isConnected);A.equal(a.main.scrollTop,113);
 A(!a.h.refresh(a.event(B)));A(!a.h.refresh({type:'focus'}));A.equal(a.h.read().renders,1);
 A(!a.h.refresh(a.event('archipelago.keyboard')));A(!a.h.refresh({...a.event(K),storageArea:{}}));
 A(!a.h.refresh());A.equal(a.h.read().renders,1);A.deepEqual(a.storage.snapshot(),disk);
 a.nodes.get('buy-air-indigotide').focus();A(a.peer.purchase('air-indigotide').ok);
 const bought=a.storage.snapshot();A(a.h.refresh(a.event(K)));A(a.nodes.get('buy-air-indigotide').disabled);
 A.equal(a.document.activeElement.id,'try-air-indigotide');A.deepEqual(a.storage.snapshot(),bought);
});
test('Actual read-only account refresh surfaces future-version and same-id receipt conflicts, never overwrites either slot',()=>{
 const a=make();const h=realWin(a.peer,'existing');A(a.h.refresh(a.event(K)));
 const valid=a.storage.snapshot(),current=a.storage.getItem(K);
 let doc=JSON.parse(current);doc.version=999;a.storage.setItem(B,JSON.stringify(doc));let bytes=a.storage.snapshot();
 A(a.h.refresh(a.event(B)));A.equal(a.h.read().status.code,'unsupported-version');A.equal(a.h.read().state.balance,100);A.deepEqual(a.storage.snapshot(),bytes);
 for(const [k,v]of valid)a.storage.setItem(k,v);A(a.h.refresh(a.event(B)));A.equal(a.h.read().status.code,'ready');
 const other=Progress.createProgress({storage:null,requireHunt:true,random:()=>.2});const prior=other.beginHunt({id:'existing'});A.equal(prior.targetId,h.target);
 A(other.settleRun(realReceipt('existing',prior.targetId,'lost')).ok);const conflict=other.exportSave();a.storage.setItem(K,conflict);a.storage.setItem(B,conflict);bytes=a.storage.snapshot();
 A(a.h.refresh(a.event(K)));A.equal(a.h.read().status.code,'external-save-conflict');A.equal(a.h.read().state.balance,100);A.deepEqual(a.storage.snapshot(),bytes);
});
test('Actual peer refresh does not interfere with the reviewed briefing, inert loading, closed page or active game',()=>{
 const a=make();realWin(a.peer,'ready-later');const disk=a.storage.snapshot();
 a.h.tab('brief');A(!a.h.refresh(a.event(K)));A.equal(a.h.read().state.balance,0);
 a.h.tab('shop');a.deck.inert=true;A(!a.h.refresh(a.event(K)));a.deck.inert=false;a.h.open(false);A(!a.h.refresh(a.event(K)));a.h.open(true);
 let called=0,visible=true,hasFocus=true;const guard=Function('lobby','document',
 "let inputReady=true,contextLost=false,mapLoading=false,run=null,practice=null,liveMap=null,mission={stage:'ready'};\n"+
 host+
 "return {invoke:refreshDeckPeerProgress,patch:x=>{if('inputReady'in x)inputReady=x.inputReady;if('contextLost'in x)contextLost=x.contextLost;if('mapLoading'in x)mapLoading=x.mapLoading;if('run'in x)run=x.run;if('practice'in x)practice=x.practice;if('liveMap'in x)liveMap=x.liveMap;if('stage'in x)mission.stage=x.stage}};"
 )({open:()=>visible,refreshOpenFromStorage:()=>{called++;return true}},{get hidden(){return !visible},hasFocus:()=>hasFocus});
 const testFlags={inputReady:[false,true],contextLost:[true,false],mapLoading:[true,false],run:[{},null],practice:[{},null],liveMap:[{},null],stage:['land','ready']};
 for(const [flag,[off,on]]of Object.entries(testFlags)){guard.patch({[flag]:off});A(!guard.invoke(a.event(K)));guard.patch({[flag]:on});}
 hasFocus=false;A(!guard.invoke());hasFocus=true;visible=false;A(!guard.invoke());visible=true;
 A(guard.invoke());A.equal(called,1);A(a.h.refresh({type:'focus'}));A.equal(a.h.read().state.balance,100);A.deepEqual(a.storage.snapshot(),disk);
});
