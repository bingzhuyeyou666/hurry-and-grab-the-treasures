// Game controls only. An optional old profile keeps the exact existing input path.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const axis=x=>Number.isFinite(x)?clamp(x,-1,1):0;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export const FLIGHT_FEEL_KEY='archipelago.flight-feel.v1';
const isFlightBoostCode=k=>k==='Space'||!['KeyC','KeyV'].includes(k)&&/^(?:Key[A-Z]|Digit[056789]|Numpad[0-9]|Period|Comma|BracketLeft|BracketRight|Semicolon|Quote|Backslash|Minus|Equal|Slash)$/.test(k??'');
export const DEFAULT_FLIGHT_FEEL=Object.freeze({mode:'keyboard',vertical:1,horizontal:1,turn:1.35,invertY:false,autoLevel:false,followRoll:false});
// Explicit 100% mouse reference preserved for compatibility, deterministic
// game route replays and players who choose the former sensitivity.
// New ordinary settings and the reset/preset use the calmer recommendation.
export const DEFAULT_MOUSE_FLIGHT_FEEL=Object.freeze({...DEFAULT_FLIGHT_FEEL,mode:'mouse'});
export const RECOMMENDED_MOUSE_FLIGHT_FEEL=Object.freeze({...DEFAULT_MOUSE_FLIGHT_FEEL,vertical:.35,horizontal:.40});
export function normalizeFlightFeel(x={}){
 const sensitivity=(n)=>Number.isFinite(n)?Math.round(clamp(n,.05,2)*100)/100:1;
 return {mode:x?.mode==='mouse'?'mouse':x?.mode==='legacy'?'legacy':'keyboard',vertical:sensitivity(x?.vertical),horizontal:sensitivity(x?.horizontal),turn:Number.isFinite(x?.turn)?Math.round(clamp(x.turn,.75,1.8)*100)/100:1.35,invertY:x?.invertY===true,autoLevel:x?.autoLevel===true,followRoll:x?.followRoll===true,boost:isFlightBoostCode(x?.boost)?x.boost:'Space'};
}
// Only mouse input gains may follow a same-mode live settings edit. The
// attempt's mode, skill bindings, camera options and movement constants
// remain exactly its original snapshot; no queued cross-mode change.
export function withLiveFlightSensitivity(current,saved){
 if(!current||!saved||current.mode!==saved.mode||!['mouse','keyboard'].includes(current.mode))return null;
 const f=normalizeFlightFeel(saved);
 return {...current,vertical:f.vertical,horizontal:f.horizontal};
}
export function resolveFlightSpecials(base,stored={}){
 const entries=Object.fromEntries(Object.keys(base).filter(k=>k!=='interact').map(k=>[k,base[k]]));
 // The one deliberate override is Q route preference while actually in the
 // aircraft; explicit custom replacements of that action are still occupied.
 if(entries.select==='KeyQ')delete entries.select;
 const used=new Set(Object.values(entries).filter(Boolean));
 const choices=(defaultCode,custom,compatible)=>[custom,defaultCode,...['KeyZ','KeyU','KeyI','KeyO','KeyN','KeyM','Period','Comma','Digit5','Digit6','Digit7','Digit8','Digit9']].filter((k,i,a)=>typeof k==='string'&&a.indexOf(k)===i&&!used.has(k)&&(k==='Space'&&compatible||/^(?:Key[A-Z]|Digit[056789]|Numpad[0-9]|Period|Comma|BracketLeft|BracketRight|Semicolon|Quote|Backslash|Minus|Equal|Slash)$/.test(k)));
 const pick=(a,b,c)=>{const k=choices(a,b,c).find(x=>x!=='Space'||c);if(k)used.add(k);return k??null;};
 // A prior non-E/Q interaction, such as a user's U, stays their interaction.
 const interact=pick('KeyZ',base.interact!=='KeyE'&&base.interact!=='KeyQ'&&base.interact!=='Space'?base.interact:null,false);
 const rollLeft=pick('KeyQ',stored.rollLeft,false),rollRight=pick('KeyE',stored.rollRight,false);
 const boost=pick('Space',stored.boost,true);
 return {interact,rollLeft,rollRight,boost};
}
export function keyboardFlightAxes(input,airborne,dt){
 const mouse=airborne&&typeof input.readFlightPointer==='function'?input.readFlightPointer(dt):null;
 const primary=input.airMousePrimary===true||mouse?.mousePrimary===true;
 const rollHeld=!!(input.airRollLeft||input.airRollRight),explicitLift=!primary&&!!(input.climb||input.descend),pitchCaptured=mouse?.pitchCaptured===true;
 return {turn:primary?(-axis(mouse?.mouseSteer)||0):(+!!input.right)-(+!!input.left),turnScale:airborne&&Number.isFinite(input.airTurnScale)?clamp(input.airTurnScale,.75,1.8):1,
  lift:explicitLift?(+!!input.climb)-(+!!input.descend):pitchCaptured||primary?0:axis(mouse?.mouseLift),
  pitchCaptured,pitchAutoLevel:mouse?.pitchAutoLevel===true,pitchDelta:pitchCaptured&&Number.isFinite(mouse.pitchDelta)?mouse.pitchDelta:0,explicitLift,levelHeld:!primary&&!!(input.climb&&input.descend),
  roll:airborne&&!primary?(rollHeld?(+!!input.airRollRight)-(+!!input.airRollLeft):axis(mouse?.mouseRoll)*.24):0};
}
// Both old and new profiles use the existing map speed upper envelope;
// this multiplier only changes how the keyboard reaches a turn. Taxi laws remain stock.
export const keyboardTurnProfile=Object.freeze({rateScale:1.62,riseScale:1.75,reverseScale:1.41,releaseScale:1.22,rollLimit:.82});
export function keyboardBank(automatic,manual){
 const l=keyboardTurnProfile.rollLimit;
 return clamp(automatic+manual*l,-l,l);
}
export const HOLD_BOOST_ENERGY=Object.freeze({rise:.18,drain:1.12,taper:.35,fade:.50,cooldown:1.5,recharge:5.2});
export function createHeldFlightEnergy(profile){
 const c=HOLD_BOOST_ENERGY;
 let energy=1,age=0,extra=0,active=false,down=false,inhibit=false,cool=0,tail=0,tailFrom=0,normal=null,activations=0;
 function finish(){
  if(!active)return;
  active=false;cool=c.cooldown;tail=c.fade;tailFrom=extra;age=0;
 }
 function step(dt,{held=false,allowed=true,brake=false,normalSpeed,ground=false}={}){
  if(!Number.isFinite(dt)||dt<=0||dt>1/30)throw RangeError('Air boost needs the existing fixed update');
  normal=normalSpeed;
  if(ground){
   release();normal=normalSpeed;return 0;
  }
  if(!held){inhibit=false;if(active)finish();}
  if(!allowed||brake){
   if(held)inhibit=true;
   if(active)finish();
  }
  if(held&&!down&&!inhibit&&!active){
   if(allowed&&!brake&&cool<=1e-7&&energy>=.24){
    active=true;age=0;tail=0;activations++;
   }else{
    // An actual rejected depression is not queued through cooldown or
    // recharge. Keep the physical-release requirement visible and true,
    // just like a press held through exhaustion or ineligible flight.
    inhibit=true;
   }
  }
  down=held===true;
  if(active){
   age+=dt;
   energy=Math.max(0,energy-dt/c.drain);
   const sag=1-.68*smooth((age-c.taper)/(c.drain-c.taper));
   extra=profile.bonus*Math.min(smooth(age/c.rise),sag);
   if(energy<=1e-7){inhibit=down;finish();}
   return extra;
  }
  cool=Math.max(0,cool-dt);
  if(tail>0){tail=Math.max(0,tail-dt);extra=tailFrom*smooth(tail/c.fade);}
  else extra=0;
  if(cool<=1e-7)energy=Math.min(1,energy+dt/c.recharge);
  return extra;
 }
 function read(allowed=true){
  return {kind:'held',allowed,available:allowed&&cool<=1e-7&&!inhibit&&!down&&!active&&energy>=.24,mode:active?'active':cool>1e-7?'cooldown':energy<.999?'charge':'ready',energy,
   active:active?energy*c.drain:0,cooldown:cool,extra,activations,requireRelease:inhibit};
 }
 function clearPending(){
  if(active)finish();
  // The caller also drops the real held key. Same physical press cannot restart.
  inhibit=down;if(!inhibit)down=false;
 }
 function release(){energy=1;age=extra=cool=tail=tailFrom=0;normal=null;active=down=inhibit=false;activations=0;}
 return {step,read,normalSpeed:current=>normal??current,clearPending,release};
}

