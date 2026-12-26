'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createProgress, newRunId, DEFAULT_KEY, MAX_SAVE_CHARS } = require('./progress.js');
const AIR = 'air-indigotide', MOTO = 'moto-amberline', PICKUP = 'pickup-pinewatch', SKI = 'ski-searibbon';
const backupKey = DEFAULT_KEY + '.backup';
function memory() {
  const map = new Map();
  return { map, getItem(key) { return map.has(key) ? map.get(key) : null; }, setItem(key,value) { map.set(key, String(value)); } };
}
function won(id = 'round-1', reason = 'land-recovery', timeMs = 40000) { return {id, outcome:'won', reason, timeMs}; }
function lost(id = 'round-0') { return {id, outcome:'lost', reason:'fuel', timeMs:120000}; }
function alter(save, cb) { const o = JSON.parse(save); cb(o); return JSON.stringify(o); }
function afterOneWin(storage = null) {
  const gm = createProgress({storage});
  assert.equal(gm.settleRun(won()).reward, 100);
  return gm;
}

test('Playable loop: fail > win on land > exchange aircraft paint > equip > reload > win at sea', () => {
  const storage = memory();
  const a = createProgress({storage});
  assert.deepEqual(a.getState().vehicles, ['air-A','road-moto','pickup-v04','water-ski']);
  assert.equal(a.getState().balance, 0);
  assert.equal(a.getState().stats.lastRun, null);
  assert.equal(a.settleRun(lost()).reward, 0);
  assert.equal(a.settleRun(won()).reward, 100);
  assert.equal(a.purchase(AIR).code, 'purchased');
  assert.equal(a.getState().equipped['air-A'], null);
  assert.equal(a.equip('air-A', AIR).code, 'equipped');
  assert.equal(a.setPreferredLand(2).code, 'preferred');
  assert.equal(a.getState().balance, 0);
  const b = createProgress({storage});
  assert.equal(b.getState().equipped['air-A'], AIR);
  assert.equal(b.getState().preferredLand, 2);
  assert.equal(b.getState().stats.runs, 2);
  assert.equal(b.settleRun(won()).code, 'already-settled');
  assert.equal(b.settleRun(won('round-2', 'sea-recovery', 24000)).reward, 100);
  assert.equal(b.getState().stats.landWins, 1);
  assert.equal(b.getState().stats.seaWins, 1);
  assert.equal(b.getState().stats.bestTimeMs, 24000);
  assert.equal(b.getState().balance, 100);
  assert.equal(b.equip('air-A', null).code, 'equipped');
  assert.equal(createProgress({storage}).getState().equipped['air-A'], null);
});

test('Neither repeat settlements nor repeat purchases can alter wallet across reloads or sequential stale tabs', () => {
  const storage = memory();
  let a = createProgress({storage}), b = createProgress({storage});
  assert.equal(a.settleRun(won()).reward, 100);
  assert.equal(b.settleRun(won()).reward, 0);
  assert.equal(b.purchase(AIR).state.balance, 0);
  assert.equal(a.purchase(AIR).code, 'already-owned');
  assert.equal(a.getState().balance, 0);
  assert.equal(a.settleRun(won('round-2')).reward, 100);
  assert.equal(b.purchase(AIR).state.balance, 100);
  assert.equal(b.purchase(SKI).state.balance, 10);
});

test('Equipment cannot cross vehicles or bypass ownership/balance', () => {
  const a = createProgress({storage:null});
  assert.equal(a.purchase(AIR).code, 'not-enough-points');
  assert.equal(a.equip('air-A', AIR).code, 'not-owned');
  assert.equal(a.equip('water-ski', AIR).code, 'wrong-vehicle');
  assert.equal(a.equip('__proto__', null).code, 'unknown-vehicle');
  assert.equal(a.purchase('__proto__').code, 'unknown-item');
  assert.equal(a.setPreferredLand('2').code, 'unknown-land-choice');
  assert.equal(a.setPreferredLand(5).code, 'unknown-land-choice');
  assert.equal(a.getState().balance, 0);
  assert.equal(a.getState().stats.runs, 0);
});

