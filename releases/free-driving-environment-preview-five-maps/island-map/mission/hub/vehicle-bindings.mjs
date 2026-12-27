import {formatCode,isBindingCode,bindingCandidate,captureBindingEvent,resolveBindingEvent} from './keybinds.mjs';

const DRIVE=Object.freeze(['gas','brake','left','right']);
export const VEHICLE_BINDINGS=Object.freeze({
 flight:Object.freeze({label:'飞机',actions:Object.freeze([...DRIVE,'up','down'])}),
 pickup:Object.freeze({label:'皮卡',actions:DRIVE}),
 bike:Object.freeze({label:'摩托',actions:Object.freeze([...DRIVE,'reverse'])}),
 atv:Object.freeze({label:'全地形车（ATV）',actions:DRIVE}),
 boat:Object.freeze({label:'摩托艇',actions:DRIVE})
});
export const VEHICLE_KEYS_STORAGE='archipelago.keyboard.vehicles';
const OLD_FLIGHT_STORAGE='archipelago.keyboard.air-pedals';
const VERSION=2,LEGACY_VERSION=1,record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const owns=(o,k)=>Object.hasOwn(o,k);
const exact=(o,names)=>record(o)&&Object.keys(o).every(k=>names.includes(k));
const actions=id=>owns(VEHICLE_BINDINGS,id)?VEHICLE_BINDINGS[id].actions:[];
const protectedKeys=new Set(['KeyC','KeyV']); // Existing view shortcut fallbacks.
const motion=new Set([...DRIVE,'up','down']);
// Only the aircraft has a vertical movement command. All other known
// vehicle seats can use that physical key for their own driving action.
// Common/menu scope and every genuinely shared command stay reserved.
const nonFlightSeats=new Set(['pickup','bike','atv','boat']);
const activeCommon=(profile,a)=>!nonFlightSeats.has(profile)||a!=='up'&&a!=='down';
const blank=()=>({kind:VEHICLE_KEYS_STORAGE,version:LEGACY_VERSION,profiles:{}});
const validEntry=e=>exact(e,['code','label'])&&isBindingCode(e.code)&&!protectedKeys.has(e.code)&&
 (!owns(e,'label')||typeof e.label==='string'&&Array.from(e.label).length===1&&!/[\p{C}\p{Z}]/u.test(e.label));
function cleanProfile(profile,config){
 if(!actions(profile).length||!record(config))return null;
 const entries=Object.entries(config),seen=new Set();
 for(const [action,e] of entries){
  if(!actions(profile).includes(action)||!validEntry(e)||seen.has(e.code))return null;
  seen.add(e.code);
 }
 return Object.fromEntries(entries.map(([a,e])=>[a,{...e}]));
}
function parse(text){
 if(typeof text!=='string'||!text||text.length>8192)return {disk:'invalid'};
 let d;try{d=JSON.parse(text);}catch{return {disk:'invalid'};}
 if(!record(d)||d.kind!==VEHICLE_KEYS_STORAGE)return {disk:'invalid'};
 if(Number.isSafeInteger(d.version)&&d.version>VERSION)return {disk:'future'};
 if(!exact(d,['kind','version','profiles'])||![LEGACY_VERSION,VERSION].includes(d.version)||!record(d.profiles))return {disk:'invalid'};
 const out=blank();out.version=d.version;
 for(const [id,value] of Object.entries(d.profiles)){
  const config=cleanProfile(id,value);if(!config||d.version===LEGACY_VERSION&&owns(config,'reverse'))return {disk:'invalid'};
  if(Object.keys(config).length)out.profiles[id]=config;
 }
 return {disk:'current',state:out};
}
function readOldFlight(text){
 if(typeof text!=='string'||!text||text.length>2048)return null;
 let d;try{d=JSON.parse(text);}catch{return null;}
 if(!exact(d,['kind','version','enabled','bindings'])||d.kind!==OLD_FLIGHT_STORAGE||d.version!==1||d.enabled!==true||!record(d.bindings)||
    Object.keys(d.bindings).some(a=>a!=='gas'&&a!=='brake'))return null;
 const accepted=cleanProfile('flight',d.bindings);
 return accepted&&Object.keys(accepted).length?accepted:null;
}

