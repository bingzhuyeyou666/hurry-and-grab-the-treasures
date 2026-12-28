import {handlingGuide,trueTidalSkiControls} from './handling-guide.mjs'
import {QUALITY} from './preferences'
import {ACTION_LABELS,formatCode} from './keybinds.mjs'
import {VEHICLE_BINDINGS} from './vehicle-bindings.mjs'
const $=id=>document.getElementById(id)
const assign=(node,value)=>{if(node.textContent!==value)node.textContent=value};
function cell(key,text){
 const d=document.createElement('div');d.className='assist-key';
 const name=document.createElement('kbd');name.textContent=key;
 const desc=document.createElement('span');desc.textContent=text;
 d.append(name,desc);return d
}
const reserved='Esc、Tab、回车、空格、←/→ 和 1–4 保留原用途。Ctrl、Alt、Win／⌘ 组合仍由浏览器处理。';
function readStorage(q){
 if(!q)return '';
 if(q.disk==='future')return '这份键位来自更新版本，为保护原设置不会覆盖；暂可用默认键或本次设置。';
 if(q.disk==='invalid')return '键位记录已损坏并保留原文；当前改动只在本次有效，可选择「恢复默认键位」重新保存。';
 if(!q.persistent)return '键位只在本次页面生效，刷新前请留意：浏览器未确认写入。';
 return q.disk==='empty'?'当前使用默认键位。':'键位保存在此浏览器，不影响成绩存档。';
}
export function bindAssist(prefs,{onChange,stage,map,rules,bindings,vehicleBindings,keyLabel,clearHeld,pauseForPanel,pauseForBinding,onBindingsChange}={}){
 const panel=$('assist-panel'),g=$('assist-guide'),s=$('assist-settings'),status=$('assist-status');
 const editBox=$('binding-box'),items=$('binding-rows'),live=$('binding-notice'),keyRows=$('assist-keys');
 let mode=null,trigger=null,triggerId=null,editing=null;
 const scope=$('binding-scope');
 for(const [id,meta] of Object.entries(VEHICLE_BINDINGS)){
  const option=document.createElement('option');option.value=id;option.textContent=meta.label;scope.append(option);
 }
 const selectedVehicle=()=>scope.value==='common'?null:scope.value;
 function settingName(a){
  const id=selectedVehicle();
  if(id==='flight')return {gas:'飞机油门',brake:'飞机减速（不倒车）',left:'机头左转',right:'机头右转'}[a]??ACTION_LABELS[a];
  if(id==='boat')return {gas:'摩托艇加速',brake:trueTidalSkiControls(map?.(),rules?.())?'真艇制动（停稳、松开后再长按倒艇）':'摩托艇减速（不倒车）',left:'艇艏左转',right:'艇艏右转'}[a]??ACTION_LABELS[a];
  if(id==='bike'&&a==='brake')return '摩托制动（慢挪组合键之一）';
  if(id==='bike'&&a==='reverse')return '摩托停车挪车（与制动同时按住）';
  return ACTION_LABELS[a];
 }
 const isVisibleAction=a=>!selectedVehicle()||VEHICLE_BINDINGS[selectedVehicle()].actions.includes(a);
 scope.onchange=()=>{cancelCapture();syncKeys();notice(selectedVehicle()?'只修改这类载具的驾驶键。':'这里修改通用键位；未单独设置的载具会跟随。');};
 const buttons=new Map();
 for(const [id,title] of Object.entries(ACTION_LABELS)){
  const row=document.createElement('div'),desc=document.createElement('span'),button=document.createElement('button');
  row.className='binding-row';desc.textContent=title;
  button.type='button';button.id='bind-'+id;button.className='binding-key';button.setAttribute('aria-describedby','binding-notice');
  button.onclick=()=>{
   if(editing===id){cancelCapture(true);return}
   editing=id;clearHeld?.();pauseForBinding?.();
   button.focus({preventScroll:true});
   notice('请按新的单键。Esc 取消，Tab 继续换焦；游戏已停止接收录入键。');
   updateButtons()
  };
  button.onblur=()=>{if(editing===id)cancelCapture(false)};
  buttons.set(id,button);row.append(desc,button);items.append(row)
 }
 function notice(text,isProblem=false){
  assign(live,text);live.classList.toggle('binding-warn',isProblem)
 }
 function updateButtons(){
  for(const [a,b] of buttons){
   const selected=selectedVehicle(),active=editing===a;
   // This is the key editor, not the currently active driving guide. Show
   // saved physical bindings even while full mouse flight is selected.
   const key=selected?vehicleBindings.label(selected,a):bindings.label(a);
   b.parentElement.hidden=!isVisibleAction(a);
   b.parentElement.firstElementChild.textContent=settingName(a);
   const saved=selected&&vehicleBindings.info(selected).saved.includes(a);
   const base=selected&&!saved?'（通用）':'';
   b.textContent=active?'请按单键…':key+base;
   b.setAttribute('aria-label',active?'正在修改'+settingName(a)+'，按 Esc 取消':'修改'+settingName(a)+'，当前 '+key);
   b.setAttribute('aria-pressed',String(active))
  }
 }
 function syncKeys(){
  const kb=keyLabel,current=handlingGuide(map?.(),kb,rules?.());
  keyRows.replaceChildren(...current.keys.map(([key,text])=>cell(key,text)));
  const headings=current.headings??['空中：','落地：','追回目标：'];
  for(const [i,id]of ['assist-step-air','assist-step-land','assist-step-sea'].entries())assign($(id),headings[i]);
  assign($('assist-air-keys'),current.air);
  assign($('assist-land-keys'),current.land);
  assign($('assist-sea-keys'),current.sea);
  assign($('comfort-guide-hint'),'关闭后仍能按 '+kb('help')+' 查看指南，关键换乘不会隐藏。');
  assign($('assistHelp'),'操作 '+kb('help'));$('assistHelp').title='按 '+kb('help')+' 查看操作；追缉中会暂停';
  $('weatherToggle').title='按 '+kb('weather')+' 切换天气';
  $('pause').title='按 '+kb('pause')+' 或 Esc 暂停/继续';
  updateButtons();
  const selected=selectedVehicle(),info=selected?vehicleBindings.info(selected):null;
  assign($('binding-scope-note'),selected==='flight'&&rules?.()?.mouseFlight?'这里设置兼容飞机键位；全鼠标驾驶时不用于机头及普通调速。换乘、技能和暂停仍遵循当前游戏键位。':selected?'仅设置'+VEHICLE_BINDINGS[selected].label+'的驾驶键；换乘、道具及暂停仍用通用键。':'通用键位用于未单独设置的载具及其他游戏操作。');
  assign($('binding-reset'),selected?'此载具恢复使用通用键位':'恢复默认通用键位');
  assign($('binding-storage'),!info?readStorage(bindings.storageStatus()):info.disk==='future'||info.disk==='invalid'?'车型键位记录暂不可读；原记录不会被覆盖。':info.conflict?'与通用键位有冲突。此载具临时使用通用键；修改冲突项或恢复通用。':info.persistent?'仅保存在当前浏览器，不影响进度存档。':'浏览器未确认保存；刷新后可能恢复原键。');
 }
 function markSea(id,chosen,blocked){
  const control=$('comfort-'+id),tag=$('comfort-'+id+'-state');
  control.checked=chosen;
  control.disabled=blocked;
  // This is the saved preference, not a claim that the current scene is drawing it.
  const state=blocked?(chosen?'queued':'unavailable'):chosen?'chosen':'idle';
  if(tag.dataset.state!==state)tag.dataset.state=state;
  assign(tag,blocked?(chosen?'已选，未生效':'不可用'):chosen?'已选择':'未选择');
 }
 function sync(){
  if(mode==='guide')syncKeys();else if(mode==='settings')updateButtons();
  const x=prefs.get(),ready=stage?.()==='ready';
  $('audio').textContent='声音：'+(x.sound?'开':'关')
  $('audio').title=x.sound?'关闭声音':'开启声音';
  $('audio').setAttribute('aria-pressed',String(x.sound))
  $('comfort-volume').value=Math.round(x.soundLevel*100);
  $('volume-detail').textContent=Math.round(x.soundLevel*100)+'%'+(x.sound?'':' · 静音设置保留');
  $('comfort-road-noise').checked=x.roadNoise;
  $('comfort-sound').checked=x.sound;$('comfort-reduce').checked=x.reduce;$('comfort-guide').checked=x.guide;
  $('comfort-driver-fov').value=x.driverFov;
  $('comfort-sea').checked=x.classicSea;$('comfort-quality').value=x.quality;$('quality-detail').textContent=QUALITY[x.quality].detail+(x.quality==='low'?'。驾驶水域使用轻量海面。':'。五图驾驶水域默认使用实时海面。');
  const seaBlockers=[];
  if(x.classicSea)seaBlockers.push('关闭轻量海面');
  if(x.quality==='low')seaBlockers.push('改用标准或清晰画质');
  const common=seaBlockers.length!==0,availability=$('sea-availability');
  availability.hidden=!common;
  assign(availability,common?'需'+seaBlockers.join('、')+'。已选项保留。':'');
  markSea('optics',x.wetOptics,common);
  markSea('harbor',x.harborPhoto,common||x.reduce);
  assign($('comfort-harbor-hint'),x.reduce?'港区试验还需关闭「减少镜头动效和闪光」。':'可选近岸对照；不开此项也可使用实时水面。');
  const skiPractice=map?.()==='tidal-port'&&rules?.()?.physicalSkiPractice===true;
  $('assist-play-hint').textContent=ready?'在码头随时查看，开始后按 '+keyLabel('help')+' 也能回来。':
   skiPractice?(stage?.()==='paused'?'练习已暂停。关闭面板后，再按 '+keyLabel('pause')+'、Esc 或「继续练习」。':'练习中打开指南或设置会暂停。'):
   stage?.()==='paused'?'追缉已暂停。关闭本面板，再按 '+keyLabel('pause')+'、Esc 或「继续追缉」。':'追缉中打开操作指南或设置会暂停。';
  document.body.classList.toggle('gentle',x.reduce)
  status.textContent=!prefs.persistent()?'此浏览器未确认保存设置，本次会话仍可使用。':'声音与画质等设置保存在此浏览器。';
 }
 const apply=(patch,event)=>{
  const b=prefs.get(),done=prefs.update(patch);
  sync();onChange?.(done,b,event)
 }
 for(const k of Object.keys(QUALITY)){
  const o=document.createElement('option');o.value=k;o.textContent=QUALITY[k].name;$('comfort-quality').append(o);
 }
 function show(next,from=null,force=false){
  if(mode===next&&!force){close();return}
  pauseForPanel?.();
  if(mode!==next){cancelCapture(false);trigger=from||document.activeElement;triggerId=trigger?.id;mode=next};
  panel.hidden=false;g.hidden=next!=='guide';s.hidden=next!=='settings';
  if(next==='settings'){$('flight-feel-box').open=true;panel.scrollTop=0;}
  $('assistHelp').setAttribute('aria-expanded',String(next==='guide'));
  $('assistSettings').setAttribute('aria-expanded',String(next==='settings'));
  $('assist-title').textContent=next==='guide'?'操作指南':'游戏设置';
  sync();$('assist-title').focus({preventScroll:true})
 }
 function showBindings(from){
  show('settings',from,true);editBox.open=true;
  const top=$('binding-toggle');top.focus({preventScroll:true});top.scrollIntoView({block:'nearest'});
 }
 function close(focus=true){
  cancelCapture(false);panel.hidden=true;mode=null;
  $('assistHelp').setAttribute('aria-expanded','false');$('assistSettings').setAttribute('aria-expanded','false');
  if(focus){
   const resume=$('resultAction');
   const to=stage?.()==='paused'&&resume?.getClientRects().length?resume:trigger&&document.contains(trigger)?trigger:$(triggerId||'assistSettings');
   to?.focus({preventScroll:true})
  }
  trigger=null;triggerId=null
 }
 function cancelCapture(focus=false){
  if(!editing)return;
  const was=editing;editing=null;clearHeld?.();updateButtons();notice('未改变键位。');
  if(focus)buttons.get(was)?.focus({preventScroll:true})
 }
 function finishBinding(success){
  const old=editing;editing=null;clearHeld?.();
  onBindingsChange?.();syncKeys();sync();
  if(old)buttons.get(old)?.focus({preventScroll:true});
  notice(success)
 }
 function explainVehicleConflict(reply){
  const names=reply.vehicleConflicts.map(x=>VEHICLE_BINDINGS[x.id].label+'「'+(x.id==='bike'&&x.action==='reverse'?'停车挪车':ACTION_LABELS[x.action])+'」('+formatCode(x.code)+')');
  notice('未改变通用键位：会让 '+names.join('、')+' 的自定义驾驶键失效。请选择其他通用键，或先修改这些车型的键位。',true);
 }
 function captureKey(event){
  if(!editing||mode!=='settings')return false;
  const selected=selectedVehicle(),r=selected?vehicleBindings.capture(selected,editing,event):bindings.capture(event,editing,vehicleBindings.commonConflicts);
  if(r.handled)event.preventDefault();
  if(r.ok){
   const action=editing;
   finishBinding(settingName(action)+'已设为 '+formatCode(r.keyCode,{key:event.key})+'。'+(!r.persistent?' 本次页面有效，刷新可能消失。':''));
   return true
  }
  if(r.close){cancelCapture(r.code==='cancelled');return true}
  if(r.code==='conflict'){
   const a=r.with||r.conflict;notice(formatCode(r.keyCode,{key:event.key})+' 已用于「'+(selected==='bike'&&a==='reverse'?settingName(a):ACTION_LABELS[a])+'」，请选择另一个键。',true)
  }else if(r.code==='vehicle-conflict'){
   explainVehicleConflict(r)
  }else if(r.code==='camera-key'){
   notice(formatCode(r.keyCode)+' 留给原摄像机键，请换一个键。',true)
  }else if(r.code==='reserved'){
   notice(formatCode(r.keyCode)+' 不能改绑定。'+reserved,true)
  }else if(r.code==='invalid-key'){
   notice('这个键不能用于游戏操作。请试用字母、可用数字或上下方向键。',true)
  }
  // Return true even for unhandled keys. They keep native behavior but never
  // reach the game command dispatcher while a control is waiting for a key.
  return true
 }
 $('assistHelp').onclick=()=>show('guide',$('assistHelp'));
 $('assistSettings').onclick=()=>show('settings',$('assistSettings'));
 $('assist-close').onclick=()=>close();
 $('comfort-sound').onchange=e=>apply({sound:e.target.checked},e);
 $('comfort-volume').oninput=e=>apply({soundLevel:Number(e.target.value)/100},e);
 $('comfort-road-noise').onchange=e=>apply({roadNoise:e.target.checked},e);
 $('comfort-reduce').onchange=e=>apply({reduce:e.target.checked});
 $('comfort-guide').onchange=e=>apply({guide:e.target.checked});
 $('comfort-quality').onchange=e=>apply({quality:e.target.value});
 $('comfort-driver-fov').onchange=e=>apply({driverFov:e.target.value},e);
 $('comfort-sea').onchange=e=>apply({classicSea:e.target.checked});
 $('comfort-optics').onchange=e=>apply({wetOptics:e.target.checked});
 $('comfort-harbor').onchange=e=>apply({harborPhoto:e.target.checked});
 $('binding-reset').onclick=()=>{
  cancelCapture();const selected=selectedVehicle(),r=selected?vehicleBindings.reset(selected):bindings.reset(vehicleBindings.commonConflicts);
  if(r.code==='vehicle-conflict'){explainVehicleConflict(r);return;}
  finishBinding(r.persistent?(selected?'此载具已恢复使用通用键位。':'已恢复默认通用键位。成绩未改变。'):'本次已恢复；浏览器未确认写入。')
 };
 editBox.addEventListener('toggle',()=>{if(!editBox.open)cancelCapture()});
 assign($('binding-reserved'),reserved);
 syncKeys();sync();
 return {sync,apply,show,showBindings,close,captureKey,cancelCapture,open:()=>mode}
}
