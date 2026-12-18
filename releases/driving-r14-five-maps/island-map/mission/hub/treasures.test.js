'use strict';
const test=require('node:test');
const A=require('node:assert/strict');
const progress=require('./progress');
const catalog=require('./treasures');
const {createProgress,DEFAULT_KEY,MAX_RUNS,MAX_SAVE_CHARS}=progress;
const K=DEFAULT_KEY, B=K+'.backup';
const storage=()=>{
  const map=new Map();
  return {map,writes:0,getItem(k){return map.get(k)??null;},setItem(k,v){this.writes++;map.set(k,v);}};
};
const user=(s=null,opt={})=>createProgress({storage:s,requireHunt:true,random:()=>.21459,...opt});
const won=(id,locationId='land:AS')=>({id,outcome:'won',reason:locationId.startsWith('sea:')?'sea-recovery':'land-recovery',timeMs:42000,locationId});
const lost=id=>({id,outcome:'lost',reason:'fuel',timeMs:120000});
const doc=(p,fn)=>{const value=JSON.parse(p.exportSave());fn(value);return JSON.stringify(value)};
const old=()=>({kind:'archipelago-pursuit.progress',version:1,runs:[{id:'v1-win',outcome:'won',reason:'land-recovery',timeMs:24000}],purchased:['moto-amberline'],equipped:{'air-A':null,'road-moto':'moto-amberline','pickup-v04':null,'water-ski':null}});
const next=(a,id)=>{
 const expected=a.peekNextTarget().targetId, r=a.beginHunt({id,expectedTargetId:expected});
 A.ok(r.ok,r.code);A.equal(r.targetId,expected);return r;
};

test('Each model key is stable and points to distinguishable original target metadata',()=>{
 const ids=['tide_compass','star_chart','obsidian_core','coral_casket','bridge_plaque','fog_beacon'];
 const descriptors=catalog.getTargets();
 A.deepEqual(descriptors.map(t=>t.id),ids);
 for(const k of ['name','silhouette','finish','display'])A.equal(new Set(descriptors.map(t=>t[k])).size,6);
 descriptors[0].name='changed';A.notEqual(catalog.getTarget(ids[0]).name,'changed');
});

test('Preview neither writes nor draws; all cycles are without replacement across reloads and cycle boundaries',()=>{
 const s=storage();
 let a=user(s), actual=[];
 for(let i=0;i<19;i++){
  const before=s.writes;
  const p=a.peekNextTarget();
  A.deepEqual(a.peekNextTarget(),p);
  A.equal(s.writes,before);
  const h=a.beginHunt({id:'r'+i,expectedTargetId:p.targetId});
  A.ok(h.ok);A.equal(h.targetId,p.targetId);
  const again=a.beginHunt({id:'r'+i,expectedTargetId:p.targetId});
  A.equal(again.code,'hunt-already-started');A.equal(again.targetId,h.targetId);
  A.equal(JSON.parse(a.exportSave()).rotation.draws,i+1);
  actual.push(h.targetId);
  a=user(s,{random:()=>.1112});
  A.equal(a.getActiveHunt(),null);
 }
 A.deepEqual(actual.slice(1).map((id,i)=>id!==actual[i]),Array(18).fill(true));
 for(let i=0;i<18;i+=6)A.equal(new Set(actual.slice(i,i+6)).size,6);
 A.equal(a.getCollection().discovered,0);
});

test('Lost outcome keeps checklist; retry uses fresh ID, unchanged bag and original object',()=>{
 const s=storage(),a=user(s);
 const one=next(a,'first-a');
 const terminal=a.settleRun(lost('first-a'));
 A.ok(terminal.ok);A.equal(terminal.reward,0);A.equal(terminal.discovery,'none');
 A.equal(terminal.receipt.targetId,one.targetId);A.equal(terminal.receipt.locationId,null);
 A.equal(a.getCollection().discovered,0);
 A.equal(a.beginHunt({id:'first-a',retryOf:'first-a'}).code,'run-id-used');
 const rot=JSON.parse(s.getItem(K)).rotation, writes=s.writes;
 const re=a.beginHunt({id:'new-retry',retryOf:'first-a',expectedTargetId:one.targetId});
 A.equal(re.code,'hunt-retry');A.equal(re.targetId,one.targetId);A.equal(s.writes,writes);
 A.deepEqual(JSON.parse(a.exportSave()).rotation,rot);
 const outcome=a.settleRun(won('new-retry','sea:outer-bay'));
 A.equal(outcome.reward,100);A.equal(outcome.discovery,'first');
 A.equal(outcome.specimen.id,one.targetId);A.equal(outcome.specimen.firstLocationId,'sea:outer-bay');
 A.equal(a.getCollection().discovered,1);
 A.equal(a.beginHunt({id:'r-r',retryOf:'new-retry'}).code,'invalid-retry');
 const after=next(a,'fresh-air');
 A.notEqual(after.targetId,one.targetId);
});

