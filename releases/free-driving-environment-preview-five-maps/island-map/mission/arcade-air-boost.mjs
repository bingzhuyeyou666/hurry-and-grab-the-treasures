/* In-game speed pad. It is independent from normal flight throttle,
   turn/vertical controls, target capture, and the backdrop. Simulation time only. */
export const AIR_BOOST=Object.freeze({rise:.22,duration:1.90,cooldown:7.50,bonus:8.0});
export const AIR_BOOST_PROFILE=Object.freeze({
 tidal: AIR_BOOST,ridge:Object.freeze({...AIR_BOOST,bonus:6.6}),reef:Object.freeze({...AIR_BOOST,bonus:7.2}),
 polar:Object.freeze({...AIR_BOOST,bonus:6.4}),islands:Object.freeze({...AIR_BOOST,bonus:4.2})
});
export function airBoostText(boost,key){
 if(!boost||!key)return '';
 if(boost.kind==='held'){
  const energy=Math.round(boost.energy*100)+'%';
  if(boost.mode==='active')return '加力 '+energy;
  if(boost.cooldown>0)return '加力 '+energy+' · 冷却 '+boost.cooldown.toFixed(1)+' 秒';
  return '加力 '+energy+' · '+(boost.requireRelease?'松键后再按':boost.available?'按住 '+key:!boost.allowed?'接近落地 · 停用':'回充中');
 }
 if(boost.mode==='active')return '短时加速 '+boost.active.toFixed(1)+' 秒';
 if(boost.mode==='cooldown')return '加速冷却 '+boost.cooldown.toFixed(1)+' 秒';
 return boost.available?key+' 短时加速':'接近落地 · 不可启动加速';
}
const clamp01=t=>Math.max(0,Math.min(1,t));
const curve=t=>{t=clamp01(t);return t*t*(3-2*t);};
const preferred=Object.freeze(['KeyB','KeyY','KeyN','KeyM','KeyU','KeyO','KeyI','KeyL','KeyZ','Period','Comma','Digit0','Digit5','Digit6','Digit7','Digit8','Digit9','NumpadAdd']);
const overflow=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(c=>c!=='C'&&c!=='V').map(c=>'Key'+c);
export const chooseAirBoostKey=occupied=>[...preferred,...overflow].find(key=>!occupied(key))??null;

export function createAirBoost(profile=AIR_BOOST){
 let pending=false,age=null,cool=0,extra=0,normal=null,activations=0;
 function queue({allowed=true,brake=false}={}){
  if(!allowed||brake||pending||age!==null||cool>1e-7)return false;
  pending=true;return true;
 }
 function step(dt,{allowed,brake,normalSpeed,ground=false}){
  if(!Number.isFinite(dt)||dt<=0||dt>1/30)throw RangeError('Air boost needs the existing fixed update');
  normal=normalSpeed;
  if(ground){pending=false;age=null;cool=0;extra=0;return 0;}
  if(brake&&age!==null){age=null;cool=profile.cooldown;}
  if(age===null&&cool>0)cool=Math.max(0,cool-dt);
  if(pending&&allowed&&!brake&&age===null&&cool<=1e-7){age=0;activations++;}
  pending=false;
  if(age===null){extra=0;return 0;}
  age+=dt;
  if(age>=profile.duration-1e-7){age=null;cool=profile.cooldown;extra=0;return 0;}
  extra=profile.bonus*Math.min(curve(age/profile.rise),curve((profile.duration-age)/(profile.duration-profile.rise)));
  return extra;
 }
 function read(allowed=true){
  return {available:!!allowed,mode:age!==null?'active':cool>1e-7?'cooldown':'ready',
   active:age!==null?Math.max(0,profile.duration-age):0,cooldown:cool,extra,activations};
 }
 return {queue,step,read,normalSpeed:actual=>normal??actual,clearPending:()=>{pending=false;},
  release:()=>{pending=false;age=null;cool=0;extra=0;normal=null;activations=0;}};
}
