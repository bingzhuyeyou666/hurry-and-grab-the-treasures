/* Configurable physical keyboard bindings, independent from game state/storage. */
export const DEFAULT_BINDINGS = Object.freeze({
  gas:'KeyW', brake:'KeyS', left:'KeyA', right:'KeyD', up:'ArrowUp', down:'ArrowDown',
  action:'KeyF', interact:'KeyE', select:'KeyQ', reverse:'KeyX', jam:'KeyJ', use:'KeyG',
  weather:'KeyT', pause:'KeyP', resetHold:'KeyR', help:'KeyH', skip:'KeyK'
});
export const ACTION_LABELS = Object.freeze({
  gas:'加速', brake:'减速／倒车', left:'向左', right:'向右', up:'飞机抬升', down:'飞机下降',
  action:'游戏脉冲', interact:'换乘／重启载具', select:'预选岔路', reverse:'掉头', jam:'陆地干扰／海上减速信标',
  use:'使用道具', weather:'切换天气', pause:'暂停／继续', resetHold:'安全脱困／重试',
  help:'操作指南', skip:'跳过换乘动画'
});
export const VERSION=1;
export const STORAGE_KEY='archipelago.keyboard';
const KIND='archipelago.keyboard';
const MAX_CHARS=12*1024;
const ACTIONS=Object.keys(DEFAULT_BINDINGS);
const RESERVED=new Set([
  'Escape','Tab','Enter','NumpadEnter','Space','ArrowLeft','ArrowRight',
  'Digit1','Digit2','Digit3','Digit4'
]);
const NAMED=Object.freeze({
  Escape:'Esc',Tab:'Tab',Enter:'回车',NumpadEnter:'数字区回车',Space:'空格',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
  Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',
  Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backquote:'\x60',
  IntlBackslash:'ISO \\',IntlRo:'IntlRo',IntlYen:'¥',
  NumpadDecimal:'数字区 .',NumpadAdd:'数字区 +',NumpadSubtract:'数字区 -',
  NumpadMultiply:'数字区 ×',NumpadDivide:'数字区 ÷',NumpadEqual:'数字区 ='
});
const MODIFIERS=new Set(['ControlLeft','ControlRight','MetaLeft','MetaRight','AltLeft','AltRight','ShiftLeft','ShiftRight','Fn']);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o??{},k);
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const keysOk=(o,allowed,required=allowed)=>object(o)&&Object.keys(o).every(k=>allowed.includes(k))&&required.every(k=>has(o,k));
const validAction=a=>typeof a==='string'&&has(DEFAULT_BINDINGS,a);
const validCode=c=>typeof c==='string'&& !RESERVED.has(c) && (
  /^Key[A-Z]$/.test(c)&&c.length===4 || /^Digit[056789]$/.test(c)&&c.length===6 ||
  /^Numpad[0-9]$/.test(c)&&c.length===7 || (has(NAMED,c) && c!=='Escape')
);
const namedKeyMap=/^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|IntlBackslash|IntlRo|IntlYen|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote)$/;
const printableGlyph=s=>typeof s==='string'&&Array.from(s).length===1&&!/[\p{C}\p{Z}]/u.test(s);
function glyph(code, value){
  if(typeof code!=='string'||!namedKeyMap.test(code)||!printableGlyph(value))return null;
  const label=/^[a-z]$/.test(value)?value.toUpperCase():value;
  return code.startsWith('Numpad')?'数字区 '+label:label;
}
export function formatCode(code,{key,layout}={}){
  if(typeof code!=='string'||!code)return '未设置';
  let mapped;
  try{mapped=layout?.get?.(code);}catch(_){}
  const display=glyph(code,mapped)||glyph(code,key);
  if(display)return display;
  if(NAMED[code]&&has(NAMED,code))return NAMED[code];
  if(/^Key[A-Z]$/.test(code)&&code.length===4)return code.slice(3);
  if(/^Digit[0-9]$/.test(code)&&code.length===6)return code.slice(5);
  if(/^Numpad[0-9]$/.test(code)&&code.length===7)return '数字区 '+code.slice(6);
  return '未识别键';
}
function isBrowserCombination(event) {
  if(!event)return false;
  if(event.ctrlKey||event.metaKey||event.altKey)return true;
  try{return !!event.getModifierState?.('AltGraph');}catch(_){return false;}
}
function isEditableTarget(target){
  try {
    return !!(target?.isContentEditable||target?.closest?.('input,select,textarea,option,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'));
  }catch(_){return false;}
}
function hasNativeControl(event) {
  const target=event?.target;
  if(!target||typeof target.closest!=='function')return false;
  try{
    if(isEditableTarget(target))return true;
    if(['Enter','NumpadEnter','Space'].includes(event.code)){
      return !!target.closest('button,a[href],summary,[role="button"],[role="checkbox"],[role="radio"],[role="switch"],[role="menuitem"],[role="tab"]');
    }
  }catch(_){}
  return false;
}
function isInputMethod(event){
  return !!(event?.isComposing||event?.key==='Process'||event?.key==='Dead'||event?.keyCode===229);
}
const plainKeys=()=>({kind:KIND,version:VERSION,bindings:{...DEFAULT_BINDINGS},labels:{}});
function decode(raw){
  if(typeof raw!=='string'||raw.length>MAX_CHARS||!raw.trim())return {code:'invalid-config'};
  let d;
  try{d=JSON.parse(raw);}catch(_){return {code:'invalid-json'};}
  if(!object(d)||d.kind!==KIND)return {code:'invalid-config'};
  if(d.version!==0&&d.version!==VERSION)return {code:'unsupported-version'};
  const recognized=d.version===0?['kind','version','bindings']:['kind','version','bindings','labels'];
  if(!keysOk(d,recognized,['kind','version','bindings'])||!keysOk(d.bindings,ACTIONS,[])||
    (has(d,'labels')&&!keysOk(d.labels,ACTIONS,[])))return {code:'invalid-config'};
  const state=plainKeys();
  Object.assign(state.bindings,d.bindings);
  const used=new Set();
  for(const action of ACTIONS){
    const code=state.bindings[action];
    if(!validCode(code)||used.has(code))return {code:used.has(code)?'duplicate-binding':'invalid-config'};
    used.add(code);
    if(has(d.labels,action)){
      if(!glyph(code,d.labels[action]))return {code:'invalid-config'};
      state.labels[action]=d.labels[action];
    }
  }
  return {code:d.version===0?'legacy':'ready',state};
}
function candidate(event){
  if(isBrowserCombination(event)||isInputMethod(event)||event?.defaultPrevented)return {code:'modifier'};
  if(event?.shiftKey)return {code:'modifier'};
  if(event?.repeat)return {code:'repeated'};
  if(RESERVED.has(event?.code))return {code:'reserved',keyCode:event.code};
  if(!validCode(event?.code))return {code:'invalid-key'};
  return {code:'accepted',keyCode:event.code,label:glyph(event.code,event.key)?event.key:undefined};
}
// The scoped editor uses exactly the global keyboard rules and does not
// synthesize DOM input or consume browser/native controls differently.
export function resolveBindingEvent(event,lookup){
  if(!event||event.defaultPrevented||isBrowserCombination(event)||isInputMethod(event)||hasNativeControl(event))return null;
  return lookup(event.code);
}
export const isBindingCode=validCode;
export const bindingCandidate=candidate;
export function captureBindingEvent(e,action,bind){
  const early=(code,handled=false,close=false)=>({ok:false,code,action,keyCode:e?.code??null,handled,close});
  if(!e||isBrowserCombination(e)||isInputMethod(e)||e.defaultPrevented)return early('pass');
  if(e.code==='Tab'||e.key==='Tab')return early('navigate',false,true);
  if(e.code==='Escape'||e.key==='Escape')return early('cancelled',true,true);
  if(isEditableTarget(e.target))return early('native-control',false,true);
  if(MODIFIERS.has(e.code)||e.shiftKey)return early('pass');
  if(!validCode(e.code)&&!RESERVED.has(e.code))return early('invalid-key');
  const bound=bind();
  return {...bound,handled:true,close:bound.ok};
}
export function createBindings(opts={}){
  let state=plainKeys(),storage=null,known=null,disk='unknown',status='ready',persistent=false;
  try {storage=has(opts,'storage')?opts.storage:globalThis.localStorage;}
  catch(_){status='storage-unavailable';}
  const mapKey=typeof opts.key==='string'&&opts.key.trim()?opts.key:STORAGE_KEY;
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function'){
    storage=null;
    if(status==='ready')status='storage-disabled';
  }
  if(storage)try{
    known=storage.getItem(mapKey);
    if(known===null){disk='empty';persistent=true;}
    else{
      const read=decode(known);
      if(read.state){state=read.state;disk=read.code==='legacy'?'legacy':'current';status=read.code;persistent=true;}
      else{disk=read.code==='unsupported-version'?'future':'invalid';status=read.code;}
    }
  }catch(_){disk='unknown';status='storage-unavailable';}
  const storageStatus=()=>({persistent,code:status,disk});
  const snapshot=()=>({version:VERSION,bindings:{...state.bindings},labels:{...state.labels}});
  function result(ok,code,extra={}){
    return {ok,code,persistent,state:snapshot(),...extra};
  }
  function persist(explicit=false){
    persistent=false;
    if(!storage||disk==='future'||disk==='invalid'&&!explicit)return;
    try{
      if(storage.getItem(mapKey)!==known){status='storage-conflict';return;}
      const next=JSON.stringify(state);
      if(known!==next)storage.setItem(mapKey,next);
      known=next;disk='current';status='ready';persistent=true;
    }catch(_){status='write-failed';}
  }
  function code(action){return validAction(action)?state.bindings[action]:null;}
  function label(action,{layout}={}){
    const c=code(action);
    return formatCode(c,{key:validAction(action)?state.labels[action]:undefined,layout});
  }
  function actionFor(physical) {
    if(physical==='Space')return 'interact';
    if(!validCode(physical))return null;
    return ACTIONS.find(action=>state.bindings[action]===physical)||null;
  }
  function resolve(event){return resolveBindingEvent(event,actionFor);}
  function match(event,action){return validAction(action)&&resolve(event)===action;}
  function bind(action,eventOrCode,check){
    if(!validAction(action))return result(false,'unknown-action',{action});
    const e=typeof eventOrCode==='string'?{code:eventOrCode}:eventOrCode;
    const found=candidate(e);
    const keyCode=found.keyCode??null;
    if(found.code!=='accepted')return result(false,found.code,{action,keyCode});
    const conflict=actionFor(keyCode);
    if(conflict&&conflict!==action)return result(false,'conflict',{action,keyCode,conflict,with:conflict});
    if(state.bindings[action]===keyCode&&(!found.label||found.label===state.labels[action])){
      if(!persistent&&disk!=='invalid'&&disk!=='future')persist();
      return result(true,'unchanged',{action,keyCode});
    }
    const vehicleConflicts=check?.({...state.bindings,[action]:keyCode});
    if(vehicleConflicts?.length)return result(false,'vehicle-conflict',{action,keyCode,vehicleConflicts});
    state.bindings[action]=keyCode;
    if(found.label)state.labels[action]=found.label;
    else delete state.labels[action];
    persist();
    return result(true,'bound',{action,keyCode});
  }
  function reset(check){
    const next=plainKeys(),vehicleConflicts=check?.({...next.bindings});
    if(vehicleConflicts?.length)return result(false,'vehicle-conflict',{vehicleConflicts});
    state=next;
    persist(true);
    return result(true,'reset');
  }
  function importConfig(text){
    const found=decode(text);
    if(!found.state)return result(false,found.code);
    state=found.state;
    persist(true);
    return result(true,found.code==='legacy'?'imported-legacy':'imported');
  }
  function capture(event,action,check){
    const e=event;
    const early=(code,handled=false,close=false)=>({...result(false,code,{action,keyCode:e?.code??null}),handled,close});
    if(!e||isBrowserCombination(e)||isInputMethod(e)||e.defaultPrevented)return early('pass');
    if(e.code==='Tab'||e.key==='Tab')return early('navigate',false,true);
    if(e.code==='Escape'||e.key==='Escape')return early('cancelled',true,true);
    if(isEditableTarget(e.target))return early('native-control',false,true);
    if(MODIFIERS.has(e.code)||e.shiftKey)return early('pass');
    // Unsupported normal keys are rejected as an assignment, not hijacked from the browser.
    if(!validCode(e.code)&&!RESERVED.has(e.code))return early('invalid-key');
    const bound=bind(action,e,check);
    return {...bound,handled:true,close:bound.ok};
  }
  return {snapshot,code,label,actionFor,resolve,match,bind,reset,capture,storageStatus,importConfig,
    exportConfig:()=>JSON.stringify(state,null,2)};
}