test('Abandon or full new launch clears in-flight authority, advances only once, never adds collected copy',()=>{
 const a=user(),s=next(a,'old-hunt');
 A.equal(a.abandonHunt('old-hunt'),true);
 A.equal(a.settleRun(won('old-hunt')).code,'hunt-not-started');
 A.equal(a.beginHunt({id:'old-hunt'}).code,'run-id-used');
 A.equal(a.beginHunt({id:'stale-retry',retryOf:'old-hunt'}).code,'invalid-retry');
 const t=next(a,'new-hunt');
 A.notEqual(t.targetId,s.targetId);
 A.equal(a.getCollection().discovered,0);
 A.equal(a.getState().balance,0);
});

test('Wrong/unassigned target, reason-location mismatches, malformed inputs and losses cannot mint a specimen',()=>{
 const a=user();
 A.equal(a.settleRun(won('nonexistent')).code,'hunt-not-started');
 A.equal(a.beginHunt({id:'f\n'}).code,'invalid-hunt');
 A.equal(a.beginHunt({id:'failed',expectedTargetId:'fake'}).code,'invalid-expected-target');
 const h=next(a,'new');
 let n={...won('new'),targetId:catalog.getTargets().find(t=>t.id!==h.targetId).id};
 A.equal(a.settleRun(n).code,'target-mismatch');
 for(const locationId of ['land:XX','sea:outer-bay','<b>',null]){
  A.equal(a.settleRun({...won('new'),locationId}).code,'invalid-location');
 }
 A.equal(a.settleRun({...lost('new'),locationId:'land:A'}).code,'invalid-location');
 A.equal(a.settleRun({...won('new'),timeMs:1.1}).code,'invalid-run');
 A.equal(a.settleRun({...won('new'),reward:2000}).code,'invalid-run');
 A.equal(a.getState().stats.runs,0);
 A.equal(a.getState().collection.discovered,0);
 const r=a.settleRun({...won('new'),targetId:h.targetId});
 A.ok(r.ok);A.equal(r.discovery,'first');
});

test('A second true specimen of same ID adds count, not another showcase nor replacement of first location',()=>{
 const a=user();
 const first=next(a,'sole-start');
 a.settleRun(won('sole-start'));
 let r;
 for(let i=0;i<12;i++){
  const id='repeat-around-'+i,h=next(a,id);
  if(h.targetId!==first.targetId){ a.abandonHunt(id);continue; }
  r=a.settleRun(won(id,'sea:outer-bay'));
  A.equal(r.discovery,'repeat');
  break;
 }
 A.ok(r);A.equal(r.specimen.count,2);A.equal(r.specimen.firstRunId,'sole-start');
 A.equal(r.specimen.firstLocationId,'land:AS');
 A.equal(a.getCollection().discovered,1);
 A.equal(a.getState().balance,200);
 const oldReceipt=a.settleRun(won('sole-start'));
 A.equal(oldReceipt.reward,0);A.equal(oldReceipt.discovery,'none');
 A.equal(a.getCollection().items.find(t=>t.id===first.targetId).count,2);
});

test('V1 disk/save migrates without inventing history; owned and equipped carry over and v1 replay stays once',()=>{
 const s=storage();s.setItem(K,JSON.stringify(old()));
 const a=user(s);
 A.equal(a.getState().balance,30);A.deepEqual(a.getState().owned,['moto-amberline']);
 A.equal(a.getState().equipped['road-moto'],'moto-amberline'); A.equal(a.getState().preferredLand,1);
 A.equal(a.getCollection().discovered,0);A.equal(JSON.parse(s.getItem(K)).version,1);
 const r=next(a,'first-v2');A.equal(JSON.parse(s.getItem(K)).version,5);
 A.equal(a.settleRun(won('first-v2')).specimen.id,r.targetId);
 A.ok(a.importSave(JSON.stringify(old())).ok);
 A.equal(a.getState().stats.runs,2);A.equal(a.getState().balance,130);A.equal(a.getCollection().discovered,1);
 A.ok(!JSON.parse(a.exportSave()).runs.find(x=>x.id==='v1-win').targetId);
});

