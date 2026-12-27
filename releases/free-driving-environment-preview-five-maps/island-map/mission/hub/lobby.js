import {createTidalSkiPreference} from './tidal-ski-preference.mjs'
import {createTidalDockPreference} from './tidal-dock-preference.mjs'
import {createTidalATVLandPreference} from './tidal-atv-land-preference.mjs'
import {TIDE,LIMIT,ASSISTED_LIMIT} from '../tidal/time-budget.mjs';
import {handlingGuide} from './handling-guide.mjs'
import {note,putAway} from './field-notes.js'
import {rideDetail} from './ride-detail.mjs'
import {glyph,rideIcon,stamp} from './dock-ink.js'
import Progress from './progress.js'
import {ATV,PICKUP,createMapFleet,landOptions} from './map-fleet.mjs'
import {MAPS,mapFor} from './map-catalog.mjs'
import {atlasPlates} from './atlas-plates.mjs'
const $=id=>document.getElementById(id)
export const VEHICLEDATA=[
 {kind:0,id:'air-A',name:'云隼飞机',short:'飞机'},
 {kind:1,id:'road-moto',name:'疾风摩托',short:'摩托'},
 {kind:2,id:'pickup-v04',name:'重装皮卡',short:'皮卡'},
 {kind:5,id:'water-ski',name:'单人摩托艇',short:'摩托艇'},
 {kind:6,id:'trail-atv',name:'轻型 ATV',short:'ATV'}
]
const VID=new Map(VEHICLEDATA.map(x=>[x.id,x]));
export const formatTime=(timeMs)=>{
 if(!Number.isFinite(timeMs))return '—';
 const s=Math.floor(timeMs/1000),ms=Math.floor(timeMs/100)%10;
 return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'.'+ms
}
export function el(tag,text=null,cls=null){
 const node=document.createElement(tag);if(text!==null)node.textContent=text;if(cls)node.className=cls;return node
}
function button(text,fn,{id,cls='',label,disabled=false,pressed,current}={}){
 const b=el('button',text,cls);b.type='button';b.onclick=fn;
 if(id)b.id=id;if(label)b.setAttribute('aria-label',label);b.disabled=disabled;
 if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
 if(current!==undefined)b.setAttribute('aria-current',String(current));
 return b
}
function swatches(palette){
 const set=el('span',null,'swatches');set.setAttribute('aria-label','外观颜色');
 for(const c of (palette?['body','accent','trim','light'].map(k=>palette[k]):['#e5d7c8','#fc5a16','#2c2b35','#37dce5'])){
  const i=el('i');if(/^#[0-9a-f]{6}$/i.test(c))i.style.backgroundColor=c;set.append(i)
 }
 return set
}
const textFor={
 'not-enough-points':'追缉点不够。完成一次胜利可赚 100 点。',
 'already-owned':'已在仓库，未重复扣除。',
 'not-owned':'先用追缉点兑换，再到仓库装备。',
 'wrong-vehicle':'该涂装属于另一台载具。',
 'invalid-file':'这个文件不是《群岛追缉》的有效进度。',
 'invalid-json':'无法读取此存档。需要从本游戏导出的 JSON 文件。',
 'invalid-save':'存档内容有误，原档没有变化。',
 'unsupported-version':'本试玩版不支持这份存档的版本。',
 'run-conflict':'发现同局不同记录，存档未合并。',
 'wallet-conflict':'两份进度的点数和兑换记录冲突，存档未合并。',
 'history-full':'本地记录太多，无法继续新增；现有档案未清除。'
}
export function saveMessage(q){
 if(q.code==='recovered-backup')return '主存档损坏，已从本地备份恢复。建议先导出 JSON 留存。';
 if(q.code==='corrupt-save')return '主存档和备份均无法恢复，原文件未被覆盖。可导入之前导出的 JSON；新进度暂留在本次打开的页面。';
 if(q.code==='external-save-conflict')return '本地存档与当前页面的记录冲突，未自动覆盖。请分别导出并保留两份进度。';
 if(q.code==='unsupported-version')return '发现更高版本的存档，不会覆盖。请导出本次进度，或用对应版本读取旧档。';
 if(q.code==='backup-write-failed')return '主存档已保存，备份未更新。建议手动导出 JSON。';
 if(!q.persistent)return '浏览器未确认写入；本次进度在刷新或关闭时可能丢失。请导出 JSON。';
 if(q.disk==='empty')return '此浏览器还没有存档，首次成功写入后才会保留成绩。';
 return '成绩、涂装与藏品保存在本浏览器；换设备前可导出。';
}
export function makeLobby({onLaunch,prepareOriginalContact,onPractice,onFreePractice,onBikePractice,onPhysicalBikePractice,onAirPractice,onAirControlPractice,onManualAirPractice,onMarkedAirPractice,onSkiPractice,onSeaContactPractice,onATVPractice,onATVGatePractice,onPhysicalPickupPractice,onPhysicalSkiPractice,onSkiControlPractice,onLook,showGuide,hideGuide,guideEnabled,keyLabel,showBindings,onMap,onRulesChange,mapSpec,keyboardFlight,mouseFlight}){
 stamp();
 const mapFleet=createMapFleet();
 let skiDisk=null;try{skiDisk=globalThis.localStorage}catch{}
 const rapierSkiTrial=createTidalSkiPreference(skiDisk),manualDockPreference=createTidalDockPreference(skiDisk),atvConnectedPreference=createTidalATVLandPreference(skiDisk);
 const progress=Progress.createProgress({requireHunt:true}),catalog=progress.getCatalog(), entries=new Map(catalog.map(x=>[x.id,x]))
 let tab='brief',selected='air-A',previewId=null,focus='vehicle',orbit=0,open=false,
     pending=null,state=progress.getState(),tempLand=state.preferredLand===2?2:1,importToken=0,
     planned=progress.peekNextTarget(),selectedSpecimen=null,selectedMap='islands',interceptTrial=false,contactTrial=false,rapierPickupTrial=false
 let originalContact="off",originalContactTicket=0;
 let renderedProgressStatus='';
 const otherPhysicalTrials=new Set,physicalTrialLabels=new Map([['white-reef-lagoon','reef'],['ridge-reservoir','ridge'],['polar-lantern-bay','polar']]);
 const input=$('import-file'),main=$('deck-content')
 const exhibitControls=[$('orbit-left'),$('orbit-right'),document.querySelector('.preview-orbit [data-mark="spin"]')]
 const preferred=()=>state.preferredLand===1||state.preferredLand===2?state.preferredLand:tempLand
 const selectedRapierSki=()=>selectedMap==='tidal-port'&&!interceptTrial&&rapierSkiTrial.read();
 const selectedManualDock=()=>selectedMap==='tidal-port'&&manualDockPreference.read();
 const selectedATVConnected=()=>selectedMap==='tidal-port'&&mapFleet.selected(selectedMap)===ATV&&atvConnectedPreference.read();
 const selectedPhysicalFinish=()=>selectedMap==='tidal-port'?!interceptTrial&&(contactTrial||selectedRapierSki()):
  selectedMap==='islands'?originalContact==='on':physicalTrialLabels.has(selectedMap)&&otherPhysicalTrials.has(selectedMap);
 const launchRules=()=>({physicalFinish:selectedPhysicalFinish(),...(selectedRapierSki()?{formalRapierSki:true}:{}),...(selectedManualDock()?{tidalManualDock:true}:{}),...(keyboardFlight?.()?{keyboardFlight:true}:{}),...(mouseFlight?.()?{mouseFlight:true}:{})});
 const dispatch=(event,assisted=false)=>{
  if(selectedMap==="islands"&&originalContact==="loading")return;
  const land=mapFleet.selected(selectedMap);
  onLaunch(preferred(),planned?.targetId,selectedMap,land,selectedMap==='tidal-port'&&interceptTrial,event,selectedMap==='tidal-port'&&!interceptTrial&&assisted===true,selectedPhysicalFinish(),selectedMap==='tidal-port'&&land!==ATV&&rapierPickupTrial,selectedRapierSki(),selectedManualDock(),selectedATVConnected());
 };
 const outcome=()=>{
  const m=state.stats.lastRun;
  if(!m)return '暂无成绩';
  return m.outcome==='lost'?({fuel:'燃油耗尽','tidal-timeout':'货港超时','tidal-missed':'错过目标艇','ridge-timeout':'水库超时','ridge-missed':'错过水库目标艇','reef-timeout':'泻湖超时','reef-missed':'错过泻湖目标艇','polar-timeout':'灯湾超时','polar-missed':'错过灯湾目标艇','polar-unidentified':'未识别真目标','polar-decoy':'跟错假灯'}[m.reason]||'追缉失败'):m.reason==='land-recovery'?'陆地截停':m.locationId?.startsWith('sea:tidal-')?'货港拦截':m.locationId?.startsWith('sea:ridge-')?'水库拦截':m.locationId?.startsWith('sea:reef-')?'白礁拦截':m.locationId?.startsWith('sea:polar-')?'灯湾拦截':'外湾追回';
 }
 function feedback(msg,bad=false){
  $('deck-notice').textContent=msg;$('deck-notice').classList.toggle('warn',bad)
 }
 function status(){return saveMessage(progress.getStorageStatus())}
 function storageAlert(){
  const q=progress.getStorageStatus(),show=!q.persistent||q.code!=='ready';
  $('save-alert').hidden=!show||tab==='save';
  $('save-alert-text').textContent=show?saveMessage(q):'';
 }
 function changed(r,msg,fallback){
  if(!r?.ok){feedback(textFor[r?.code]||fallback,true);return}
  const volatile=r.persistent===false;
  feedback(msg+(volatile?' 未确认写入，刷新前请导出 JSON。':''),volatile)
 }
 $('save-alert-action').onclick=()=>selectTab('save',true)

 function selectTab(next,focusTab=false){
  if(tab!==next){feedback('');tab=next;previewId=null;pending=null;importToken++;main.scrollTop=0;orbit=0;focus='vehicle'}
  render();
  if(focusTab)document.querySelector('#deck-tabs [data-tab="'+tab+'"]')?.focus()
 }
 function pickVehicle(id,{preview=null,role='vehicle'}={}){
  if(!VID.has(id))return;
  selected=id;previewId=preview;focus=role;orbit=0;renderPreview();onLook?.()
 }
 function rotation(n){
  const access=galleryView()?.access;
  if(access==='catalog-locked')return false;
  orbit+=n;
  if(access==='owned')orbit%=2*Math.PI;
  onLook?.();
  return true
 }
 function selectedGallery(){
  const shelf=state.collection;
  return shelf.items.find(x=>x.targetId===selectedSpecimen)||
   shelf.items.find(x=>x.targetId===state.stats.lastRun?.targetId&&x.owned)||shelf.items.find(x=>x.owned)||shelf.items[0]||null
 }
 function galleryView(){
  if(tab==='collection'){
   const a=selectedGallery();return a?{...a,access:a.owned?'owned':'catalog-locked'}:null
  }
  return tab==='brief'&&focus==='target'&&planned?.target?{...planned.target,targetId:planned.targetId,access:'preview'}:null
 }
 function renderPreview(){
  putAway();$('deck').dataset.room=tab;
  const gallery=galleryView(),r=VID.get(selected),on=entries.get(previewId||state.equipped[selected]),preview=!!previewId;
  document.body.classList.toggle('vault-mode',!!gallery&&open);
  $('preview-vehicles').hidden=!!gallery;$('preview-person').hidden=!!gallery;
  $('preview-gallery-back').hidden=!gallery||tab!=='brief';
  $('preview-category').textContent=gallery?(tab==='collection'?'收藏室':'追缉目标'):focus==='character'?'追缉员':'载具预览';
  $('preview-name').textContent=gallery?gallery.name:focus==='character'?'橙袖运动员':r.name;
  $('preview-skin').textContent=gallery?(gallery.access==='owned'?'已入藏 · 已回收 '+gallery.count+' 次':gallery.access==='preview'?'本局目标 · 尚未回收':'尚未入藏 · 展台空置'):
   focus==='character'?'':on?(preview?'试色 · ':'已装备 · ')+on.name:'原设涂装';
  const empty=gallery?.access==='catalog-locked',hint=$('preview-note');
  for(const control of exhibitControls)control.hidden=empty;
  hint.hidden=empty;
  hint.textContent=empty?'':gallery?.access==='owned'?'拖动展品或按 ← → 旋转':gallery?'拖动或按 ← → 旋转':'1–4 切换载具　 /　 拖动或按 ← → 旋转';
  const data=$('ride-detail');data.hidden=!!gallery||focus==='character';data.replaceChildren();
  if(!data.hidden)data.append(note('rideDetail','参数',r.name,rideDetail(r,mapFor(selectedMap),mapSpec?.(selectedMap))));
  $('preview-person').setAttribute('aria-pressed',String(focus==='character'));
  for(const b of $('preview-vehicles').children)b.setAttribute('aria-pressed',String(b.dataset.vehicle===selected&&focus==='vehicle'));
  for(const line of main.querySelectorAll('.deck-row')){
   const current=line.dataset.vehicle===selected&&line.querySelector('.row-actions button')?.id==='look-'+(previewId||state.equipped[selected]||'default-'+selected);
   line.classList.toggle('current',focus==='vehicle'&&(line.dataset.item===previewId||current))
  }
 }
 function inspectTarget(){
  if(!planned?.target)return;
  focus='target';orbit=0;render();
  $('inspect-hunt')?.focus({preventScroll:true});
 }
 function room(){
  const shelf=state.collection;
  const s=root('收藏室','南部码头','');
  const head=el('div',null,'vault-progress');head.append(el('b','入藏　'+shelf.discovered+' / '+shelf.total));
  s.append(head);
  const active=selectedGallery(),list=el('div',null,'vault-items');
  for(const [i,item] of shelf.items.entries()){
   const b=button('',()=>{
    selectedSpecimen=item.targetId;orbit=0;render();
    $('treasure-'+item.targetId)?.focus({preventScroll:true})
   },{id:'treasure-'+item.targetId,cls:'specimen-button',pressed:active?.targetId===item.targetId});
   b.classList.toggle('owned',item.owned)
   b.append(el('small',String(i+1).padStart(2,'0'),'specimen-index'),glyph(item.targetId),el('b',item.name),
    el('span',item.owned?'已入藏 × '+item.count:'待回收','specimen-state'));list.append(b)
  }
  s.append(list);
  if(active){
   const d=el('article',null,'specimen-note')
   d.append(el('p',active.owned?'首次回收　'+(active.firstLocation||'已归档'):'追回后在此陈列','deck-note'));
   d.append(note('specimenDetail','藏品档案',active.name,[active.display,'材质特征　'+active.finish+'。',active.owned?'本件已成功回收 '+active.count+' 次。':'尚未入藏。成功追回后可在此旋转查看。']));
   s.append(d)
  }
  return s
 }
 function row(title,detail,{p=null,price=null}={}){
  const wrapper=el('article',null,'deck-row'),heading=el('div',null,'row-head');
  const group=el('div',null,'row-label');group.append(el('b',title),document.createElement('br'),el('small',detail));
  heading.append(group);if(price!==null)heading.append(el('small',price,'price'));
  const actions=el('div',null,'row-actions');actions.append(swatches(p));
  wrapper.append(heading,actions);return {wrapper,actions}
 }
 function root(title,kicker,desc){
  const section=el('section',null,'deck-intro');
  section.append(el('div',kicker,'deck-kicker'),el('h2',title),el('p',desc));return section
 }
 function brief(){
  const a=planned?.target,s=el('section',null,'deck-intro briefing'),selected=mapFor(selectedMap);
  const atlas=el('section',null,'dispatch-atlas');
  atlas.setAttribute('aria-label','行动地图与实景预览');
  const plate=el('figure',null,'atlas-plate');
  const scene=el('img',null,'atlas-scene'),spec=atlasPlates[selectedMap];
  scene.src=spec.src;scene.alt='';scene.width=568;scene.height=214;scene.draggable=false;
  const legend=el('figcaption'),index=el('span',null,'atlas-index');
  index.append(el('b',selected.number),el('span','行动地图'));
  const current=el('div',null,'atlas-current');
  current.append(el('b',selected.name),el('span',spec.terrain));
  legend.append(index,current);plate.append(scene,legend);atlas.append(plate);
  const picks=el('nav',null,'map-pick');picks.id='map-pick';picks.setAttribute('aria-label','五张行动地图');
  for(const m of MAPS){
   const b=button('',()=>{
    selectedMap=m.id;render();$('map-'+m.id)?.focus({preventScroll:true});onMap?.(m.id)
   },{id:'map-'+m.id,pressed:selectedMap===m.id,label:m.number+' '+m.name});
   const thumb=el('img');thumb.src=atlasPlates[m.id].src;thumb.alt='';thumb.draggable=false;
   const caption=el('span');const i=el('b',m.number);i.setAttribute('aria-hidden','true');
   caption.append(i,el('span',m.name));b.append(thumb,caption);picks.append(b)
  }
  picks.addEventListener('keydown',e=>{
   const list=[...picks.querySelectorAll('button')],i=list.indexOf(e.target);
   if(i<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   const target=e.key==='Home'?0:e.key==='End'?list.length-1:(i+(e.key==='ArrowRight'?1:list.length-1))%list.length;
   list[target].focus({preventScroll:true})
  });
  atlas.append(picks);s.append(atlas);
  const pre=el('div','追缉目标','dispatch');s.append(pre);
  const b=el('div',null,'hunt-brief');b.id='hunt-brief';b.dataset.target=planned?.targetId||'';
  const view=button(focus==='target'?'返回座驾':'查看实物',()=>{
   if(focus==='target'){focus='vehicle';orbit=0;render();$('inspect-hunt')?.focus({preventScroll:true})}
   else inspectTarget()
  },{id:'inspect-hunt',pressed:focus==='target',disabled:!a});
  view.prepend(glyph(focus==='target'?'plane':'cube'));
  b.append(el('h2',a?.name||'暂无派单'),view);
  if(!a)b.append(el('small','请检查存档后再出发。'));
  s.append(b);
  const route=el('button',null,'deck-route');
  for(const [i,icon] of ['plane','truck','boat'].entries()){
   const cell=el('span');cell.append(glyph(icon),el('b',selected.legs[i]));route.append(cell)
  }
  const drive=handlingGuide(selectedMap,keyLabel,launchRules());
  s.append(note('routeInfo','查看三段追缉规则',selected.name+' · 实际操控',[drive.air,drive.land,drive.sea],route));
  const keySummary=el('small',drive.quick,'driver-key-summary');keySummary.id='driver-key-summary';s.append(keySummary);
  const pref=el('div',null,'prefBtns');
  const mapChoices=landOptions(selectedMap),fixedPickup=selected.fixedLandVehicle===PICKUP;
  pref.append(el('h3',fixedPickup?'本图陆车':'落地首选'));
  if(mapChoices){
   const lbl='dispatch-land-note';
   for(const choice of mapChoices){
    const id=choice===ATV?'trail-atv':'pickup-v04',car=VID.get(id);
    const opt=button(car.name,()=>{
     const saved=mapFleet.choose(selectedMap,choice);
     pickVehicle(id);render();if(!saved.persistent)feedback('载具仅在这次打开时记住；浏览器未确认写入。',true);
     $('pref-'+id)?.focus({preventScroll:true});
    },{id:'pref-'+id,pressed:mapFleet.selected(selectedMap)===choice});
    opt.setAttribute('aria-describedby',lbl);opt.prepend(glyph(rideIcon[car.kind]));pref.append(opt)
   }
   pref.append(el('p',mapFleet.selected(selectedMap)===ATV?'穿柜捷径 · 左侧窄门':'外堤较快；穿柜时走右侧绕行','dispatch-land-note'));pref.lastElementChild.id=lbl;
   pref.classList.add('map-fleet');
  }else if(fixedPickup){
   // These existing map sessions mount only their original pickup. This
   // preview is not an editable land preference for a different map.
   const opt=button('重装皮卡 · 固定',()=>{pickVehicle('pickup-v04');$('pref-2')?.focus({preventScroll:true})},
    {id:'pref-2',pressed:true,label:'查看本图固定陆车重装皮卡'});
   const note=el('p','本图固定使用皮卡。查看载具不会改变三岛的落地首选。','dispatch-land-note');
   note.id='dispatch-land-note';opt.setAttribute('aria-describedby',note.id);
   opt.prepend(glyph(rideIcon[2]));pref.append(opt,note);pref.classList.add('map-fleet');
  }else if(selectedMap==='islands')for(const [k,n] of [[1,'疾风摩托'],[2,'重装皮卡']]){
   const opt=button(n,()=>{
    const r=progress.setPreferredLand(k);state=r.state;
    pickVehicle(VEHICLEDATA.find(x=>x.kind===k).id);render();changed(r,'起飞时驾驶云隼，落地后仍可更换。','未能调整首选载具。');
    $('pref-'+k)?.focus();
   },{id:'pref-'+k,pressed:preferred()===k});opt.prepend(glyph(rideIcon[k]));pref.append(opt)
  }
  s.append(pref);
  if(selectedMap==='tidal-port'){
   {
    const box=el('div',null,'intercept-brief'),id='tidal-manual-dock-trial',manual=selectedManualDock();
    const toggle=button(manual?'B2 换艇：手动确认':'B2 换艇：自动（原规则）',()=>{
     const saved=manualDockPreference.select(!manual);render();
     if(!saved)feedback('只在本次打开时记住 B2 换艇选择，浏览器未确认写入。',true);
     $(id)?.focus({preventScroll:true});
    },{id,pressed:manual});
    const scope=mapFleet.selected(selectedMap)===ATV?'atv':'pickup',confirm=keyLabel?.('interact',scope)||'交互键',stop=keyLabel?.('brake',scope)||'刹车键';
    const help=el('small',manual?'驶入 B2 青框，'+stop+' 完全停稳，再按 '+confirm+' 确认换艇；不确认可继续驾驶或倒回。追缉时间照常。':'默认低速入框自动换艇。可选择手动停稳、自己确认，时间与奖励规则不变。');
    help.id=id+'-note';toggle.setAttribute('aria-describedby',help.id);box.append(toggle,help);s.append(box);
   }
   if(mapFleet.selected(selectedMap)!==ATV){
    const box=el('div',null,'intercept-brief'),id='tidal-rapier-pickup-trial';
    const toggle=button(rapierPickupTrial?'真实物理皮卡：已开':'真实物理皮卡：试用',()=>{
     rapierPickupTrial=!rapierPickupTrial;render();$(id)?.focus({preventScroll:true});
    },{id,pressed:rapierPickupTrial});
    const help=el('small','只替换本次追缉的皮卡陆段；港区连通硬地和实际静态实体参与物理。请提早刹车；原 65 秒、换艇和奖励规则不变。');
    help.id=id+'-note';toggle.setAttribute('aria-describedby',help.id);box.append(toggle,help);s.append(box);
   }else{
    const box=el('div',null,'intercept-brief'),id='tidal-atv-connected-land-trial',enabled=selectedATVConnected();
    const toggle=button(enabled?'ATV 连通硬地：已开':'ATV 连通硬地：试用',()=>{
     const saved=atvConnectedPreference.select(!enabled);render();
     if(!saved)feedback('只在本次打开时记住 ATV 连通硬地选择，浏览器未确认写入。',true);
     $(id)?.focus({preventScroll:true});
    },{id,pressed:enabled});
    const help=el('small','原 ATV 动力与操作不变；开启后可自主驶入港区连通混凝土，真实边缘和静态实体仍会阻挡。原 65 秒、信标、B2 与奖励不变。');
    help.id=id+'-note';toggle.setAttribute('aria-describedby',help.id);box.append(toggle,help);s.append(box);
   }
   {
    const box=el('div',null,'intercept-brief'),id='tidal-rapier-ski-trial',enabled=selectedRapierSki();
    const toggle=button(enabled?'真实物理摩托艇：已开':'真实物理摩托艇：试用',()=>{
     const on=!selectedRapierSki();
     if(on)interceptTrial=false;
     const saved=rapierSkiTrial.select(on);render();onRulesChange?.();
     if(!saved)feedback('只在本次打开时记住真实物理艇选择，浏览器未确认写入。',true);
     $(id)?.focus({preventScroll:true});
    },{id,pressed:enabled});
    const help=el('small','仅替换摩托艇海段，不改陆车。艇由刚体受力驱动；对手沿用原 AI，满足资格后须实碰。海浪仅画面；不与对手反制混用。');
    help.id=id+'-note';toggle.setAttribute('aria-describedby',help.id);box.append(toggle,help);s.append(box);
   }
   const opt=el('div',null,'intercept-brief');
   const b=button(interceptTrial?'对手反制：已开':'试开对手反制',()=>{
    interceptTrial=!interceptTrial;if(interceptTrial){contactTrial=false;if(rapierSkiTrial.read())rapierSkiTrial.select(false);}render();onRulesChange?.();$('intercept-trial')?.focus({preventScroll:true});
   },{id:'intercept-trial',pressed:interceptTrial});
   b.setAttribute('aria-describedby','intercept-intro');
   const help=el('small','仅外海试行，限标准 '+LIMIT+' 秒。按提示换侧，可先减速留出转向时间。');help.id='intercept-intro';
   opt.append(b,help);s.append(opt);
   if(!interceptTrial){
    const assist=el('div',null,'intercept-brief');
    const extra=button('新手追缉 · '+ASSISTED_LIMIT+' 秒',e=>dispatch(e,true),{id:'tidal-assisted-launch',disabled:!planned});
    const explanation=el('small','只多 '+(ASSISTED_LIMIT-LIMIT)+' 秒追缉时间；潮窗仍为 '+TIDE+' 秒，原回收与奖励条件不变。');
    explanation.id='tidal-assisted-about';extra.setAttribute('aria-describedby',explanation.id);assist.append(extra,explanation);s.append(assist);
    const physical=el('div',null,'intercept-brief');
    const contact=button(selectedPhysicalFinish()?'实碰回收：已开':'实碰回收：试验',()=>{
     contactTrial=!contactTrial;render();onRulesChange?.();$('tidal-contact-trial')?.focus({preventScroll:true});
    },{id:'tidal-contact-trial',pressed:selectedPhysicalFinish(),disabled:selectedRapierSki()});
    const detail=el('small',selectedRapierSki()?'真实物理艇使用实碰回收，须先两次缓速或让目标艇失力。':'先两次缓速或让目标艇失力，再让艇身实际接触。关闭则按原规则接近回收。');
    detail.id='tidal-contact-about';contact.setAttribute('aria-describedby',detail.id);physical.append(contact,detail);s.append(physical)
   }
  }else if(selectedMap==='islands'&&prepareOriginalContact){
   const id='islands-contact-trial',selected=originalContact==='on',loading=originalContact==='loading';
   const box=el('div',null,'intercept-brief');
   const control=button(selected?'外湾实碰回收：已开':loading?'正在准备…点击取消':'外湾实碰回收：试验',async()=>{
    const request=++originalContactTicket;
    const refreshChoice=()=>{
     if(open&&selectedMap==='islands'&&tab==='brief'){
      const hadFocus=document.activeElement?.id===id;render();
      if(hadFocus)$(id)?.focus({preventScroll:true});
     }
    };
    if(originalContact!=='off'){originalContact='off';refreshChoice();return;}
    originalContact='loading';refreshChoice();
    let ready=false;try{ready=await prepareOriginalContact();}catch{}
    if(request!==originalContactTicket)return;
    originalContact=ready?'on':'off';refreshChoice();
    if(!ready&&open&&selectedMap==='islands')feedback('实碰回收未能准备，传统回收仍可用。',true);
   },{id,pressed:selected});
   const detail=el('small','只影响本局海上回收。仍需两次缓速或让目标艇失力，然后让两艇实际接触；关闭保持传统回收。');
   detail.id='islands-contact-about';control.setAttribute('aria-describedby',detail.id);box.append(control,detail);s.append(box);
  }else if(physicalTrialLabels.has(selectedMap)){
   const physical=el('div',null,'intercept-brief'),kind=physicalTrialLabels.get(selectedMap),id=kind+'-contact-trial';
   const enabled=otherPhysicalTrials.has(selectedMap);
   const contact=button(enabled?'实碰回收：已开':'实碰回收：试验',()=>{
    if(enabled)otherPhysicalTrials.delete(selectedMap);else otherPhysicalTrials.add(selectedMap);
    render();$(id)?.focus({preventScroll:true});
   },{id,pressed:enabled});
   const copy={reef:'仍需两次缓速或让目标艇失力，再在可通航水域实际碰到艇身。浅礁仍会触底；关闭则按原规则接近回收。',
    ridge:'仍需两次缓速或让目标艇失力，再实际碰到艇身。保留水流、浅岸和原有障碍；关闭则按原规则接近回收。',
    polar:'先确认真艇，再两次缓速或让真艇失力并实碰。未识别或假艇不计；关闭则按原规则接近回收。'};
   const detail=el('small',copy[kind]);detail.id=kind+'-contact-about';
   contact.setAttribute('aria-describedby',detail.id);physical.append(contact,detail);s.append(physical)
  }
  const help=el('div',null,'started');
  if(guideEnabled?.()){
    const tip=el('div',null,'assist-nudge');
    const pilotKey=id=>keyLabel(id,'flight');
    const steer='按 '+pilotKey('gas')+' 加速，用 '+pilotKey('left')+' / '+pilotKey('right')+' 转向，'+pilotKey('up')+' / '+pilotKey('down')+' 升降。';
    const approach=selectedMap==='islands'
     ?'先追近目标，再按 '+pilotKey('action')+'；也可等对手完成三圈。返航对正跑道后，按机坪提示用 '+pilotKey('interact')+' 确认降落。'
     :'自行穿越信标；用 '+pilotKey('brake')+' 减速，进青框停稳后按 '+pilotKey('interact')+' 下机。';
    tip.append(note('deskGuide','起飞提示','第一次出发',[
      steer+approach,
      '完整键位可按 '+keyLabel('help')+' 查看，或点右上角的操作指南。'
    ]));
    tip.append(button('×',()=>{hideGuide?.();render();$('go')?.focus({preventScroll:true})},{id:'skipGuide',label:'隐藏起飞提示，可在设置中恢复'}));
    help.append(tip)
  }
  const bindings=button('自定义键位',()=>showBindings?.(),{id:'deskBindings',cls:'binding-open'});bindings.prepend(glyph('keys'));help.append(bindings);
  s.append(help);
  return s
 }
 function shop(){
  const s=root('涂装商城','南部码头','');
  s.append(note('paintTerms','涂装规则','只用追缉点',['成功追回一件物品可得 100 点。只试色不会扣点，兑换后需到仓库装备。','所有涂装只改变外观，不改变速度、耐久或碰撞。']));
  const list=el('div',null,'deck-rows');
  for(const item of catalog){
   const owned=state.owned.includes(item.id);const canBuy=state.balance>=item.price&&!owned
   const {wrapper,actions}=row(item.name,VID.get(item.vehicleId).name,{p:item.palette,price:owned?'已入仓':item.price+' 点'})
   actions.append(button('试色',()=>{pickVehicle(item.vehicleId,{preview:item.id});feedback('仅供预览，尚未装备。')},{id:'try-'+item.id}));
   actions.append(button(owned?'已兑换':'兑换',()=>{
     const reply=progress.purchase(item.id);if(reply.state)state=reply.state;
     pickVehicle(item.vehicleId,{preview:item.id});render();
     changed(reply,reply.code==='already-owned'?'已在仓库，未重复扣除。':'兑换成功，已入仓。到仓库装备后才会用于下一局。','兑换未完成。');
     $('try-'+item.id)?.focus();
   },{id:'buy-'+item.id,cls:'buy',disabled:!canBuy,label:'兑换 '+item.name+'，'+item.price+' 点'}))
   wrapper.dataset.item=item.id;list.append(wrapper)
  }
  s.append(list);
  if(catalog.some(x=>!state.owned.includes(x.id))&&state.balance<Math.min(...catalog.filter(x=>!state.owned.includes(x.id)).map(x=>x.price)))s.append(el('p','追缉点不足，可以先试色。','deck-note'))
  return s
 }
 function garage(){
  const s=root('载具仓库','南部码头','装备后，下次出发就会换上。')
  const list=el('div',null,'deck-rows')
  for(const data of VEHICLEDATA){

   if(data.kind===6){
    const {wrapper,actions}=row(data.name,'潮汐货港可驾驶 · 其他行动地图仅预览');
    actions.append(button('查看',()=>pickVehicle(data.id),{id:'look-default-trail-atv'}));wrapper.dataset.vehicle=data.id;list.append(wrapper);continue
   }
   const owned=catalog.filter(x=>x.vehicleId===data.id&&state.owned.includes(x.id));
   for(const item of [null,...owned]){
    const active=state.equipped[data.id]===(item?.id||null);
    const {wrapper,actions}=row(data.name,item?.name||'原设涂装',{p:item?.palette})
    const tag=item?.id||('default-'+data.id);
    actions.append(button('查看',()=>{pickVehicle(data.id,{preview:item?.id??'default'});feedback('正在看'+data.name+' · '+(item?.name||'原设涂装'))},{id:'look-'+tag}));
    actions.append(button(active?'已装备':'装备',()=>{
      const r=progress.equip(data.id,item?.id||null);if(r.state)state=r.state
      if(r.ok)pickVehicle(data.id)
      render();changed(r,'已装备 '+(item?.name||'原设涂装')+'，下一局会使用。','装备未完成。');
      $('look-'+tag)?.focus();
    },{id:'equip-'+tag,cls:'equip',disabled:active,current:active,label:'装备 '+(item?.name||'原设涂装')}))
    wrapper.dataset.vehicle=data.id;list.append(wrapper)
   }
  }
  if(!state.owned.length)s.append(el('p','原四台载具的涂装可去商城试色；ATV 暂只提供原设外观。','deck-empty'));
  s.append(list);return s;
 }
 function download(){
  const text=progress.exportSave(),q=progress.getStorageStatus();
  const blob=new Blob([text],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=el('a')
  a.href=url;a.download='群岛追缉-本地进度.json';a.hidden=true;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  // Show the newly read progress and preserve the export button's keyboard focus.
  render();$('exportSave')?.focus({preventScroll:true});
  const incomplete=['external-save-conflict','unsupported-version','corrupt-save','storage-unavailable'].includes(q.code);
  const warn=incomplete||!q.persistent||q.code!=='ready';
  feedback((incomplete?'无法核对全部本地记录，仅发起当前页面可用进度的下载。':'存档已发起下载。请保管 JSON 文件。')+(warn?' '+saveMessage(q):''),warn)
 }
 function saveTab(){
  const s=root('本地存档','仅此设备，不需账号',status());
  const record=el('div',null,'deck-summary-box')
  for(const [k,v] of [['完成局数',state.stats.runs],['成功回收',state.stats.wins],['最快成功尝试',formatTime(state.stats.bestTimeMs)]]){
   const d=el('div');d.append(el('label',k),el('b',v));record.append(d)
  }
  s.append(record,el('p','最近结果：'+outcome()+'。码头重试按新的尝试计时。','deck-note'))
  const actions=el('div',null,'deck-actions');
  actions.append(button('导出 JSON',download,{id:'exportSave'}),button('选择 JSON 恢复进度',()=>input.click(),{id:'chooseImport'}));s.append(actions)
  s.append(note('saveInstructions','合并与续玩','本地档案',['导入会合并涂装、收藏与结算。同一局只计一次，不重复发放点数或藏品。文件仅在当前浏览器读取。','未完成的追缉不会跨刷新续跑。重新打开会先回到码头备战。']));

  if(pending){
   const ask=el('div',null,'deck-row');ask.append(el('b','待合并：'+pending.name),el('p','将导入成绩、涂装、收藏和首选信息。不会删除此设备已有的记录。','deck-note'));
   const pa=el('div',null,'deck-actions');
   pa.append(button('确认合并',()=>{const r=progress.importSave(pending.text);pending=null;if(r.state)state=r.state;
    previewId=null;render();changed(r,'进度已合并；重复记录没有重复奖励。','合并失败，原档未改变。');$('chooseImport')?.focus();
   },{id:'confirmImport',cls:'primary'}),button('取消',()=>{pending=null;render();$('chooseImport')?.focus()},{id:'cancelImport'}));ask.append(pa);s.append(ask)
  }
  return s
 }
 input.onchange=async()=>{
  const file=input.files?.[0];const token=++importToken;input.value='';
  if(!file)return;
  if(file.size>Math.max(1024*1024,Progress.MAX_SAVE_CHARS||0)){feedback('文件过大。这不是可用的游戏存档。',true);return}
  try{
   const saved=await file.text();
   if(token!==importToken||tab!=='save'||!open)return
   pending={name:file.name,text:saved};render();$('confirmImport')?.focus()
  }catch{feedback('读取文件失败。游戏原进度没有改变。',true)}
 }
 function render(){
  $('deck').dataset.map=selectedMap;
  planned=progress.peekNextTarget();state=progress.getState();$('credits').textContent=state.balance;
  for(const b of $('deck-tabs').children){const on=b.dataset.tab===tab;b.setAttribute('aria-current',on?'page':'false')}
  main.replaceChildren(tab==='garage'?garage():tab==='shop'?shop():tab==='save'?saveTab():tab==='collection'?room():brief());renderPreview();storageAlert();renderedProgressStatus=JSON.stringify(progress.getStorageStatus())
  const footer=$('deck-launch-slot');footer.hidden=tab!=='brief';footer.replaceChildren()
  if(tab==='brief'){
   if(selectedMap==='islands'&&onPractice){
    const invite=el('div',null,'practice-invite');
    const drill=button('练习换乘',onPractice,{id:'practice-launch'});
    drill.setAttribute('aria-describedby','practice-invite-policy');
    const policy=el('small','不计正式成绩或奖励');policy.id='practice-invite-policy';
    invite.append(drill);
    if(onFreePractice){
     const free=button('皮卡自由驾驶',onFreePractice,{id:'free-practice-launch',cls:'free-practice-button'});
     free.setAttribute('aria-describedby','practice-invite-policy');invite.append(free);
    }
    if(onBikePractice){
     const bike=button('摩托自由驾驶',onBikePractice,{id:'bike-practice-launch',cls:'free-practice-button'});
     bike.setAttribute('aria-describedby','practice-invite-policy');invite.append(bike);
    }
    if(onAirControlPractice){
     const intro=button('飞行操控入门 · 三步',onAirControlPractice,{id:'air-control-practice-launch',cls:'free-practice-button'});
     intro.setAttribute('aria-describedby','practice-invite-policy');intro.title='实际左右转向、双视角切换、观察原加力结束。不含降落，不计分。';invite.append(intro);
    }
    if(onAirPractice){
     const air=button('自由飞行 · 辅助降落',onAirPractice,{id:'air-practice-launch',cls:'free-practice-button'});
     air.setAttribute('aria-describedby','practice-invite-policy');air.title='原三岛·自主飞行，确认后由系统辅助落地';invite.append(air);
    }
    if(onManualAirPractice){
     const manual=button('白塔岛手动降落练习',onManualAirPractice,{id:'air-manual-practice-launch',cls:'free-practice-button'});
     manual.setAttribute('aria-describedby','practice-invite-policy');manual.title='自行下降、实际触地、保持在跑道内刹停；不自动落地';invite.append(manual);
    }
    if(onMarkedAirPractice){
     const park=button('白塔岛定点停机练习',onMarkedAirPractice,{id:'air-park-practice-launch',cls:'free-practice-button'});
     park.setAttribute('aria-describedby','practice-invite-policy');park.title='手动触地、滑入标记框，三轮入框且停稳后确认；不换乘';invite.append(park);
    }
    if(onPhysicalBikePractice){
     const physics=button('真实物理摩托练习',onPhysicalBikePractice,{id:'physical-bike-practice-launch',cls:'free-practice-button'});
     const info=el('small','码头机械练习 · 不展示骑手、不计分；驶过桥上黄线结束。');
     info.id='physical-bike-practice-policy';physics.setAttribute('aria-describedby',info.id);invite.append(physics,info);
    }
    if(onSkiPractice){
     const ski=button('摩托艇自由练习',onSkiPractice,{id:'ski-practice-launch',cls:'free-practice-button'});
     ski.setAttribute('aria-describedby','practice-invite-policy');invite.append(ski);
    }
    if(onSeaContactPractice){
     const contact=button('外湾实碰练习',onSeaContactPractice,{id:'contact-practice-launch',cls:'free-practice-button'});
     const about=el('small','外湾实碰：直接上艇；不计分、不入藏。');about.id='contact-practice-policy';
     contact.setAttribute('aria-describedby',about.id);
     contact.title='拾信标并两次有效减速，或让训练艇失力；实际碰到艇身并等停稳。';
     invite.append(contact,about);
    }
    invite.append(policy);footer.append(invite)
   }else if(selectedMap==='tidal-port'&&onATVPractice){
    const invite=el('div',null,'practice-invite');
    const drill=button('ATV 自由练习',onATVPractice,{id:'atv-practice-launch',cls:'free-practice-button'});
    const note=el('small','仅潮汐货港 · 不计正式成绩或奖励');note.id='atv-practice-policy';
    drill.setAttribute('aria-describedby',note.id);invite.append(drill);
    if(onATVGatePractice){
     const lesson=button('ATV 窄门与停车训练',onATVGatePractice,{id:'atv-gate-practice-launch',cls:'free-practice-button'});
     const about=el('small','现有左窄门前停车、低速通过、B2 全车停稳；无积分。正式追缉不要求选择这条路线。');about.id='atv-gate-practice-policy';
     lesson.setAttribute('aria-describedby',about.id);invite.append(lesson,about);
    }
    if(onPhysicalPickupPractice){
     const pickup=button('真实物理皮卡练习',onPhysicalPickupPractice,{id:'physical-pickup-practice-launch',cls:'free-practice-button'});
     pickup.setAttribute('aria-describedby',note.id);invite.append(pickup);
    }
    if(onPhysicalSkiPractice){
     const ski=button('真实物理摩托艇练习',onPhysicalSkiPractice,{id:'physical-ski-practice-launch',cls:'free-practice-button'});
     const about=el('small','从原码头直接上艇；静水浮力，浪只影响画面；不计分。');about.id='physical-ski-practice-policy';
     ski.setAttribute('aria-describedby',about.id);invite.append(ski,about);
    }
    if(onSkiControlPractice){
     const lesson=button('真艇操控入门 · 五步训练',onSkiControlPractice,{id:'ski-control-practice-launch',cls:'free-practice-button'});
     const about=el('small','自主起步、刹停、倒艇、转向、停稳；按真实物理反馈逐项达标，无积分。');about.id='ski-control-practice-policy';
     lesson.setAttribute('aria-describedby',about.id);invite.append(lesson,about);
    }
    note.textContent='潮港自由练习 · 不计成绩、不发奖励';invite.append(note);footer.append(invite);
   }
   const launch=button('',dispatch,{id:'go',cls:'launch',disabled:!planned||(selectedMap==='islands'&&originalContact==='loading')});
   launch.append(el('span',selectedMap==='tidal-port'?'开始追缉 · '+LIMIT+' 秒'+(rapierPickupTrial&&mapFleet.selected(selectedMap)!==ATV?' · 真实物理皮卡':'')+(selectedATVConnected()?' · ATV 连通硬地':'')+(selectedManualDock()?' · 手动换艇':''):'开始追缉'),el('small','ENTER','deck-action'),glyph('enter'));footer.append(launch)
  }
 }
 // The offline wallet can be shared by two game pages. Refresh only a
 // visible account page, via the existing checked read/merge. Never write
 // or replace the reviewed briefing target after another page draws one.
 function refreshOpenFromStorage(event=null){
  if(!open||$('deck').inert||!['shop','garage','collection','save'].includes(tab))return false;
  if(event?.type==='storage'&&(event.storageArea!==skiDisk||
    !(event.key===null||event.key===Progress.DEFAULT_KEY||event.key===Progress.DEFAULT_KEY+'.backup')))return false;
  progress.peekNextTarget(); // existing read-only checked progress refresh
  const next=progress.getState(),status=JSON.stringify(progress.getStorageStatus());
  if(JSON.stringify(next)===JSON.stringify(state)&&status===renderedProgressStatus)return false;
  const oldFocus=document.activeElement,owned=$('deck').contains(oldFocus),id=oldFocus?.id,scroll=main.scrollTop;
  render();main.scrollTop=scroll;
  if(owned&&!oldFocus.isConnected){
   const visible=n=>n&&!n.disabled&&!n.hidden&&n.getClientRects().length;
   let replacement=id?$(id):null;
   if(!visible(replacement)&&id?.startsWith('buy-'))replacement=$('try-'+id.slice(4));
   if(!visible(replacement)&&id?.startsWith('equip-'))replacement=$('look-'+id.slice(6));
   if(!visible(replacement))replacement=document.querySelector('#deck-tabs [data-tab="'+tab+'"]');
   if(visible(replacement))replacement.focus({preventScroll:true});
  }
  return true;
 }
 for(const b of $('deck-tabs').children)b.onclick=()=>selectTab(b.dataset.tab)
 $('deck-tabs').addEventListener('keydown',e=>{
  const set=[...$('deck-tabs').children],i=set.indexOf(e.target);if(i<0||!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  const j=e.key==='Home'?0:e.key==='End'?set.length-1:(i+(e.key==='ArrowRight'?1:set.length-1))%set.length;
  selectTab(set[j].dataset.tab,true)
 })
 for(const [index,car] of VEHICLEDATA.entries()){
  const b=button(car.short,()=>pickVehicle(car.id),{id:'preview-'+car.id});b.prepend(glyph(rideIcon[car.kind]));if(index<4)b.prepend(el('small',String(index+1)));b.dataset.vehicle=car.id;$('preview-vehicles').append(b)
 }
 $('preview-gallery-back').onclick=()=>{focus='vehicle';orbit=0;render();$('inspect-hunt')?.focus({preventScroll:true})};
 $('orbit-left').onclick=()=>rotation(-.36);$('orbit-right').onclick=()=>rotation(.36);
 $('preview-person').onclick=()=>{focus=focus==='vehicle'?'character':'vehicle';renderPreview();onLook?.()}
 function setOpen(next,{reenter=false,page='brief',specimen=null}={}){
  if(next!==open||reenter){putAway();open=next;
   $('deck').hidden=!open;document.body.classList.toggle('deck-mode',open);
   if(open){originalContact='off';originalContactTicket++;contactTrial=false;otherPhysicalTrials.clear();tab=page;selectedSpecimen=specimen;previewId=null;focus='vehicle';orbit=0;selected='air-A';render();feedback('');}
   else{pending=null;previewId=null;importToken++;document.body.classList.remove('vault-mode')}
  }
 }
 function key(e){
  if(['Enter','NumpadEnter','Space'].includes(e.code)&&e.target instanceof HTMLElement&&e.target.matches('button,input,select,a,[contenteditable]'))return false;
  if(e.code==='Escape'&&(tab==='collection'||focus==='target')){focus='vehicle';orbit=0;selectTab('brief',true);return true}
  if(tab!=='collection'&&/^Digit[1-4]$/.test(e.code)){pickVehicle(VEHICLEDATA[+e.code.at(-1)-1].id);return true}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')return rotation(e.code==='ArrowRight'?.26:-.26);
  if(['Enter','NumpadEnter'].includes(e.code)&&tab==='brief'&&planned){dispatch(e);return true}
  return false
 }
 const peek=()=>({kind:VID.get(selected).kind,vehicleId:selected,selected,preview:previewId,skin:previewId==='default'?null:entries.get(previewId||state.equipped[selected])||null,focus,orbit,tab,map:selectedMap,mapVehicle:mapFleet.selected(selectedMap),gallery:galleryView(),plannedTarget:planned?.targetId||null})
 return {progress,getState:()=>progress.getState(),newRunId:()=>Progress.newRunId(),preferred,entries,
  open:()=>open,key,setOpen,rotation,peek,launchRules,feedback,refreshOpenFromStorage,refreshState:()=>{state=progress.getState();if(open)render()},
  snapshot:()=>({...peek(),persistent:progress.getStorageStatus().persistent})
 };
}