export function createVehicleBindings(global,opts={}){
 let disk='unavailable',persistent=false,problem='',known=null,state=blank(),storage;
 let effective=new Map;
 try{storage=owns(opts,'storage')?opts.storage:globalThis.localStorage;}catch{}
 if(storage)try{
  known=storage.getItem(VEHICLE_KEYS_STORAGE);
  if(known===null){
   disk='empty';persistent=true;
   const old=readOldFlight(storage.getItem(OLD_FLIGHT_STORAGE));
   if(old){state.profiles.flight=old;disk='legacy-pedals';}
  }else{
   const next=parse(known);disk=next.disk;
   if(next.state){state=next.state;persistent=true;}
  }
 }catch{disk='unavailable';storage=null;}
 const config=id=>owns(state.profiles,id)?state.profiles[id]:{};
 function clash(profile,entries=config(profile),common=global.snapshot().bindings){
  const mapped=new Map;
  for(const [a,key] of Object.entries(common)){
   if(!activeCommon(profile,a))continue;
   const e=entries[a],physical=e?.code??key;
   if(mapped.has(physical)){
    const previous=mapped.get(physical);
    return {action:e?a:previous,with:e?previous:a,code:physical};
   }
   mapped.set(physical,a);
  }
  return null;
 }
 function refresh(){
  effective=new Map;
  for(const id of Object.keys(state.profiles)){const c=config(id);if(Object.keys(c).length&&!clash(id,c))effective.set(id,c);}
 }
 refresh();
 const activeConfig=id=>effective.get(id)??null;
 const code=(id,a)=>activeConfig(id)?.[a]?.code??global.code(a);
 function label(id,a){const e=activeConfig(id)?.[a];return e?formatCode(e.code,{key:e.label}):global.label(a);}
 function actionFor(id,key){
  const c=activeConfig(id);
  if(c)for(const [a,e] of Object.entries(c))if(e.code===key)return a;
  const a=global.actionFor(key);
  if(!activeCommon(id,a))return null;
  return c?.[a]&&c[a].code!==key?null:a;
 }
 // Report only newly disabled profiles. Existing legacy conflicts remain
 // readable and can still be fixed without erasing the other saved keys.
 function commonConflicts(next){
  const before=global.snapshot().bindings,out=[];
  for(const id of Object.keys(VEHICLE_BINDINGS)){
   const entries=config(id);
   if(!Object.keys(entries).length||clash(id,entries,before))continue;
   const conflict=clash(id,entries,next);
   if(conflict)out.push({id,...conflict});
  }
  return out;
 }
 function resolve(id,e){return resolveBindingEvent(e,key=>actionFor(id,key));}
 function persist(allowInvalid=false){
  persistent=false;problem='';
  if(!storage||disk==='future'||disk==='invalid'&&!allowInvalid)return;
  try{
   if(storage.getItem(VEHICLE_KEYS_STORAGE)!==known){problem='storage-conflict';return;}
   // Only the new motorcycle-specific action needs schema v2. Existing
   // profiles remain readable by older builds until that option is chosen.
   // Never migrate an old saved record merely by opening the settings.
   state.version=owns(config('bike'),'reverse')?VERSION:LEGACY_VERSION;
   const next=JSON.stringify(state);
   if(next!==known)storage.setItem(VEHICLE_KEYS_STORAGE,next);
   known=next;disk='current';persistent=true;
  }catch{problem='write-failed';}
 }
 function info(id){
  const current=config(id);
  return {disk,persistent,problem,conflict:clash(id),saved:Object.keys(current),effective:!!activeConfig(id)};
 }
 function bind(id,a,e){
  if(!actions(id).includes(a))return {ok:false,code:'unknown-action'};
  const read=bindingCandidate(e);
  if(read.code!=='accepted')return {ok:false,code:read.code,keyCode:read.keyCode};
  if(protectedKeys.has(read.keyCode))return {ok:false,code:'camera-key',keyCode:read.keyCode};
  const entry={code:read.keyCode,...(read.label?{label:read.label}:{})};
  const next={...config(id),[a]:entry},conflict=clash(id,next);
  if(conflict)return {ok:false,code:'conflict',keyCode:read.keyCode,with:conflict.action===a?conflict.with:conflict.action};
  state.profiles[id]=next;persist();refresh();return {ok:true,code:'bound',keyCode:read.keyCode,persistent};
 }
 function capture(id,a,e){return captureBindingEvent(e,a,()=>bind(id,a,e));}
 function reset(id){
  if(!actions(id).length)return {ok:false,code:'unknown-profile'};
  delete state.profiles[id];persist();refresh();return {ok:true,code:'reset',persistent};
 }
 function sameMotion(a,b){return [...motion].every(k=>code(a,k)===code(b,k));}
 function discardSwitch(keys,previous,next){
  if(previous===next)return false;
  // Flight-only vertical keys never cross a flight/non-flight seat
  // boundary, even when the other inherited motion codes are identical.
  // The main host already ignores key-repeat events after this discard.
  if((previous==='flight')!==(next==='flight')){
   keys.delete(code('flight','up'));keys.delete(code('flight','down'));
  }
  // The motorcycle's stopped parking chord is its own command. Neither its
  // override nor the global X-equivalent may leak across that seat boundary.
  // The result still reports shared-motion differences, so bike-only
  // parking customization never discards an otherwise identical gas hold.
  if((previous==='bike')!==(next==='bike')){
   keys.delete(code('bike','reverse'));keys.delete(global.code('reverse'));
  }
  if(sameMotion(previous,next))return false;
  for(const key of keys)if(motion.has(actionFor(previous,key))||motion.has(actionFor(next,key)))keys.delete(key);
  return true;
 }
 return {code,label,actionFor,resolve,info,bind,capture,reset,refresh,sameMotion,discardSwitch,commonConflicts};
}