test('Same save and older copy imports cannot rollback bag, mint currency or acquire extra specimens',()=>{
 const a=user(), one=next(a,'baby');
 const early=a.exportSave();
 const r=a.settleRun(won('baby'));A.equal(r.discovery,'first');
 const afterOne=a.exportSave();
 const nextA=next(a,'adolescent');a.settleRun(won('adolescent','sea:outer-bay'));
 const expected=a.peekNextTarget().targetId;
 const bag=JSON.parse(a.exportSave()).rotation;
 for(const data of [early,afterOne,afterOne,a.exportSave()]){
  A.ok(a.importSave(data).ok);
  A.equal(a.getState().balance,200);A.equal(a.getState().stats.runs,2);
  A.equal(a.getCollection().discovered,2);A.equal(a.peekNextTarget().targetId,expected);
  A.deepEqual(JSON.parse(a.exportSave()).rotation,bag);
 }
 A.notEqual(one.targetId,nextA.targetId);
});

test('Moving to an empty profile preserves the view and rewards, but does not authorize an unfinished imported run',()=>{
 const a=user(), first=next(a,'finished');
 a.settleRun(won('finished'));
 next(a,'aborted-from-other');const payload=a.exportSave();
 const target=a.peekNextTarget().targetId;
 const s=storage(),b=user(s,{random:()=>.778});
 A.ok(b.importSave(payload).ok);A.deepEqual(b.getCollection(),a.getCollection());
 A.equal(b.getCollection().items.find(t=>t.id===first.targetId).count,1);
 A.equal(b.peekNextTarget().targetId,target);A.equal(b.getActiveHunt(),null);
 A.equal(b.settleRun(won('aborted-from-other')).code,'hunt-not-started');
 A.equal(b.getState().balance,100);
 A.equal(b.beginHunt({id:'finish-retry',retryOf:'finished'}).code,'invalid-retry');
});

test('Illegal imports, mismatched targets for same receipt, and imagined inactive records preserve existing bytes',()=>{
 const s=storage(),a=user(s);
 const f=next(a,'real-id');a.settleRun(won('real-id'));
 const before=s.getItem(K), backup=s.getItem(B);
 const bad=[
  doc(a,o=>{o.collection={discovered:12};}),
  doc(a,o=>{o.balance=999999;}),
  doc(a,o=>{o.runs[0].locationId='sea:outer-bay';}),
  doc(a,o=>{o.runs[0].targetId='imaginary';}),
  doc(a,o=>{o.runs.push(o.runs[0]);}),
  doc(a,o=>{o.runs[0].outcome='lost';o.runs[0].reason='fuel';}),
  doc(a,o=>{o.rotation.remaining[0]=o.rotation.lastTargetId;}),
  doc(a,o=>{o.rotation.seed=-3;}),
  doc(a,o=>{o.rotation.draws=1000000010;}),
  doc(a,o=>{o.runs[0].targetId=catalog.getTargets().find(x=>x.id!==f.targetId).id;}),
  doc(a,o=>{o.runs[0].locationId='land:A';}),
  doc(a,o=>{o.version=6;}),
  doc(a,o=>{o.runs[0].targetId='__proto__';}),
  '{"kind":"archipelago-pursuit.progress","version":2,"__proto__":{}}'
 ];
 for(const d of bad){A.equal(a.importSave(d).ok,false,d.slice(0,60));A.equal(s.getItem(K),before);A.equal(s.getItem(B),backup);}
 const sameId='pending-conflict';next(a,sameId);
 const foreign=user();next(foreign,sameId);foreign.settleRun(won(sameId));
 A.equal(a.importSave(foreign.exportSave()).code,'active-hunt-conflict');
 A.equal(a.getState().stats.runs,1);
});