test('Receipts, integer time and mode reasons are normalized and caller snapshots isolated', () => {
  const a = createProgress({storage:null});
  for (const v of [-1, 0.1, Infinity, Number.MAX_SAFE_INTEGER, '40000']) assert.equal(a.settleRun(won('id','land-recovery',v)).code,'invalid-run');
  for (const id of ['','id with space','id\n','A'.repeat(65),'***']) assert.equal(a.settleRun(won(id)).code,'invalid-run');
  assert.equal(a.settleRun(won('id','fuel')).code,'invalid-run');
  assert.equal(a.settleRun({...won(), reward: 500}).code,'invalid-run');
  const obj = won('id');
  const result = a.settleRun(obj);
  obj.id = 'changed'; result.receipt.id = 'changed'; result.state.stats.lastRun.id = 'changed';
  assert.equal(a.getState().stats.lastRun.id,'id');
  const catalog = a.getCatalog();
  catalog[0].palette.body = 'x';
  assert.match(a.getCatalog()[0].palette.body,/^#[0-9a-f]{6}$/i);
  assert.equal(new Set(Array.from({length:100}, newRunId)).size,100);
});

test('Export JSON preserves portable stats, currency, accessory preference; reimport is lossless and idempotent', () => {
  const a = afterOneWin();
  assert.equal(a.settleRun(won('round-2')).reward,100);
  a.purchase(MOTO);
  a.equip('road-moto',MOTO);
  a.setPreferredLand(2);
  const file = a.exportSave();
  const storage = memory(), b = createProgress({storage});
  assert.equal(b.importSave(file).code,'imported');
  assert.deepEqual(b.getState(),a.getState());
  assert.equal(b.importSave(file).code,'imported');
  assert.deepEqual(createProgress({storage}).getState(),a.getState());
});

test('Older import cannot roll back wallet or make an already settled id earn again', () => {
  const a = createProgress({storage:null});
  const older = a.exportSave();
  a.settleRun(won());
  a.purchase(AIR);
  assert.equal(a.importSave(older).ok,true);
  assert.equal(a.getState().balance,0);
  assert.deepEqual(a.getState().owned,[AIR]);
  assert.equal(a.settleRun(won()).reward,0);
});

test('Separate valid save histories can merge, but a conflicting shared receipt or insufficient joint balance rejects safely', () => {
  // Different wins, independent purchases: union, no duplicates.
  const a = afterOneWin(), b = createProgress({storage:null});
  b.settleRun(won('other'));
  a.purchase(AIR); b.purchase(MOTO);
  assert.equal(a.importSave(b.exportSave()).state.balance,30);
  assert.deepEqual(a.getState().owned,[AIR,MOTO]);
  // Same win diverges into two different purchases on two devices: can't spend one reward twice.
  const c = afterOneWin(), d = afterOneWin();
  c.purchase(AIR); d.purchase(PICKUP);
  let before = c.exportSave();
  assert.equal(c.importSave(d.exportSave()).code,'wallet-conflict');
  assert.equal(c.exportSave(),before);
  // Conflicting terminal result for the exact id cannot replace either.
  const e = createProgress({storage:null});
  e.settleRun(lost('round-1'));
  before = c.exportSave();
  assert.equal(c.importSave(e.exportSave()).code,'run-conflict');
  assert.equal(c.exportSave(),before);
});

test('Invalid JSON/schema/version/oversize/ownership/currency/duplicate IDs do not mutate current or backed up bytes', () => {
  const storage = memory(), a = afterOneWin(storage);
  a.purchase(AIR);
  const before = a.exportSave(), main = storage.getItem(DEFAULT_KEY), backup = storage.getItem(backupKey);
  const invalidCases = [
    '{', '[]', 'X'.repeat(MAX_SAVE_CHARS+1), {}, alter(before, (o)=>{o.version = 6}),
    alter(before, (o)=>{o.balance = 1}), alter(before,(o)=>{o.runs.push(o.runs[0])}),
    alter(before, (o)=>{o.runs[0].timeMs = 5.2}), alter(before,(o)=>{o.purchased.push(AIR)}),
    alter(before, (o)=>{o.purchased.push(SKI)}), alter(before,(o)=>{o.equipped['water-ski']=AIR}),
    alter(before, (o)=>{o.equipped['road-moto']=MOTO}), alter(before,(o)=>{o.purchased.push('secret')}),
    alter(before, (o)=>{o.preferredLand=0}),
    before.replace('"version": 5,','"version": 5, "__proto__": {"polluted": true},')
  ];
  for (const bad of invalidCases) assert.equal(a.importSave(bad).ok,false);
  assert.equal(a.exportSave(),before);
  assert.equal(storage.getItem(DEFAULT_KEY),main);
  assert.equal(storage.getItem(backupKey),backup);
  assert.equal({}.polluted,undefined);
});

test('Legacy v1 without preference migrates and restores default without accepting arbitrary new fields', () => {
  const a = afterOneWin(), b = createProgress({storage:null});
  const old = alter(a.exportSave(), (o) => { delete o.preferredLand; delete o.rotation; o.version=1; });
  assert.equal(b.importSave(old).state.preferredLand,1);
  assert.equal(b.getState().balance,100);
});

test('Corrupt primary falls back without destroying valid backup; new import repairs primary', () => {
  const storage = memory(), a = afterOneWin(storage);
  a.purchase(AIR);
  const exported = a.exportSave();
  const prior = storage.getItem(backupKey);
  storage.setItem(DEFAULT_KEY,'{ corrupt');
  const b = createProgress({storage});
  assert.equal(b.getStorageStatus().code,'recovered-backup');
  assert.equal(b.getState().balance,0);
  assert.equal(b.settleRun(won()).reward,0);
  assert.equal(b.importSave(exported).ok,true);
  assert.equal(b.getStorageStatus().code,'ready');
  assert.equal(storage.getItem(backupKey),prior);
  assert.deepEqual(createProgress({storage}).getState(),a.getState());
});

test('Unsupported local version never overwritten; session still playable and portable', () => {
  const storage = memory();
  const old = afterOneWin();
  const next = alter(old.exportSave(), (o)=>{o.version=6});
  storage.setItem(DEFAULT_KEY,next);
  const a = createProgress({storage});
  assert.equal(a.getStorageStatus().code,'unsupported-version');
  assert.equal(a.settleRun(won()).persistent,false);
  assert.equal(a.importSave(old.exportSave()).ok,true);
  assert.equal(storage.getItem(DEFAULT_KEY),next);
  assert.equal(a.getState().balance,100);
});

test('Denied writes do not erase good storage; in-session data exports; later writes recover', () => {
  const storage = memory(), a = afterOneWin(storage);
  const before = storage.getItem(DEFAULT_KEY);
  let fail = true;
  const previousWrite = storage.setItem;
  storage.setItem = function (key,value) {
    if (fail && key === DEFAULT_KEY) throw new Error('quota');
    previousWrite(key,value);
  };
  assert.deepEqual(a.purchase(AIR).state.owned,[AIR]);
  assert.equal(a.getStorageStatus().code,'write-failed');
  assert.equal(storage.getItem(DEFAULT_KEY),before);
  assert.equal(createProgress({storage:null}).importSave(a.exportSave()).ok,true);
  fail = false;
  assert.equal(a.equip('air-A', AIR).persistent,true);
  assert.equal(createProgress({storage}).getState().equipped['air-A'],AIR);
});

test('Browser global / file-like environment without storage, with throwing access, and with working storage', () => {
  const src = fs.readFileSync(require.resolve('./treasures.js'),'utf8')+'\n'+fs.readFileSync(require.resolve('./progress.js'),'utf8');
  const blocked = vm.createContext({});
  vm.runInContext("Object.defineProperty(globalThis,'localStorage',{get(){throw new Error('not allowed for file:')}})",blocked);
  vm.runInContext(src,blocked);
  assert.equal(blocked.ArchipelagoProgress.createProgress().getStorageStatus().code,'storage-unavailable');
  const browser = {localStorage: memory()};
  vm.runInNewContext(src,browser);
  const a = browser.ArchipelagoProgress.createProgress();
  a.settleRun(won());
  a.purchase(AIR);
  assert.equal(browser.ArchipelagoProgress.createProgress().getState().owned[0],AIR);
  const disabled = browser.ArchipelagoProgress.createProgress({storage:null});
  assert.equal(disabled.getStorageStatus().persistent,false);
  assert.equal(disabled.settleRun(won()).state.balance,100);
  assert.ok(disabled.exportSave().includes('round-1'));
});


test('A mirror quota error does not report loss of the valid newly written primary', () => {
  const storage = memory(), a = afterOneWin(storage);
  const before = storage.getItem(backupKey);
  const previousWrite = storage.setItem;
  storage.setItem = function (key,value) {
    if (key === backupKey) throw new Error('quota');
    previousWrite(key,value);
  };
  assert.equal(a.purchase(AIR).persistent,true);
  assert.equal(a.getStorageStatus().code,'backup-write-failed');
  assert.equal(storage.getItem(backupKey),before);
  assert.deepEqual(createProgress({storage}).getState().owned,[AIR]);
});

test('Full history keeps every already settled receipt; oversized import leaves original intact', () => {
  const {MAX_RUNS} = require('./progress');
  const a = createProgress({storage:null});
  const full = alter(a.exportSave(), doc => { doc.runs = Array.from({length:MAX_RUNS},(_,i)=>lost('full-'+i)); });
  assert.equal(a.importSave(full).ok,true);
  assert.equal(a.settleRun(won('full-0')).reward,0);
  assert.equal(a.settleRun(won('new-after-full')).code,'history-full');
  assert.equal(a.getState().stats.runs,MAX_RUNS);
  const previous = a.exportSave();
  const oversize = alter(full, doc => {doc.runs.push(won('overflow'));});
  assert.equal(a.importSave(oversize).ok,false);
  assert.equal(a.exportSave(),previous);
});


test('readable empty storage is not yet a disk save', () => {
 const p = createProgress({storage:memory()});
 assert.equal(p.getStorageStatus().disk,'empty');
 p.setPreferredLand(2);
 assert.equal(p.getStorageStatus().disk,'primary');
});

test('two damaged slots stay untouched by progress, then explicit valid import can recover them', () => {
 const store=memory(),old=afterOneWin(),original=old.exportSave();
 store.setItem(DEFAULT_KEY,'{坏主档');store.setItem(backupKey,'{坏备份');
 const p=createProgress({storage:store});
 assert.equal(p.getStorageStatus().code,'corrupt-save');
 assert.equal(p.getStorageStatus().disk,'damaged');
 assert.equal(p.settleRun(won('volatile')).persistent,false);
 assert.equal(p.getStorageStatus().sessionChanges,true);
 assert.equal(p.purchase(AIR).persistent,false);
 assert.equal(store.getItem(DEFAULT_KEY),'{坏主档');
 assert.equal(store.getItem(backupKey),'{坏备份');
 assert.equal(p.importSave(original).persistent,true);
 assert.equal(p.getState().stats.wins,2);
 assert.equal(createProgress({storage:store}).getState().owned[0],AIR);
});

test('changes only to the backup are checked before mutation, preserving future-format bytes', () => {
 const storage=memory(),p=afterOneWin(storage);
 const before=storage.getItem(DEFAULT_KEY);
 const future=alter(before,o=>o.version=3050);
 storage.setItem(backupKey,future);
 assert.equal(p.purchase(AIR).persistent,false);
 assert.equal(storage.getItem(backupKey),future);
 assert.equal(storage.getItem(DEFAULT_KEY),before);
 assert.equal(p.getStorageStatus().code,'unsupported-version');
});

test('transient failed storage reads pause writes and checked recovery is allowed after access returns', () => {
 const storage=memory(),p=afterOneWin(storage),get=storage.getItem;
 let fail=true;storage.getItem=k=>{if(fail)throw Error('denied read');return get.call(storage,k)};
 assert.equal(p.purchase(AIR).persistent,false);
 assert.equal(p.getStorageStatus().code,'storage-unavailable');
 fail=false;
 assert.equal(p.equip('air-A',AIR).persistent,true);
 assert.equal(createProgress({storage}).getState().equipped['air-A'],AIR);
});


test('Explicit portable backup rereads a stale but valid same-storage game page without mutating either slot', () => {
  const storage = memory(), stale = createProgress({storage, requireHunt:true}), other = createProgress({storage, requireHunt:true});
  const targetId = other.beginHunt({id:'later-actual-round'}).targetId;
  assert.equal(other.settleRun({...won('later-actual-round','sea-recovery',51300),targetId,locationId:'sea:polar-open'}).reward,100);
  assert.equal(other.purchase(MOTO).ok,true);
  assert.equal(other.equip('road-moto',MOTO).ok,true);
  assert.equal(other.setPreferredLand(2).ok,true);
  assert.equal(stale.getState().stats.runs,0);
  const before = [...storage.map], file = stale.exportSave();
  assert.deepEqual([...storage.map],before);
  assert.deepEqual(JSON.parse(file),JSON.parse(other.exportSave()));
  assert.deepEqual(stale.getState().collection,other.getState().collection);
  assert.equal(stale.getState().balance,30);
  const restored = createProgress({storage:null,requireHunt:true});
  assert.equal(restored.importSave(file).ok,true);
  assert.equal(restored.importSave(file).ok,true);
  assert.equal(restored.getState().stats.runs,1);
  assert.equal(restored.getState().collection.discovered,1);
  assert.equal(restored.settleRun(won('later-actual-round','sea-recovery',51300)).reward,0);
});
test('Explicit backup preserves both a volatile page result and newer compatible saved results without writing either slot', () => {
  const storage = memory(), a = createProgress({storage}), other = createProgress({storage});
  const set = storage.setItem;
  storage.setItem = () => {throw new Error('quota');};
  assert.equal(a.settleRun(won('volatile-page')).persistent,false);
  storage.setItem = set;
  assert.equal(other.settleRun(won('saved-other')).persistent,true);
  const before = [...storage.map],doc = JSON.parse(a.exportSave());
  assert.deepEqual(doc.runs.map(r=>r.id),['volatile-page','saved-other']);
  assert.equal(a.getState().balance,200);
  assert.equal(a.getStorageStatus().persistent,false);
  assert.deepEqual([...storage.map],before);
});
test('Explicit backup reports conflicting same-id receipts and preserves both page and external bytes', () => {
  const storage = memory(), a = afterOneWin(storage), conflict = createProgress({storage:null});
  conflict.settleRun(lost('round-1'));
  const raw=conflict.exportSave();
  storage.setItem(DEFAULT_KEY,raw);storage.setItem(backupKey,raw);
  const before=[...storage.map],doc=JSON.parse(a.exportSave());
  assert.equal(doc.runs.length,1);assert.equal(doc.runs[0].outcome,'won');
  assert.equal(a.getStorageStatus().code,'external-save-conflict');
  assert.equal(a.getStorageStatus().persistent,false);
  assert.deepEqual([...storage.map],before);
});
test('Explicit backup remains available on denied reads, damaged or future slots, without writing those slots', () => {
  for(const problem of ['storage-unavailable','corrupt-save','unsupported-version']){
    const storage=memory(),a=afterOneWin(storage);
    const raw=a.exportSave();
    if(problem==='corrupt-save'){storage.setItem(DEFAULT_KEY,'{bad primary');storage.setItem(backupKey,'{bad backup');}
    if(problem==='unsupported-version')storage.setItem(backupKey,alter(raw,o=>{o.version=3456}));
    if(problem==='storage-unavailable')storage.getItem=()=>{throw new Error('denied');};
    const before=[...storage.map];
    assert.equal(a.exportSave(),raw);
    assert.equal(a.getStorageStatus().code,problem);
    assert.equal(a.getStorageStatus().persistent,false);
    assert.deepEqual([...storage.map],before);
  }
});
