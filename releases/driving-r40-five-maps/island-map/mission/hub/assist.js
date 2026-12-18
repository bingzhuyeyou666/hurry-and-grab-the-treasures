import {mapFor} from './map-catalog.mjs'
import {QUALITY} from './preferences'
import {ACTION_LABELS,formatCode} from './keybinds.mjs'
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
export function bindAssist(prefs,{onChange,stage,map,bindings,keyLabel,clearHeld,pauseForBinding,onBindingsChange}={}){
 const panel=$('assist-panel'),g=$('assist-guide'),s=$('assist-settings'),status=$('assist-status');
 const editBox=$('binding-box'),items=$('binding-rows'),live=$('binding-notice'),keyRows=$('assist-keys');
 let mode=null,trigger=null,triggerId=null,editing=null;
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
   const active=editing===a,key=keyLabel(a);
   b.textContent=active?'请按单键…':key;
   b.setAttribute('aria-label',active?'正在修改'+ACTION_LABELS[a]+'，按 Esc 取消':'修改'+ACTION_LABELS[a]+'，当前 '+key);
   b.setAttribute('aria-pressed',String(active))
  }
 }
 function syncKeys(){
  const kb=keyLabel,join=(...ids)=>ids.map(kb).join(' / ');
  const rows=[
   [join('gas','brake'),'加速 / 刹车；陆地刹停后继续按 '+kb('brake')+' 倒车'],
   [join('left','right'),'左右移动或转向；飞机 '+join('up','down')+' 升降'],
   [kb('action'),'靠近目标后使用游戏脉冲'],
   [kb('interact')+' / 空格','停稳后换乘；撞停时重启载具'],
   [kb('use'),'使用拾到的道具；只有一个槽'],
   [join('select','reverse','jam'),'陆路预选岔口 / 掉头 / 干扰'],
   [kb('resetHold'),'按住安全脱困；也可在失败时重试'],
   [join('weather','pause'),'切换天气 / 暂停或继续（Esc 可暂停）'],
   [kb('skip'),'跳过当前换乘过场，不改变胜负与燃油计时'],
   [kb('help'),'随时打开或关闭操作指南']
  ];
  const meta=mapFor(map?.()),brief=meta.guide;
  if(brief)rows.splice(0,rows.length,
   [join('gas','brake'),meta.id==='tidal-port'?'加速／刹车。ATV 撞停先松开加速，再长按 '+kb('brake')+' 倒离；皮卡会自动退车。':'加速 ／ 刹车；撞停会自动退车并解除锁定。'],
   [join('left','right'),'左右移动；地面载具和艇沿路线转向。'],
   ...(meta.vertical?[[join('up','down'),'飞机升降，照标记调整高度。']]:[]),
   ['1 / 2','在岔路之前选陆路或海路；两段换乘会自动进行。'],
   [join('weather','pause'),'切换晴空或海雾 ／ 暂停或继续，保留 Esc。'],
   [kb('help'),'随时打开或关闭操作指南。']);
  keyRows.replaceChildren(...rows.map(([k,text])=>cell(k,text)));
  assign($('assist-air-keys'),brief?(brief[0]+(meta.vertical?' 当前为 '+join('up','down')+'。':'')):'按 '+kb('gas')+' 靠近红方目标；用 '+kb('action')+' 击落，或等对方飞满三圈。');
  assign($('assist-land-keys'),brief?brief[1]:'按 1/2 选摩托或皮卡；飞机停稳后按 '+kb('interact')+' 或空格。');
  assign($('assist-sea-keys'),brief?brief[2]:'陆上可直接截停；若追到码头，换艇后须在 120 秒内击毁目标并靠近 8 米。');
  assign($('comfort-guide-hint'),'关闭后仍能按 '+kb('help')+' 查看指南，关键换乘不会隐藏。');
  assign($('assistHelp'),'操作 '+kb('help'));$('assistHelp').title='按 '+kb('help')+' 查看操作';
  $('weatherToggle').title='按 '+kb('weather')+' 切换天气';
  $('pause').title='按 '+kb('pause')+' 或 Esc 暂停/继续';
  updateButtons();assign($('binding-storage'),readStorage(bindings.storageStatus()));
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
  if(mode==='guide')syncKeys();
  const x=prefs.get(),ready=stage?.()==='ready';
  $('audio').textContent='声音：'+(x.sound?'开':'关')
  $('audio').title=x.sound?'关闭声音':'开启声音';
  $('audio').setAttribute('aria-pressed',String(x.sound))
  $('comfort-volume').value=Math.round(x.soundLevel*100);
  $('volume-detail').textContent=Math.round(x.soundLevel*100)+'%'+(x.sound?'':' · 静音设置保留');
  $('comfort-road-noise').checked=x.roadNoise;
  $('comfort-sound').checked=x.sound;$('comfort-reduce').checked=x.reduce;$('comfort-guide').checked=x.guide;
  $('comfort-driver-fov').value=x.driverFov;
  $('comfort-sea').checked=x.classicSea;$('comfort-quality').value=x.quality;$('quality-detail').textContent=QUALITY[x.quality].detail;
  const seaBlockers=[];
  if(x.classicSea)seaBlockers.push('关闭轻量海面');
  if(x.quality==='low')seaBlockers.push('改用标准或清晰画质');
  const common=seaBlockers.length!==0,availability=$('sea-availability');
  availability.hidden=!common;
  assign(availability,common?'需'+seaBlockers.join('、')+'。已选项保留。':'');
  markSea('optics',x.wetOptics,common);
  markSea('harbor',x.harborPhoto,common||x.reduce);
  assign($('comfort-harbor-hint'),x.reduce?'港区试验还需关闭「减少镜头动效和闪光」。':'用于码头和近岸，默认关闭，会增加显卡开销。');
  $('assist-play-hint').textContent=ready?'在码头随时查看，开始后按 '+keyLabel('help')+' 也能回来。':'指南不会让任务暂停。需要时间阅读时，先按 '+keyLabel('pause')+' 或 Esc。';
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
  if(mode!==next){cancelCapture(false);trigger=from||document.activeElement;triggerId=trigger?.id;mode=next};
  panel.hidden=false;g.hidden=next!=='guide';s.hidden=next!=='settings';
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
  if(focus){const to=trigger&&document.contains(trigger)?trigger:$(triggerId||'assistSettings');to?.focus({preventScroll:true})}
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
 function captureKey(event){
  if(!editing||mode!=='settings')return false;
  const r=bindings.capture(event,editing);
  if(r.handled)event.preventDefault();
  if(r.ok){
   const action=editing;
   finishBinding(ACTION_LABELS[action]+'已设为 '+formatCode(r.keyCode,{key:event.key})+'。'+(!r.persistent?' 本次页面有效，刷新可能消失。':''));
   return true
  }
  if(r.close){cancelCapture(r.code==='cancelled');return true}
  if(r.code==='conflict'){
   notice(formatCode(r.keyCode,{key:event.key})+' 已用于「'+ACTION_LABELS[r.with||r.conflict]+'」，请选择另一个键。',true)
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
  cancelCapture();const r=bindings.reset();
  finishBinding(r.persistent?'已恢复默认。成绩和其他设置未改变。':'本次已恢复默认；浏览器未确认写入。')
 };
 editBox.addEventListener('toggle',()=>{if(!editBox.open)cancelCapture()});
 assign($('binding-reserved'),reserved);
 syncKeys();sync();
 return {sync,apply,show,showBindings,close,captureKey,cancelCapture,open:()=>mode}
}