test('Multiple windows with stale previews must refresh their target; no hidden consumption',()=>{
 const s=storage(),a=user(s),b=user(s);
 const old=b.peekNextTarget().targetId;
 A.equal(a.peekNextTarget().targetId,old);
 A.equal(next(a,'a').targetId,old);
 const r=b.beginHunt({id:'b',expectedTargetId:old});
 A.equal(r.code,'target-changed');A.equal(r.ok,false);
 A.equal(b.getActiveHunt(),null);
 A.notEqual(r.targetId,old);
 A.equal(JSON.parse(s.getItem(K)).rotation.draws,1);
 A.equal(b.beginHunt({id:'b',expectedTargetId:r.targetId}).targetId,r.targetId);
 A.equal(JSON.parse(s.getItem(K)).rotation.draws,2);
});

test('If storage changes between read and persist, the stale preview is not launched',()=>{
 const s=storage(),a=user(s),b=user(s);
 const base=s.getItem.bind(s);let reads=0;let hook=true;
 s.getItem=k=>{
  if(k===K&&hook&&++reads===2){hook=false;next(a,'winner-tab');}
  return base(k);
 };
 const want=b.peekNextTarget();
 // Track the reads inside begin only (it must refresh, then compare before setting bytes).
 reads=0;hook=true;
 const stale=b.beginHunt({id:'racing-tab',expectedTargetId:want.targetId});
 A.equal(stale.code,'target-changed');
 A.equal(stale.ok,false);A.equal(b.getActiveHunt(),null);
 A.equal(JSON.parse(s.getItem(K)).rotation.draws,1);
});

test('Primary corruption restores latest known collection from mirror; two damaged inputs wait for explicit restore',()=>{
 const s=storage(),a=user(s);const h=next(a,'saved');a.settleRun(won('saved'));
 const sample=a.exportSave(),want=a.peekNextTarget().targetId;
 s.setItem(K,'broken-main');
 const rescue=user(s);
 A.equal(rescue.getStorageStatus().code,'recovered-backup');
 A.equal(rescue.getCollection().items.find(x=>x.id===h.targetId).count,1);
 A.equal(rescue.peekNextTarget().targetId,want);
 A.equal(rescue.settleRun(won('saved')).reward,0);
 s.setItem(B,'broken-backup');
 const blocked=user(s);const temporary=next(blocked,'temp');
 A.equal(temporary.persistent,false);A.equal(blocked.settleRun(won('temp')).persistent,false);
 A.equal(s.getItem(K),'broken-main');A.equal(s.getItem(B),'broken-backup');
 A.equal(blocked.importSave(sample).persistent,true);
 A.equal(user(s).getState().stats.runs,2);
 A.equal(s.getItem(K),s.getItem(B));
});

test('Future on-disk versions stay unmodified; write-denied sessions remain playable and can export collection',()=>{
 const s=storage(),a=user(s);
 const future=doc(a,o=>{o.version=8;});s.setItem(K,future);
 const guarded=user(s);next(guarded,'with-future');A.equal(guarded.settleRun(won('with-future')).persistent,false);
 A.equal(s.getItem(K),future);A.equal(guarded.getCollection().discovered,1);
 const blocked=storage();blocked.setItem=()=>{throw Error('denied')};
 const b=user(blocked);next(b,'without-write');A.equal(b.settleRun(won('without-write')).persistent,false);
 A.equal(b.getStorageStatus().code,'write-failed');A.equal(b.getCollection().discovered,1);
 const empty=user();A.ok(empty.importSave(b.exportSave()).ok);A.equal(empty.getState().balance,100);
});

test('Collection schema stays export/import compatible at whole-ledger limit including maximum-length target run IDs',()=>{
 const a=user();
 const data=doc(a,o=>{
  o.runs=Array.from({length:MAX_RUNS},(_,i)=>({id:'S'.repeat(60)+i.toString(36).padStart(4,'0'),outcome:'won',reason:'sea-recovery',timeMs:86400000,targetId:'obsidian_core',locationId:'sea:outer-bay'}));
 });
 A.ok(a.importSave(data).ok);
 A.ok(Buffer.byteLength(a.exportSave(),'utf8')<=MAX_SAVE_CHARS);
 A.equal(a.getCollection().items.find(t=>t.id==='obsidian_core').count,MAX_RUNS);
 A.equal(a.beginHunt({id:'overflow'}).code,'history-full');
});