export function createFlightFeelStorage(storage,{mouseDefault=false}={}){
 let state=normalizeFlightFeel(mouseDefault?RECOMMENDED_MOUSE_FLIGHT_FEEL:DEFAULT_FLIGHT_FEEL),versionOk=true,known=null;
 try{
  known=storage?.getItem(FLIGHT_FEEL_KEY)??null;
  if(known!==null){
   const parsed=JSON.parse(known);
   if((parsed?.version===1||parsed?.version===2)&&parsed?.feel&&typeof parsed.feel==='object'){
    // A v1 profile predates the requested full-mouse default. Migrate only
    // the control mode and the new requested up/hold defaults; preserve
    // the previous sensitivity, turn strength and skill/view preferences.
    // Explicit choices subsequently saved in v2 remain chosen.
    state=normalizeFlightFeel(mouseDefault&&parsed.version===1?{...parsed.feel,mode:'mouse',invertY:false,autoLevel:false}:parsed.feel);
   }
   else versionOk=false;
  }
 }catch{versionOk=false;}
 return {read:()=>({...state}),save:(config,reset=false)=>{
  state=normalizeFlightFeel(config);
  if(!storage||!versionOk&&!reset)return false;
  try{
   if(storage.getItem(FLIGHT_FEEL_KEY)!==known)return false;
   const body=JSON.stringify({version:mouseDefault?2:1,feel:state});storage.setItem(FLIGHT_FEEL_KEY,body);
   known=body;versionOk=true;return true;
  }catch{return false;}
 }};
}
