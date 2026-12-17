import test from 'node:test';
import assert from 'node:assert/strict';
import {createBindings,DEFAULT_BINDINGS,ACTION_LABELS,formatCode,STORAGE_KEY} from './keybinds.mjs';
const kind='archipelago.keyboard';
const ev=(code,fields={})=>({code,...fields});
const mem=(items={})=>{
  const store=new Map(Object.entries(items));
  return {store,getItem(k){return this.store.get(k)??null},setItem(k,v){this.store.set(k,String(v))}};
};
const data=(fields={})=>JSON.stringify({kind,version:1,bindings:{},...fields});
const fresh=()=>createBindings({storage:null});

test('all reviewed controls use unique defaults; fixed Space, Escape, menu keys and captions are stable',()=>{
 const a=fresh(), defaults=a.snapshot();
 assert.deepEqual(defaults.bindings,DEFAULT_BINDINGS);
 assert.deepEqual(Object.keys(defaults.bindings),Object.keys(ACTION_LABELS));
 assert.equal(new Set(Object.values(defaults.bindings)).size,Object.keys(ACTION_LABELS).length);
 assert.equal(a.actionFor('Space'),'interact');
 assert.equal(a.actionFor('KeyE'),'interact');
 for(const c of ['Escape','Enter','NumpadEnter','Tab','Digit1','Digit2','Digit3','Digit4','ArrowLeft','ArrowRight'])assert.equal(a.actionFor(c),null,c);
 assert.equal(formatCode('Space'),'空格'); assert.equal(a.label('up'),'↑');
 assert.equal(a.code('missing'),null);
});
test('browser chords and IME bypass; gameplay uses physical event.code, not layout glyph',()=>{
 const a=fresh();
 assert.equal(a.resolve(ev('KeyW',{key:'z'})),'gas');
 assert.equal(a.match(ev('KeyW',{key:'z'}),'gas'),true);
 assert.equal(a.match(ev('KeyA',{key:'w'}),'gas'),false);
 for(const more of [{ctrlKey:true},{altKey:true},{metaKey:true},{getModifierState:k=>k==='AltGraph'},
  {isComposing:true},{key:'Process'},{key:'Dead'},{keyCode:229},{defaultPrevented:true}]){
   assert.equal(a.resolve(ev('KeyW',more)),null);
   const captured=a.capture(ev('KeyZ',more),'gas');assert.equal(captured.handled,false);assert.equal(captured.close,false);
 }
});
test('capture cancels or releases keyboard navigation; conflicts stay open and no key is stolen',()=>{
 const a=fresh();
 for(const shiftKey of [false,true]){
   const tab=a.capture(ev('Tab',{key:'Tab',shiftKey}),'gas');
   assert.equal(tab.code,'navigate');assert.equal(tab.handled,false);assert.equal(tab.close,true);
 }
 const cancel=a.capture(ev('Escape'),'gas');assert.equal(cancel.handled,true);assert.equal(cancel.close,true);
 assert.equal(cancel.ok,false);
 const fallback=a.capture(ev('KeyE'),'gas');
 assert.equal(fallback.ok,false);assert.equal(fallback.code,'conflict');assert.equal(fallback.with,'interact');
 assert.equal(fallback.conflict,'interact');assert.equal(fallback.handled,true);assert.equal(fallback.close,false);
 const repeat=a.capture(ev('KeyZ',{repeat:true}),'gas');
 assert.equal(repeat.code,'repeated'); assert.equal(repeat.handled,true); assert.equal(repeat.close,false);
 assert.equal(a.code('gas'),'KeyW');
});
test('never assigns reserved activation, menu, browser function or native editing keys',()=>{
 const a=fresh();
 for(const code of ['Enter','Escape','Tab','Space','ArrowLeft','ArrowRight','NumpadEnter','Digit1','Digit4','F5','F11','F12','Backspace','Delete','ControlLeft','KeyU\n','Unidentified','__proto__']){
   assert.equal(a.bind('gas',code).ok,false,code);
 }
 assert.equal(a.bind('gas','Digit0').ok,true);
 assert.equal(a.bind('gas','Numpad0').ok,true);
 assert.equal(a.bind('gas','Comma').ok,true);
 assert.equal(a.bind('gas','NumpadSubtract').ok,true);
 assert.equal(a.bind('gas','IntlBackslash').ok,true);
 assert.equal(a.capture(ev('F5'),'gas').handled,false);
 assert.equal(a.bind('unknown','KeyZ').code,'unknown-action');
});
test('native buttons receive Space/Enter, controls and contenteditables receive typed characters',()=>{
 const a=fresh();
 const button={closest:s=>s.startsWith('button')?{}:null};
 const entry={closest:s=>s.startsWith('input')?{}:null};
 assert.equal(a.resolve(ev('Space',{target:button})),null);
 assert.equal(a.resolve(ev('KeyW',{target:entry})),null);
 const capture=a.capture(ev('KeyZ',{target:entry}),'gas');
 assert.equal(capture.code,'native-control');assert.equal(capture.handled,false);assert.equal(capture.close,true);
 assert.equal(a.resolve(ev('KeyW',{target:button})),'gas');
});
test('observed localized glyph is kept, optional active layout map may override, bad glyphs fall back',()=>{
 const a=fresh();
 a.bind('gas',ev('KeyZ',{key:'w'})); assert.equal(a.code('gas'),'KeyZ');
 assert.equal(a.label('gas'),'W');assert.equal(a.resolve(ev('KeyZ',{key:'ф'})),'gas');
 assert.equal(a.label('gas',{layout:new Map([['KeyZ','ц']])}),'ц');
 a.bind('gas',ev('KeyU',{key:'é'})); assert.equal(a.label('gas'),'é');
 a.bind('gas',ev('KeyM',{key:'\u202e'})); assert.equal(a.label('gas'),'M');
 assert.equal(formatCode('Numpad4',{key:'4'}),'数字区 4');
 const read=a.snapshot();read.bindings.gas='KeyP';assert.equal(a.code('gas'),'KeyM');
});
test('successful remap reloads, default reset restores all keys; no writes to old game and settings',()=>{
 const storage=mem({'archipelago.progress':'archive','archipelago.comfort.v1':'comfort'});
 const a=createBindings({storage});
 assert.equal(a.storageStatus().disk,'empty');
 a.bind('gas',ev('KeyZ',{key:'w'}));assert.equal(a.bind('brake','KeyZ').code,'conflict');
 assert.equal(a.code('brake'),'KeyS');
 const bytes=storage.getItem(STORAGE_KEY);
 let b=createBindings({storage});
 assert.equal(b.label('gas'),'W');
 assert.equal(b.code('gas'),'KeyZ');assert.ok(b.storageStatus().persistent);
 assert.equal(storage.getItem(STORAGE_KEY),bytes);
 assert.deepEqual(b.reset().state.bindings,DEFAULT_BINDINGS);
 b=createBindings({storage});
 assert.equal(b.code('gas'),'KeyW');assert.equal(b.label('gas'),'W');
 assert.equal(storage.getItem('archipelago.progress'),'archive');
 assert.equal(storage.getItem('archipelago.comfort.v1'),'comfort');
});
test('legacy version migrates into canonical current config only when deliberately edited/imported',()=>{
 const v0=data({version:0,bindings:{gas:'KeyZ'}}),s=mem({[STORAGE_KEY]:v0}),a=createBindings({storage:s});
 assert.equal(a.storageStatus().code,'legacy');
 assert.equal(a.code('gas'),'KeyZ');assert.equal(a.code('down'),'ArrowDown');
 assert.equal(s.getItem(STORAGE_KEY),v0);
 a.bind('gas','KeyU');
 assert.equal(JSON.parse(s.getItem(STORAGE_KEY)).version,1);
 assert.equal(a.importConfig(v0).code,'imported-legacy');
 assert.equal(a.code('gas'),'KeyZ');assert.equal(a.snapshot().version,1);
});
test('bad local file survives ordinary remap; explicitly reset can recover defaults in original format',()=>{
 for(const bad of ['{broken',data({bindings:{gas:'KeyS'}}),data({bindings:{gas:'Backspace'}}),data({labels:{gas:'\u202e'}})]){
   const s=mem({[STORAGE_KEY]:bad}),a=createBindings({storage:s});
   assert.equal(a.storageStatus().disk,'invalid');
   assert.equal(a.code('gas'),'KeyW');
   const r=a.bind('gas','KeyZ');assert.ok(r.ok);assert.equal(r.persistent,false);
   assert.equal(s.getItem(STORAGE_KEY),bad);
   assert.equal(a.reset().persistent,true);
   assert.equal(createBindings({storage:s}).code('gas'),'KeyW');
 }
});
test('future disk version remains byte-identical even when setting/resetting/importing session values',()=>{
 const payload=data({version:9});
 const s=mem({[STORAGE_KEY]:payload}),a=createBindings({storage:s});
 assert.equal(a.storageStatus().disk,'future');assert.equal(a.storageStatus().code,'unsupported-version');
 assert.equal(a.bind('gas','KeyZ').persistent,false);
 assert.equal(a.reset().persistent,false);
 assert.ok(a.importConfig(data({bindings:{gas:'KeyZ'}})).ok);
 assert.equal(s.getItem(STORAGE_KEY),payload);
});
test('bad imports and conflicts do not touch valid config or its current in-memory values',()=>{
 const s=mem(),a=createBindings({storage:s});
 a.bind('gas','KeyZ');
 const prev=s.getItem(STORAGE_KEY),copy=a.exportConfig();
 for(const bad of ['x'.repeat(13000),'{"__proto__":{}}', data({bindings:{gas:'KeyS'}}),
   data({bindings:{gas:'KeyZ',brake:'KeyZ'}}),data({labels:{gas:'<img>'}}),
   data({version:2}),data({bindings:{madeup:'KeyU'}}),data({kind:'archipelago-pursuit.progress'})]){
   assert.equal(a.importConfig(bad).ok,false,bad.slice(0,80));
   assert.equal(s.getItem(STORAGE_KEY),prev);
   assert.equal(a.exportConfig(),copy);
 }
});
test('blocked write/read and stale-tab protection keep session usable without rewriting another save',()=>{
 let s=mem();
 const real=s.setItem;s.setItem=()=>{throw new Error('quota')};
 let a=createBindings({storage:s});
 assert.equal(a.bind('gas','KeyZ').persistent,false);assert.equal(a.storageStatus().code,'write-failed');
 assert.equal(a.code('gas'),'KeyZ');assert.equal(s.getItem(STORAGE_KEY),null);
 assert.equal(fresh().importConfig(a.exportConfig()).state.bindings.gas,'KeyZ');
 s.setItem=real;
 let holder=createBindings({storage:s});holder.bind('gas','KeyM');
 assert.equal(a.bind('gas','KeyU').persistent,false);assert.equal(a.storageStatus().code,'storage-conflict');
 assert.equal(createBindings({storage:s}).code('gas'),'KeyM');
 a=createBindings({storage:{getItem(){throw new Error('private')},setItem(){throw new Error('private')}}});
 assert.equal(a.storageStatus().code,'storage-unavailable');assert.equal(a.code('gas'),'KeyW');
 assert.equal(a.bind('gas','KeyZ').persistent,false);assert.equal(a.code('gas'),'KeyZ');
});

