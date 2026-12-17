import {outerWave} from '../outer-sea-wave.mjs'
import {dressIslands} from './relief/islands.mjs';
import {banks} from './relief/banks.mjs';
import * as T from 'three'
import {atmosphere} from '../weather'
import {build,terrain,surface} from '../land'
import {nodes,roads} from '../routes'
import {vehicle,rider,cars} from '../../prototype/models'
import {getFleet,assetAnchor,seatName,vehicleScale} from './fleet/runtime.js'
import {makeParkingGuard} from './physics/parking.mjs'
import {ISLANDS,Mission,roadToDock} from './rules.mjs'
import {courseView} from './course-view.js'
import {ITEM_NAMES} from './course.mjs'
import {landVehicleFor} from './hub/map-fleet.mjs'
import {makeLobby,VEHICLEDATA,formatTime,el} from './hub/lobby'
import {createPreferences,resolution,QUALITY} from './hub/preferences'
import {bindAssist} from './hub/assist'
import {createBindings} from './hub/keybinds.mjs'
import {loadSpecimens,makeCargo,makeVault} from './vault-scene.js'
import {createDriveAudio} from './sfx.mjs'
import {scenarioFor,openScenario} from './maps/registry.mjs'
import {renderScenarioHud,dismissScenarioTip} from './maps/overlay.mjs'
import {bind as bindNote,putAway} from './hub/field-notes.js'
import {glyph} from "./hub/dock-ink.js"
import {driveSignal,engineBadge,createVehicleFeedback,feedbackEvent} from './feedback.mjs'
import {TICK,DOCK_END,AIR_EXIT_TIME,atApron,transferClock,finishDock,boardPhase,dockPhase,ease,canopyAngle,doorAngle} from './transfer.mjs'
import {STOP_Y,STAGING_TAXI,boardingPath,actorWalk,stageGround,cockpitCamera,standFromAircraft} from './apron'
import {initialBoot,poseOnSeat,seatXform,transferScenery,walking,handoverCamera,viewpoint} from './cinema'


const $=id=>document.getElementById(id), V=T.Vector3
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
const labels={A:'白塔岛',B:'云脊岛',C:'风轮岛',S:'山口',H:'崖壁公路',T:'货运道',F:'港城',N:'港城东口',P:'滨海道',D:'码头'}
const phaseNames={ready:'待起飞',air:'空中追击',landing:'迫降换乘',land:'陆地追缉',dock:'码头换艇',sea:'外湾追缉',paused:'暂停',won:'目标回收',lost:'接应离场'}
async function main(){
try{
const stageTimes={},mark=(name)=>stageTimes[name]=+performance.mark('relay-'+name).startTime.toFixed(2);mark('main');
const qa=location.hash==='#qa',preferences=createPreferences(),bindings=createBindings();let comfort=preferences.get(),assist=null,keyLabels={};
function updateKeyLabels(){keyLabels=Object.fromEntries(Object.keys(bindings.snapshot().bindings).map(k=>[k,bindings.label(k)]))}
updateKeyLabels();const kb=k=>keyLabels[k]||'';
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.025,6200)
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})
const resize=()=>{
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 renderer.setPixelRatio(resolution(comfort.quality,innerWidth,innerHeight,devicePixelRatio||1));
 renderer.setSize(innerWidth,innerHeight);
}
addEventListener('resize',resize);resize();mark('renderer')
const ambient=new T.HemisphereLight(0xfff8e4,0x7f99b5,2.2);scene.add(ambient)
const sun=new T.DirectionalLight(0xffe2b8,2);sun.position.set(5,9,-4);scene.add(sun)
const boot=(text)=>{const o=$('load-step');if(o)o.textContent=text;return new Promise(r=>setTimeout(r,0))}
await boot('生成原三岛地图与道路…')
mark('map-start');const sky=atmosphere(scene,{sun,ambient,terrain,surface}),land=build(scene,sky.land,mark);sky.set(1);mark('map')
const islandsAir=banks(scene,'islands');
const islandsReliefReady=dressIslands(scene,surface,sky.land).catch(error=>{console.warn('岩面细节未可用，继续加载原路网',error);return null;});
await boot('载入道具、车辆与人物模型…')
mark('course-start');const course=await courseView(scene);mark('course');let weatherIndex=1
const weather=['晴空','落日','雾海'];
const mapWeatherLabel=()=>liveMap?.definition.atmosphereLabel?.(liveMap.fog(),comfort.reduce)||(liveMap?.fog()?'天气：海雾':'天气：晴空');
function stepWeather(){if(liveMap){liveMap.toggleFog();$('weatherToggle').textContent=mapWeatherLabel();mapDrawDirty=true;return}weatherIndex=(weatherIndex+1)%3;sky.set(weatherIndex);$('weatherToggle').textContent='天气：'+weather[weatherIndex]}
const mission=new Mission({terrain}),transfer=transferClock()
let liveMap=null,mapLoading=false,mapStage='',mapsCreated=0,mapsReleased=0,mapDrawDirty=false;
let mapDimensions='';
let shoalArt=true;if(qa){
 window.relayShoreLayers=(landOn,swashOn)=>{shoalArt=!!landOn;sky.shoreSwash?.(!!swashOn);};
 window.relayShoreStatus=()=>land.shoal?.stats();
}
const activeStage=()=>liveMap?liveMap.modelState().view:mission.stage;

let dockSkip=false,snapNext=false,dockAudit=null,visualTransfer=null,landPlans=new Map(),interactHeld=false
const standard=(c,s)=>new T.MeshStandardMaterial({color:c,roughness:.76,metalness:s||0})
mark('fleet-start');const fleet=await getFleet({riderFallback:rider});mark('models')
mission.parking=await makeParkingGuard(fleet.models[0]);

await boot('载入六件追缉实物…');
const specimens=await loadSpecimens(),cargo=makeCargo(specimens),vault=makeVault(specimens);mark('specimens')
const modelMaps=fleet.models,people=fleet.characters,avatars=fleet.transfers
const launchPts=[[749,444],[754,446]],aprons=transferScenery(scene,launchPts,sky.land)
for(const o of avatars)scene.add(o)
const my=Object.entries(modelMaps[0]),bad=Object.entries(modelMaps[1])
for(const [,mesh] of [...my,...bad])scene.add(mesh)
sky.bindOptics?.(land.quay,modelMaps.map(m=>m[5]));
for(const set of people)for(const person of Object.values(set))scene.add(person)
const crate=cargo.root;scene.add(crate);let cargoStage='none';
function contact(alpha=97) {
 const N=48,bytes=new Uint8Array(N*N*4)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const d=Math.hypot((i+.5-N/2)/(N/2),(j+.5-N/2)/(N/2));
  const k=4*(j*N+i);bytes[k]=17;bytes[k+1]=20;bytes[k+2]=26;bytes[k+3]=Math.round(alpha*clamp(1-d,0,1)**1.3);
 }
 const tex=new T.DataTexture(bytes,N,N);tex.needsUpdate=true;tex.magFilter=T.LinearFilter;
 const o=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
 o.visible=false;scene.add(o);return o
}
const contacts=[contact(),contact()],bootsContact=contact()
const rescue=vehicle(3,true);scene.add(rescue);rescue.visible=false;rescue.scale.setScalar(.64)
const nav=new T.Group()
const board=new T.Mesh(new T.TorusGeometry(.98,.05,8,32),new T.MeshBasicMaterial({color:0xffc453}))
board.rotation.x=Math.PI/2;nav.add(board);nav.visible=false;scene.add(nav)
const ray=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V()]),new T.LineBasicMaterial({color:0x63fff1,transparent:true,opacity:.8}))
ray.frustumCulled=false;ray.visible=false;scene.add(ray)
const keys=new Set(),fixedGameplay=new Set(['Digit1','Digit2','Escape','Enter','NumpadEnter'])
let last=performance.now(),assetDt=0,clock=0,prev='',lostAt=0,look=new V(),did=false
const vk=id=>keys.has(bindings.code(id));
function controls(){
 return {gas:vk('gas'),brake:vk('brake'),left:vk('left'),right:vk('right'),up:vk('up'),down:vk('down'),
  action:vk('action'),interact:vk('interact')||keys.has('Space'),select:vk('select'),reverse:vk('reverse'),jam:vk('jam'),
  bike:keys.has('Digit1'),truck:keys.has('Digit2'),use:vk('use'),resetHold:vk('resetHold')}
}
let resumeFocus=null,focusReturn=false,followHeading=null,followMode=''
const audio=createDriveAudio(),driverFeedback=createVehicleFeedback();
let audioFocus=!document.hidden, audioStage='',audioRevision=0;
let signal={type:null,speed:0,throttle:0,reverse:false},audioEvent=null;
function audioSettings(){audio.setSetting({enabled:comfort.sound,volume:comfort.soundLevel})}
function audioForeground(){return audioFocus&&!document.hidden&&!contextLost}
function audioSync(){
 if(liveMap){
  const a=liveMap.modelState(),enabled=audioForeground()&&a.view==='run',input=controls();
  audio.setActive(enabled);
  const type=({air:'air',land:a.landVehicle==='trail_atv'?'bike':'truck',sea:'ski'})[a.phase]||null;
  signal={type:enabled?type:null,speed:enabled&&type?clamp(Math.abs(a.v)/liveMap.definition.pace[type],0,1):0,
   throttle:enabled&&type&&(input.gas||a.reversing)?1:0,reverse:!!a.reversing};
  audio.update(signal);if(enabled)audio.countdown(a.left);return;
 }
 const st=mission.stage,front=audioForeground(),enabled=front&&!['paused','won','lost'].includes(st);
 audio.setActive(enabled);
 signal=enabled?driveSignal(st,mission.player,controls(),mission.stalled,mission.startGrace):
  {type:null,speed:0,throttle:0,reverse:false};
 audio.update(signal);
 if(st==='sea'&&enabled)audio.countdown(Math.max(0,(7200-mission.seaTicks)/60));
 else if(st!=='paused'&&st!=='sea'&&audioStage==='sea')audio.countdown(null);
 if(st!=='paused')audioStage=st;
}
function maybeUnlock(e,confirm=false){
 if(!inputReady||!e?.isTrusted||e.repeat||!comfort.sound||comfort.soundLevel===0||!audioForeground())return;
 const rev=audioRevision;
 try{
  const request=audio.enableFromGesture(e);
  if(confirm)Promise.resolve(request).then(ok=>{
   if(ok!==false&&rev===audioRevision&&comfort.sound&&comfort.soundLevel>0&&audioForeground()&&activeStage()!=='paused')audio.play('confirm')
  }).catch(()=>{})
 }catch{}
}
function ensureFocus(node){if(node&&document.contains(node)&&node.getClientRects().length)node.focus({preventScroll:true})}
$('view').tabIndex=-1;
function pause(){
 keys.clear();
 if(liveMap){
  if(liveMap.pause()){resumeFocus=document.activeElement;mapDrawDirty=true}
  else if(liveMap.resume()){focusReturn=true;mapDrawDirty=true}
  audioSync();return
 }
 const before=mission.stage;
 if(!['ready','lost','won','paused'].includes(before))resumeFocus=document.activeElement;
 mission.pause();audioSync();
 if(before==='paused'&&mission.stage!=='paused')focusReturn=true;
}
let run=null,settled=null,activeEquipped={},inputReady=false
const lobby=makeLobby({onLaunch:launch,onLook:()=>{},mapSpec:scenarioFor,keyLabel:kb,showBindings:()=>assist.showBindings(document.activeElement),guideEnabled:()=>comfort.guide,
 onMap:()=>assist?.sync(),showGuide:()=>assist.show('guide',document.activeElement),hideGuide:()=>assist.apply({guide:false})})
assist=bindAssist(preferences,{stage:activeStage,map:()=>liveMap?.id||lobby.peek().map,bindings,keyLabel:kb,clearHeld:()=>keys.clear(),
 pauseForBinding:()=>{keys.clear();if(!['ready','paused','won','lost'].includes(activeStage()))pause()},
 onBindingsChange:()=>{keys.clear();driverFeedback.reset();updateKeyLabels();lobby.refreshState()},onChange:(next,old,e)=>{
 comfort=next;
 if(next.harborPhoto&&!next.classicSea&&!next.reduce&&next.quality!=='low')sky.preparePort?.(true);
 if(old.quality!==next.quality)resize();
 if(liveMap&&old.reduce!==next.reduce){mapDrawDirty=true;$('weatherToggle').textContent=mapWeatherLabel()}
 if(old.sound!==next.sound||old.soundLevel!==next.soundLevel){audioRevision++;audioSettings();audioSync();}
 if(next.sound&&(!old.sound||old.soundLevel===0&&next.soundLevel>0))maybeUnlock(e,!old.sound);
 if(old.guide!==next.guide)lobby.refreshState();
}})
bindNote($('info'),$('guide'));
$('audio').onclick=e=>assist.apply({sound:!comfort.sound},e);
for(const type of ['pointerdown','pointerup','keydown'])addEventListener(type,e=>maybeUnlock(e),true)
audioSettings();

function huntMessage(reply){
 const notices={
  'target-changed':'下一件目标已更新。核对实物后，再按一次「开始追缉」。',
  'invalid-retry':'无法继续这次重试。返回备战，再开始一次新追缉。',
  'history-full':'本地记录已满。这次没有扣点或开启新追缉。',
  'rotation-full':'暂时无法派发新目标；原记录未改变。'
 };
 const message=notices[reply?.code]||'这次未开启追缉，原记录未改变。';
 if(!liveMap&&mission.stage==='ready'){lobby.refreshState();lobby.feedback(message,true);ensureFocus($('go'))}
 else{writeText($('resultIssue'),message);$('resultIssue').hidden=false}
}
function planHunt({expectedTargetId,retryOf}={}){
 const reply=lobby.progress.beginHunt({id:lobby.newRunId(),...(expectedTargetId?{expectedTargetId}:{}),...(retryOf?{retryOf}:{})});
 if(!reply.ok||!reply.target||!specimens.has(reply.targetId)){huntMessage(reply);return null}
 return reply
}
function newAttempt(hunt){
 driverFeedback.reset();audio.countdown(null);audioStage='';dockSkip=false;dockAudit=null;transfer.reset();snapNext=false;landPlans.clear();interactHeld=false;
 run={id:hunt.id,start:mission.tickNo,targetId:hunt.targetId,target:hunt.target,isRetry:!!hunt.isRetry};
 activeEquipped=lobby.getState().equipped;settled=null;cargo.set(run.targetId);$('resultIssue').hidden=true
}
const targetName=()=>run?.target?.name||'追缉实物';
function startFlight(kind,hunt){
 if(!stageTimes['launch'])mark('launch');
 keys.clear();assist.close(false);mission.landPick=kind===2?2:1;newAttempt(hunt);mission.go();lobby.setOpen(false);ensureFocus($('view'))
}
function launch(kind=lobby.preferred(),expectedTargetId,map='islands',mapVehicle=null,intercept=false){
 if(!inputReady||contextLost||liveMap||mapLoading||mission.stage!=='ready')return
 const scenario=scenarioFor(map);
 if(scenario){loadMapScenario(scenario,expectedTargetId,landVehicleFor(map,mapVehicle),map==='tidal-port'&&intercept===true);return}
 const hunt=planHunt({expectedTargetId});if(hunt)startFlight(kind,hunt)
}
async function loadMapScenario(scenario,expectedTargetId,mapVehicle,intercept=false){
 mapLoading=true;keys.clear();assist.close(false);$('deck').inert=true;$('labels').inert=true;
 $('load').hidden=false;let made=null;
 try{
  await boot('准备'+scenario.label+'：路线、地形与碰撞…');
  made=await openScenario(scenario,renderer);mapsCreated++;
  if(!inputReady||contextLost)return
  const hunt=planHunt({expectedTargetId});if(!hunt)return
  liveMap=made;made=null;startScenario(hunt,mapVehicle,intercept)
 }catch(e){
  if(!contextLost){lobby.refreshState();lobby.feedback(scenario.label+'未能加载，可返回三岛。已取得的进度不受影响。',true)}
  console.error(e);
 }finally{
  if(made){made.dispose();mapsReleased++}
  mapLoading=false;
  if(!contextLost){$('load').hidden=true;$('deck').inert=false;$('labels').inert=false;if(!liveMap)ensureFocus($('go'))}
 }
}
function startScenario(hunt,mapVehicle=run?.mapVehicle??null,intercept=run?.intercept??false){
 keys.clear();assist.close(false);newAttempt(hunt);
 run.mapId=liveMap.id;run.mapVehicle=mapVehicle;run.intercept=liveMap.id==='tidal-port'&&intercept===true;
 liveMap.start(run.targetId,activeEquipped,k=>lobby.entries.get(k),{landVehicle:mapVehicle,intercept:run.intercept});
 mapDrawDirty=true;mapStage='';prev='';mapDimensions='';
 document.body.dataset.activeMap=liveMap.id;
 $('weatherToggle').textContent=mapWeatherLabel();
 lobby.setOpen(false);assist.sync();ensureFocus($('view'));
}
function stopScenario(){
 if(!liveMap)return;
 liveMap.dispose();liveMap=null;mapsReleased++;mapStage='';mapDimensions='';
 delete document.body.dataset.activeMap;prev='';
 $('tidal-choice').hidden=true;$('map-route-info').hidden=true;
 $('weatherToggle').textContent='天气：'+weather[weatherIndex];
 $('view').setAttribute('aria-label','群岛追缉 3D 实况');audio.countdown(null)
}
function returnToDeck({page='brief',specimen=null}={}){
 sky.releaseOptics?.();keys.clear();assist.close(false);stopScenario();mission.reset();transfer.reset();landPlans.clear();interactHeld=false;dockSkip=false;dockAudit=null;driverFeedback.reset();audio.countdown(null);audioSync();
 if(run)lobby.progress.abandonHunt(run.id);
 run=null;settled=null;cargo.set(null);vault.clear();cargoStage='none';
 lobby.setOpen(true,{reenter:true,page,specimen});
 ensureFocus(page==='collection'?$('treasure-'+specimen)||$('vault-tab'):$('go'))
}
function restartFromAir(){
 if(!inputReady||contextLost||mapLoading)return;
 const hunt=planHunt();if(!hunt)return;
 if(liveMap){startScenario(hunt);return}
 sky.releaseOptics?.();mission.reset();startFlight(lobby.preferred(),hunt)
}
function checkpoint(){
 if(!run||!inputReady||contextLost)return;
 const hunt=planHunt({retryOf:run.id});if(!hunt)return;
 if(liveMap){startScenario(hunt);return}
 keys.clear();assist.close(false);mission.retry();newAttempt(hunt);lobby.setOpen(false);ensureFocus($('view'))
}
function handleStage(){
 const st=activeStage();
 if(st==='paused')pause();
 else if(st==='lost')checkpoint();
 else if(st==='won')returnToDeck()
}
function settle(){
 if(!run||settled||!['won','lost'].includes(mission.stage))return;
 const win=mission.stage==='won';
 const locationId=win?(mission.reason==='sea-recovery'?'sea:outer-bay':'land:'+(mission.player.road||mission.island)):null;
 const input={id:run.id,outcome:mission.stage,reason:mission.reason,timeMs:Math.round(Math.max(0,mission.tickNo-run.start)*(1000/60)),
  targetId:run.targetId,...(locationId?{locationId}:{})};
 recordSettlement(input)
}
function recordSettlement(input){
 const receipt=lobby.progress.settleRun(input);
 settled={...input,points:receipt.reward||0,code:receipt.code,persistent:receipt.persistent,ok:receipt.ok,
  discovery:receipt.discovery,firstLocation:receipt.specimen?.firstLocation??null,collectionCount:receipt.specimen?.count??0};
 lobby.refreshState()
}
$('resultAction').onclick=handleStage;
$('resultBack').onclick=()=>returnToDeck();
$('resultCollection').onclick=()=>{if(settled?.ok&&settled.outcome==='won')returnToDeck({page:'collection',specimen:settled.targetId})};
$('pause').onclick=pause;$('weatherToggle').onclick=stepWeather;$('restart').onclick=restartFromAir;
for(let i=1;i<=2;i++)$('tidal-route-'+i).onclick=()=>{liveMap?.choose(i);ensureFocus($('view'))};
const stageCanvas=$('view');let dockDrag=null
stageCanvas.addEventListener('pointerdown',e=>{
 if(liveMap||mapLoading||mission.stage!=='ready')return;
 dockDrag=e.clientX;try{stageCanvas.setPointerCapture(e.pointerId)}catch{}
})
stageCanvas.addEventListener('pointermove',e=>{if(dockDrag!==null&&mission.stage==='ready'){lobby.rotation((e.clientX-dockDrag)*.009);dockDrag=e.clientX}})
for(const k of ['pointerup','pointercancel','lostpointercapture'])stageCanvas.addEventListener(k,()=>dockDrag=null);
lobby.setOpen(true);$('deck').inert=true;$('labels').inert=true;mark('controls-built')
function chooseLand(input){
 if(input.select&&!mission.previous.select)mission.landPick=3-mission.landPick;
 if(input.bike)mission.landPick=1;
 if(input.truck)mission.landPick=2;
}
function boardLand(){
 const pick=mission.landPick;
 if(!atApron(mission)||!transfer.exit?.ready||transfer.land)return false;
 const plan=landingPlans(pick),started=transfer.start(mission,pick,plan.path.duration);
 if(started){keys.clear();assist.close(false);ensureFocus($('view'))}
 if(started&&comfort.reduce){transfer.advanceLand(mission,0,true);commitLand(pick,true)}
 return started
}
function commitLand(pick,skip=false){
 if(!atApron(mission))return;
 snapNext=!!skip;
 mission.previous={...mission.previous,interact:false};
 mission.step(TICK,{interact:true,bike:pick===1,truck:pick===2});
}
function skipTransfer(){
 if(!transfer.skip(mission))return;
 if(mission.stage==='dock')dockSkip=true;
 snapNext=true;keys.clear();ensureFocus($('view'))
}
$('skipTransfer').onclick=skipTransfer;
$('swap').onclick=()=>{
 if(transfer.land||!['landing','land'].includes(mission.stage))return
 if(atApron(mission)){boardLand();return}
 if(mission.stage!=='land')return;
 mission.step(TICK,{interact:false});mission.step(TICK,{interact:true})
}
function simulate(dt){
 const before=mission.stage,input=controls(),edge=input.interact&&!interactHeld;
 interactHeld=!!input.interact;
 if(before==='paused')return;
 if(before==='landing'){
  if(!atApron(mission)){
   mission.step(dt,{...input,interact:false});
   if(atApron(mission))transfer.arrive(mission,comfort.reduce)
   return
  }
  transfer.arrive(mission,comfort.reduce)
  if(transfer.land){
   const p=transfer.land.pick;
   if(transfer.advanceLand(mission,dt,comfort.reduce))commitLand(p,transfer.audit.last.skipped);
   return
  }
  if(!transfer.exit.ready){
   chooseLand(input);mission.previous={...input,interact:false};
   transfer.advanceExit(mission,dt,comfort.reduce);
   return
  }
  // Idle selection keeps the original clock. Only new visual motion freezes the race.
  if(edge){
   chooseLand(input);
   if(boardLand())return;
  }
  mission.step(dt,{...input,interact:false});
  return
 }
 if(before==='dock'&&(dockSkip||comfort.reduce)){
  dockAudit={kind:'ski',skip:true,at:mission.stageTick,sea:0};
  finishDock(mission);snapNext=true;dockSkip=false;
  return
 }
 const by=before==='dock'?Math.min(dt,Math.max(0,(DOCK_END-mission.stageTick)*TICK-mission.bank)):dt;
 mission.step(by,input);
 if(before==='land'&&mission.stage==='dock')keys.clear();
 if(before==='dock'&&mission.stage==='sea')dockAudit={kind:'ski',skip:false,at:360,sea:mission.seaTicks};
}
addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.getModifierState?.('AltGraph')||e.isComposing||['Process','Dead'].includes(e.key)||e.keyCode===229){keys.clear();return}
 if(!inputReady||contextLost||mapLoading){keys.clear();return}
 // Let the editor decline browser shortcuts and Tab without leaking them into the mission.
 if(assist.captureKey(e))return
 const target=e.target instanceof HTMLElement?e.target:null;
 const nativeButton=target?.closest('button,input,select,a,summary,textarea,[contenteditable],[role=button],[role=tab]');
 const nativeForm=target?.closest('input,select,textarea,[contenteditable],[role=textbox]');
 if(['Enter','NumpadEnter','Space'].includes(e.code)&&nativeButton)return
 if(e.code==='Escape'&&assist.open()){e.preventDefault();assist.close();keys.clear();return}
 if(nativeForm)return
 if(target?.closest('#assist-panel')&&assist.open()==='settings')return
 const action=bindings.resolve(e);
 if(liveMap){
  const st=activeStage();
  if(e.code==='Escape'&&!e.repeat&&st==='run'&&dismissScenarioTip()){e.preventDefault();return}
  if(action==='help'&&!e.repeat){e.preventDefault();keys.clear();assist.show('guide',target);return}
  if(!action&&!fixedGameplay.has(e.code))return
  e.preventDefault();if(e.repeat)return
  if(action==='pause'||e.code==='Escape'){pause();return}
  if(action==='weather'){stepWeather();return}
  if((action==='resetHold'||e.code==='Enter'||e.code==='NumpadEnter')&&['paused','lost','won'].includes(st)){handleStage();return}
  if(st!=='run')return
  if(e.code==='Digit1'||e.code==='Digit2'){liveMap.choose(+e.code.at(-1));return}
  if(liveMap.definition.inputs.includes(action))keys.add(e.code)
  return
 }
 if(action==='skip'&&!e.repeat&&(transfer.active||mission.stage==='dock')){e.preventDefault();skipTransfer();return}
 if(action==='help'&&!e.repeat){e.preventDefault();keys.clear();assist.show('guide',target);return}
 if(mission.stage==='ready'){
  if(action==='weather'){e.preventDefault();if(!e.repeat)stepWeather();return}
  if(!e.repeat&&lobby.key(e))e.preventDefault()
  return
 }
 if(!action&&!fixedGameplay.has(e.code))return
 e.preventDefault();if(e.repeat)return
 if(action==='pause'||e.code==='Escape'){pause();return}
 if(action==='weather'){stepWeather();return}
 if(action==='resetHold'&&['lost','won'].includes(mission.stage)){handleStage();return}
 if(['Enter','NumpadEnter'].includes(e.code)&&['lost','won','paused'].includes(mission.stage)){handleStage();return}
 if(action||['Digit1','Digit2'].includes(e.code))keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
function leaveAudioFocus(){
 audioFocus=false;audioRevision++;assist?.cancelCapture();audio.setActive(false);
 if(!qa&&!['ready','won','lost','paused'].includes(activeStage()))pause();
}
addEventListener('blur',leaveAudioFocus);
addEventListener('pagehide',leaveAudioFocus);
addEventListener('focus',()=>{audioFocus=true;audioSync()});
addEventListener('pageshow',()=>{audioFocus=!document.hidden;audioSync()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)leaveAudioFocus()
 else if(document.hasFocus()){audioFocus=true;audioSync()}
});
let contextLost=false;
function showFault(message){
 inputReady=false;keys.clear();audio.setActive(false);
 for(const id of ['labels','deck','hud','cover','view'])$(id).inert=true;
 $('load').hidden=true;$('err').hidden=false;
 $('err').replaceChildren();
 const main=el('section',null,'fault-body')
 main.append(el('b','3D 画面暂时无法运行'),el('p',message),el('p','重新打开不会续跑未完成的追缉。已落盘的结算和外观可以正常读档。'))
 const reload=el('button','重新载入试玩','primary');reload.type='button';reload.id='safeReload';reload.onclick=()=>location.reload();
 main.append(reload);$('err').append(main);ensureFocus(reload)
}
$('view').addEventListener('webglcontextlost',e=>{
 e.preventDefault();keys.clear();
 if(contextLost)return
 sky.releaseOptics?.();contextLost=true;audioRevision++;audio.setActive(false);
 if(liveMap)liveMap.pause();
 else if(!['ready','won','lost','paused'].includes(mission.stage))mission.pause();
 assist.close(false);
 showFault('显卡绘图连接中断，追缉已停止。若重载后仍失败，请检查浏览器硬件加速。')
});
const loadAssetCounts=()=>({...land.forest.stats.scans?.counts})
let islandsRelief=null;
let renderCalls=0,qaSnapAt=-Infinity,qaSnap=null;
const captureAudio=()=>({...audio.snapshot(),signal,audioEvent,qaFeedback:driverFeedback.read(clock,comfort.reduce)})
function cachedAudio(){
 const stamp=performance.now();
 if(!qaSnap||stamp-qaSnapAt>45){qaSnap=captureAudio();qaSnapAt=stamp}
 return qaSnap
}
if(qa)window.relayMetrics=()=>({...mission.snapshot(), scans:loadAssetCounts(), vegetation:!!land.forest.stats.scans?.ready,
 actualModels:modelMaps.map(m=>Object.values(m).filter(o=>o.visible).map(o=>o.name)),
 formalHero:fleet.fitted,courseAssets:course.snapshot(),weather:weather[weatherIndex],heroModels:people.map((m,i)=>[...Object.values(m),avatars[i]].filter(o=>o.visible).map(o=>o.name)),
 lobbies:lobby.snapshot(),progress:lobby.getState(),run:run?{...run}:null,settled:settled?{...settled}:null,
 livery:fleet.auditLivery(mission.stage==='ready'?lobby.peek().kind:mission.player.kind),
 keyboard:{...bindings.snapshot(),storage:bindings.storageStatus()},
 objects:{cargo:{...cargo.snapshot(),stage:cargoStage},vault:vault.snapshot()},
 comfort:{...comfort,audioActive:cachedAudio().state==='running',persistent:preferences.persistent(),drawWidth:$('view').width,drawHeight:$('view').height,cameraHeading:followHeading,contextLost},

 transfer:{...transfer.audit,dock:dockAudit,render:visualTransfer},
 driverAudio:cachedAudio(),
 ...(mission.stage==='won'&&mission.reason==='land-recovery'?{parkedVisible:[mission.player,mission.enemy].map((a,i)=>{
  const x=modelMaps[i][a.kind];return {x:x.position.x,y:x.position.y,z:x.position.z,h:x.rotation.y-Math.PI,roll:x.rotation.z,kind:a.kind,
   wheels:x.wheels.map(w=>({name:w.name,angle:w.rotation.x}))}
 })}:{}),
 raster:renderCalls, drawCalls:renderer.info.render.calls, src:'原三岛与概念重建 GLB 模型'})
if(qa){window.relayAudioSnapshot=captureAudio;window.relayAudioRecording=()=>audio.recordingStream?.()||null}
function toWorld(o,c,x,y,z){o.updateMatrixWorld(true);c.copy(new V(x,y,z).applyMatrix4(o.matrixWorld))}
function landActor(c,a,i,mode){
 c.position.copy(a.p);c.rotation.set(0,a.heading+Math.PI,a.roll??0,'YXZ')
 const water=a.kind===5;
 if(water){
  const sea=['sea','won','lost'].includes(mode);
  if(sea&&!comfort.classicSea){
   const t=comfort.reduce?0:mission.seaTicks/60,
    w=outerWave(a.p.x,a.p.z,t,-terrain(a.p.x,a.p.z));
   c.position.y=.036+.73*w.height+(comfort.reduce?0:Math.cos(t*7.7+i)*.008);
   c.rotation.x=clamp(-(w.x*Math.sin(a.heading)+w.z*Math.cos(a.heading))*.31,-.059,.059);
  }else c.position.y=.036+Math.cos(clock*7.7+i)*.024
 }
 if(c.gear)c.gear.visible=a.p.y<11 && (mode==='landing'||mode==='ready');
 for(const wheel of c.wheels) if(a.speed)wheel.rotation.x-=a.speed*assetDt/(a.kind===2?.211:.225)
}
const tempQ=new T.Quaternion()
function anchor(out,o,n,x=0,y=0,z=0){
  const a=assetAnchor(o,n)
  if(a){a.getWorldPosition(out);if(x||y||z){a.getWorldQuaternion(tempQ);out.add(new V(x,y,z).applyQuaternion(tempQ))}}
  else toWorld(o,out,x,y,z)
}
function bindRider(p,o,k){
  const a=assetAnchor(o,'seat_driver');
  anchor(p.position,o,'seat_driver',0,.013,0);
  (a||o).getWorldQuaternion(p.quaternion);
  p.scale.setScalar(p.name.startsWith('hero:')?(vehicleScale[k]||.55):.36)
  p.pose?.(0,clock,0,k);
}
// Tight contact shadows belong only to the parked preview. The original
// low sun casts a long shadow which otherwise reads as a gap under the tyres.
const dockPads=Array.from({length:4},()=>contact(242));
const wheelPads={
 0:[[0,-2.08],[-.81,.54],[.81,.54]],
 1:[[0,-.5181],[0,.528]],
 2:[[-.399,-.678],[.399,-.678],[-.399,.693],[.399,.693]],
 6:[[-.316,-.429],[.316,-.429],[-.316,.430],[.316,.430]]
}
function dockPreview(){
 const data=lobby.peek(),c=modelMaps[0][data.kind],m=people[0].stand;
 for(const [,o] of [...my,...bad])o.visible=false
 for(const group of people)for(const a of Object.values(group))a.visible=false
 for(const sh of contacts)sh.visible=false;
 rescue.visible=nav.visible=ray.visible=crate.visible=bootsContact.visible=false
 c.visible=true;c.rotation.set(0,data.kind===5?Math.PI+.57:data.kind===0?-.105:-.46,0)
 const dock=data.kind===5?new V(752.84,.036,441.6):data.kind===0?new V(752.39,2.974,428.14):new V(754.94,data.kind===2?2.9825:2.9766,426.7)
 c.position.copy(dock)
 if(c.gear)c.gear.visible=true
 if(data.kind!==5){
   const shadow=contacts[0],large=data.kind===0;
   shadow.visible=true;shadow.position.set(dock.x,2.998,dock.z);shadow.rotation.y=c.rotation.y;
   shadow.scale.set(large?10.9:data.kind===2?1.8:1.18,1,large?10.1:data.kind===2?3.1:2.4)
   for(const [i,[x,z]] of wheelPads[data.kind].entries()){
    const pad=dockPads[i];pad.visible=true;
    pad.position.set(x,0,z).applyQuaternion(c.quaternion).add(dock);
    pad.position.y=2.984;pad.rotation.y=c.rotation.y;
    pad.scale.set(large?.54:.43,1,large?.84:.71)
   }
 }
 // Preview only: leave the terminal road and guardrails visible, and put both
 // ground vehicles in the marked east parking bay. Gameplay transforms are separate.
 if(data.kind===0)m.position.set(748.16,3.001,422.38);
 else if(data.kind===5)m.position.set(754.09,.492,438.95);
 else m.position.set(755.35,2.989,425.05);
 const standAlone=data.focus==='character'||(data.tab==='brief'&&data.kind!==1&&data.kind!==6);
 const shoeShadow=contacts[1];shoeShadow.visible=standAlone;shoeShadow.position.set(m.position.x,data.kind===5?.476:data.kind===0?3.02:2.999,m.position.z)
 shoeShadow.scale.set(.48,1,.37)
 m.visible=standAlone;m.scale.setScalar(data.kind===0?.68:.59);
 m.rotation.set(0,data.kind===5?2.54:.48,.005)
 m.pose?.(1,clock)
 fleet.applyLivery(data.kind,data.skin)
 return {p:mission.player,e:mission.enemy,mode:'ready',people:[m,null],preview:{vehicle:c,person:m,...data}}
}
function stageVehicle(kind){
 const road=roadToDock(mission.island)[0];
 const actor={kind,lateral:-.45,roll:0,speed:0,p:new V()};mission.startRoad(actor,road,mission.island);
 const source=roads[road].points;
 const strip=actor.reverse?source.slice(-28).reverse():source.slice(0,28);
 const v=modelMaps[0][kind];landActor(v,actor,0,'land');v.updateMatrixWorld(true);
 return {v,actor,strip};
}
function landingPlans(kind){
 if(landPlans.has(kind))return landPlans.get(kind);
 const air=modelMaps[0][0];air.updateMatrixWorld(true);
 const airSeat=seatXform(air,assetAnchor(air,'seat_driver'),vehicleScale[0]);
 const spot=standFromAircraft(airSeat),{v,actor,strip}=stageVehicle(kind);
 const seat=seatXform(v,assetAnchor(v,'seat_driver'),vehicleScale[kind]);
 const name=kind===2?'PickupMount':'BikeMount';
 const boot=initialBoot(seat,name);
 const path=boardingPath(air,spot,boot);
 const plan={v,air,spot,boot,seat,airSeat,kind,name,actor,strip,path};
 landPlans.set(kind,plan);return plan
}
function resetMovingPanels(){
 for(const set of modelMaps)for(const v of Object.values(set)){
  if(v.door)v.door.rotation.y=0;
  if(v.canopy)v.canopy.rotation.x=0;
 }
}
const pointOn=(v,x,y,z)=>viewpoint(new V(),v,x,y,z);
const v3=v=>v.toArray().map(x=>+x.toFixed(4));
function renderAudit(subject,sceneInfo){
 if(!qa||!sceneInfo||!subject?.visible)return;
 const capture=name=>{
  const bone=subject.getObjectByName(name);return bone?v3(bone.getWorldPosition(new V())):null
 };
 visualTransfer={kind:sceneInfo.kind,clip:subject.motion??null,u:subject.motionT??0,
  pos:v3(subject.position),origin:v3(sceneInfo.seat.p),boot:v3(sceneInfo.boot),
  hinges:{canopy:modelMaps[0][0].canopy?.rotation.x??0,door:modelMaps[0][2].door?.rotation.y??0},
  path:sceneInfo.path?{length:sceneInfo.path.length,clearance:sceneInfo.path.clearance}:null,
  joints:Object.fromEntries(['Hips','HandL','HandR','FootL','FootR'].map(n=>[n,capture(n)]))};
}
function syncModels(){
 resetMovingPanels();bootsContact.visible=false;for(const pad of dockPads)pad.visible=false;
 if(mission.stage==='ready'){visualTransfer=null;for(const actor of avatars)actor.visible=false;for(const pad of aprons)pad.visible=false;return dockPreview()}
 crate.visible=!!run?.targetId;
 for(const car of VEHICLEDATA)fleet.applyLivery(car.kind,lobby.entries.get(activeEquipped[car.id])||null);
 const p=mission.player,e=mission.enemy,mode=mission.stage==='paused'?mission.resumeAs:mission.stage
 for(const [,ob] of [...my,...bad])ob.visible=false
 for(const set of people)for(const person of Object.values(set))person.visible=false
 const me=modelMaps[0][p.kind],him=modelMaps[1][e.kind]
 const dock=mode==='dock',landed=mode==='landing'&&mission.stageTick>=660;
 for(const actor of avatars)actor.visible=false;
 for(const pad of aprons)pad.visible=false;
 let sceneInfo=null;
 visualTransfer=null;
 let chosen=[],carrierVeh=him;
 const distance=p.p.distanceTo(e.p),
  closeSea=p.kind===5&&e.kind===5&&['sea','won'].includes(mode)?clamp(1.9-distance,0,1.37):0;
 for(const [i,a,c] of [[0,p,me],[1,e,him]]){
  if(!c)continue
  c.visible=true;landActor(c,a,i,mode);
  if(!i&&mode==='landing'){
   // Cosmetically park ahead along the strip, clear of the rally vehicle and boarding bay.
   const taxi=ease((mission.stageTick-519)/141),offset=taxi*STAGING_TAXI;
   c.position.x+=Math.sin(a.heading)*offset;c.position.z+=Math.cos(a.heading)*offset;
   const settling=ease((mission.stageTick-599)/61);
   c.position.y=c.position.y*(1-settling)+STOP_Y*settling;
   c.position.x=c.position.x*(1-settling)+nodes[mission.island][0]*settling;
   if(landed)c.rotation.z=0;;
  }
  if(mode==='landing'&&i){
   // The two full-size hulls do not share a parking spot or cover the player's side of the canopy.
   const q=ease((mission.stageTick-431)/229),park=19.22*q;
   c.position.x+=Math.sin(a.heading)*park;c.position.z+=Math.cos(a.heading)*park;
   const f=ease((mission.stageTick-607)/53);
   c.position.y=c.position.y*(1-f)+STOP_Y*f;
  }
  // Cosmetic separation when two hulls converge; the tested world-space capture distance stays unchanged.
  if(i&&closeSea){
   c.position.x+=Math.cos(p.heading)*closeSea;c.position.z-=Math.sin(p.heading)*closeSea
  }
  const sh=contacts[i];sh.visible=a.kind===1||a.kind===2;
  if(sh.visible){
   sh.position.set(c.position.x,3.037,c.position.z);sh.rotation.y=c.rotation.y;
   sh.scale.set(a.kind===2?1.31:.92,1,a.kind===2?2.74:2.08)
  }
  let key=seatName(a.kind),mob=null
  if(landed&&!i){
   const pick=transfer.land?.pick||mission.landPick,plan=landingPlans(pick),{v,seat,airSeat,boot,spot,path}=plan;
   const ground=(x,z)=>stageGround(surface,nodes,plan.strip,1.18,mission.island,x,z);
   const actor=avatars[0],exit=transfer.exit;
   v.visible=true;
   const pad=aprons[pick-1];
   pad.position.copy(boot).add(new V(0,-.007,0));pad.quaternion.copy(v.quaternion);pad.visible=true;
   const sh=contacts[0];
   sh.visible=true;sh.position.set(v.position.x,3.039,v.position.z);sh.rotation.y=v.rotation.y;sh.scale.set(pick===2?1.31:.92,1,pick===2?2.74:2.08)
   const r=clamp((exit?.t||0)/AIR_EXIT_TIME,0,1);
   if(c.canopy)c.canopy.rotation.x=canopyAngle(r);
   if(!exit?.ready){
    if(actor.hasClip('ExitAircraft'))poseOnSeat(actor,airSeat,'ExitAircraft',r);
    else {bindRider(people[0].fly,c,0);people[0].fly.visible=true}
    mob=actor.visible?actor:people[0].fly;
    sceneInfo={kind:'exit',vehicle:c,seat:airSeat,boot:spot,exit:true,u:r};
    if(r>.82)bootsContact.position.copy(spot).add(new V(0,.005,0));
    bootsContact.visible=r>.84;
   }else if(transfer.land){
    const p=boardPhase(transfer.land.t,transfer.land.walk,pick);
    if(p.active&&actor.hasClip(plan.name)){
     poseOnSeat(actor,seat,plan.name,p.mount);
     if(v.door)v.door.rotation.y=doorAngle(p.mount);
    }else{
     actorWalk(actor,path,p.walk,airSeat,seat,ground);
     bootsContact.visible=true;bootsContact.position.copy(actor.position).add(new V(0,.004,0));
    }
    mob=actor;sceneInfo={kind:pick===2?'truck':'bike',vehicle:v,seat,boot,path,phase:p,walkFollow:v,pick,plane:c};
   }else{
    actor.position.copy(spot);actor.quaternion.copy(airSeat.q);actor.scale.setScalar(airSeat.scale);
    actor.clip('Idle',0);actor.visible=true;mob=actor;
    sceneInfo={kind:'apron',vehicle:c,seat:airSeat,boot:spot,exit:true,u:1};
    bootsContact.visible=true;bootsContact.position.copy(spot).add(new V(0,.004,0))
   }
   if(bootsContact.visible)bootsContact.scale.set(.56,1,.39);
  }else if(landed){
   const m=people[i].stand;m.visible=true;
   const off=i?2.22:-2.22;toWorld(c,m.position,off,-.14,-3.36);m.position.y=2.844;
   m.rotation.set(0,a.heading+Math.PI,0);m.scale.setScalar(.55);m.pose?.(1,clock);mob=m
  }else if(dock){
   const phase=dockPhase(mission.stageTick),[X,end]=launchPts[i],boat=modelMaps[i][5];
   boat.visible=true;boat.position.set(X,.036,end);boat.rotation.set(0,Math.PI,0);
   boat.updateMatrixWorld(true)
   const seat=seatXform(boat,assetAnchor(boat,'seat_driver'),vehicleScale[5]),boot=initialBoot(seat,'SkiDockMount');
   const actor=avatars[i];
   if(phase.active){
    poseOnSeat(actor,seat,'SkiDockMount',phase.mount)
   }else{
    const start=new V(a.p.x,2.988,Math.max(424.4,a.p.z));
    const walk=phase.walk;
    walking(actor,start,boot,walk,seat.q,seat.scale,walk*11,{dock:true,dockEnd:end-.99})
    actor.position.x=start.x+(boot.x-start.x)*ease(walk/.34);
   }
   mob=actor;
   if(!i)sceneInfo={kind:'ski',vehicle:boat,seat,boot,...phase};
   if(i)carrierVeh=boat;
  }else{
   mob=people[i][key];mob.visible=true;bindRider(mob,c,a.kind);
  }
  chosen[i]=mob;
 }
 cargoStage=mode==='won'?'player-recovered':dock?'moving-to-enemy-boat':landed?'enemy-carrying':(e.kind===5?'enemy-boat':e.kind===0?'enemy-air':'enemy-truck');
 crate.scale.setScalar(e.kind===0&&mode==='air'?1.18:1);
 if(mode==='won')anchor(crate.position,me,'cargo_anchor',.14,.05,.12)
 else if(dock){
  const base=chosen[1].getObjectByName('Hips')?.getWorldPosition(new V())||chosen[1].position.clone().add(new V(0,.55,0));
  const destination=new V();anchor(destination,carrierVeh,'cargo_anchor',0,.022,0);
  crate.position.copy(base).add(new V(.055,.17,-.124)).lerp(destination,ease((mission.stageTick-300)/43));
 }
 else if(landed)crate.position.copy(chosen[1].position).add(new V(.055,.65,-.124))
 else anchor(crate.position,carrierVeh,'cargo_anchor',0,.022,0)
 crate.rotation.y=(mode==='won'?p.heading:e.heading)+Math.PI
 nav.visible=mode==='land';nav.position.set(nodes.D[0],3.16,nodes.D[1]);board.scale.setScalar(1+.13*Math.sin(clock*5))
 const shot=mission.lastShot;ray.visible=!!shot&&mission.tickNo-shot.tick<4
 if(ray.visible){const attr=ray.geometry.attributes.position;attr.setXYZ(0,shot.from.x,shot.from.y+.53,shot.from.z);attr.setXYZ(1,shot.to.x,shot.to.y+.41,shot.to.z);attr.needsUpdate=true}
 rescue.visible=mode==='lost';
 if(rescue.visible){
  const d=clamp((clock-lostAt-1)/7,0,1)
  rescue.position.set(e.p.x+4+(1-d)*31,.09,e.p.z+2+(1-d)*7);rescue.rotation.y=Math.PI/2
  if(d===1){
   rescue.position.x-=clamp(clock-lostAt-8,0,10)*2.2;toWorld(rescue,crate.position,.05,1.07,.7);cargoStage='rescue-boat'
   chosen[1].visible=false;const evac=people[1].car;evac.visible=true;
   toWorld(rescue,evac.position,.21,1.10,0);evac.rotation.y=rescue.rotation.y;evac.scale.setScalar(.57);evac.pose?.(0,clock,0,3)
  }
 }
 renderAudit(chosen[0],sceneInfo);
 return {p,e,mode,people:chosen,sceneInfo}
}
function camera({p,e,mode,people,preview,sceneInfo},dt){
 if(preview?.gallery){
  vault.prepare({id:preview.gallery.targetId,access:preview.gallery.access,orbit:preview.orbit,
   width:innerWidth,height:innerHeight,clock,reduce:comfort.reduce});
  return
 }
 vault.clear();
 if(preview){
  const target=preview.vehicle.position.clone();
  const k=preview.kind,person=preview.focus==='character';
  if(person)target.copy(preview.person.position);
  target.y+=person?.88:k===0?.83:k===5?.48:.53;
  const aspect=innerWidth/innerHeight,wide=clamp(aspect/1.78,.6,1.27);
  const portrait=innerWidth<=600&&innerHeight>=innerWidth;
  const radius=(person?2.78:k===0?11.88:k===2?3.76:k===5?3.76:k===6?2.92:3.12)/(portrait?Math.max(.27,aspect*.78):Math.min(wide,1));
  const yaw=preview.orbit+(k===0?-2.27:k===5?-.45:-2.52);
  const eye=target.clone().add(new V(Math.sin(yaw)*radius,person?.08:k===0?2.98:k===2?1.09:.84,Math.cos(yaw)*radius));
  const weight=comfort.reduce?1:1-Math.exp(-Math.max(dt,.008)*11);
  if(!did||eye.distanceTo(cam.position)>25){cam.position.copy(eye);look.copy(target)}else{cam.position.lerp(eye,weight);look.lerp(target,weight)}
  cam.lookAt(look);cam.near=.026;cam.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.158,innerHeight*(portrait?.17:.028),innerWidth,innerHeight);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();did=true;return
 }
 if(cam.view?.enabled)cam.clearViewOffset();

 const landed=mode==='landing'&&mission.stageTick>=615
 if(followMode!==mode||followHeading===null){followHeading=p.heading;followMode=mode}
 const dYaw=Math.atan2(Math.sin(p.heading-followHeading),Math.cos(p.heading-followHeading))
 followHeading=comfort.reduce?followHeading+clamp(dYaw,-.88*dt,.88*dt):p.heading
 let h=followHeading,flying=['ready','air','landing'].includes(mode),d=flying?12.3:p.kind===2?3.76:p.kind===5?3.30:3.05;
 let y=flying?5.2:p.kind===2?1.69:p.kind===5?1.57:1.63;
 const target=new V(p.p.x+Math.sin(h)*(flying?17:4.5),p.p.y+(flying?-2.25:-.2),p.p.z+Math.cos(h)*(flying?17:4.5))
 const eye=new V(p.p.x-Math.sin(h)*d,p.p.y+y,p.p.z-Math.cos(h)*d)
 if(mode==='ready'){eye.x+=5;eye.y+=1;eye.z+=1;target.y-=1.45}
 if(landed){
  const t=clamp((mission.stageTick-615)/45,0,1);
  const side=new V(Math.cos(h),0,-Math.sin(h)),ahead=new V(Math.sin(h),0,Math.cos(h))
  const subject=people[0]?.visible&&mission.stageTick>=660?people[0].position:p.p.clone().addScaledVector(ahead,1.8);
  const face=subject.clone().add(new V(0,.57,0))
  eye.lerp(face.clone().addScaledVector(side,4.45).addScaledVector(ahead,3.32).add(new V(0,1.27,0)),t)
  target.lerp(face.clone().addScaledVector(side,-.31),t)
 }
 if (mode==='won'&&p.kind===5&&!comfort.reduce){
  eye.x-=Math.cos(h)*1.16;eye.z+=Math.sin(h)*1.16;
  target.x+=Math.cos(h)*.57;target.z-=Math.sin(h)*.57
 }
 if(sceneInfo){
  const boat=sceneInfo.kind==='ski',v=sceneInfo.vehicle;
  const back=new V(0,0,1).applyQuaternion(v.quaternion).setY(0).normalize()
  const follow=v.position.clone().addScaledVector(back,boat?3.30:sceneInfo.pick===2?3.76:3.05).add(new V(0,boat?1.65:sceneInfo.pick===2?1.69:1.63,0));
  const subject=people[0].getObjectByName('Hips')?.getWorldPosition(new V())||people[0].position;
  if(boat)handoverCamera(subject,v,{boat,walk:sceneInfo.walk,settle:sceneInfo.settle,aim:sceneInfo.seat.p,follow,eye,target});
  else cockpitCamera({...sceneInfo,follow,subject,land:sceneInfo.pick},eye,target);
  eye.y=Math.max(eye.y,(boat?0:surface(eye.x,eye.z))+.92);
 }
 if(mode==='land'&&mission.stage==='land'){
  const feel=driverFeedback.read(clock,comfort.reduce).motion;
  if(feel.eye||feel.pitch){
   eye.x+=Math.sin(h)*feel.eye;eye.z+=Math.cos(h)*feel.eye;eye.y-=feel.pitch;
   target.y-=feel.pitch*.35;
  }
 }
 if(mode==='lost'){eye.copy(p.p).add(new V(-7,4.1,-7));target.copy(e.p).lerp(p.p,.29).add(new V(0,.62,0))}
 const t=1-Math.exp(-dt*(sceneInfo?8.5:comfort.reduce?7.5:flying?9:23));
 if(snapNext||(comfort.reduce&&sceneInfo?.kind==='apron')||!did||eye.distanceTo(cam.position)>46){cam.position.copy(eye);look.copy(target)}else{cam.position.lerp(eye,t);look.lerp(target,t)}
 snapNext=false;
 cam.lookAt(look);cam.near=flying?.12:.025;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 if(qa&&visualTransfer) {
  const head=people[0]?.getObjectByName('Head')?.getWorldPosition(new V());
  const subject=people[0]?.getObjectByName('Hips')?.getWorldPosition(new V());
  visualTransfer.camera={eye:v3(cam.position),look:v3(look),subject:subject&&v3(subject.project(cam)),head:head&&v3(head.project(cam))};
 }
 if(mode==='ready')did=true
}
function eventUI(events){
 const retry=events.some(e=>e.type==='retry');
 for(const raw of events){
  const e=feedbackEvent(raw);
  let text='',sound;
  if(e.type==='land'){text='换乘完成 · ' +(mission.player.kind===1?'摩托':'皮卡')+'已就绪，按 '+kb('gas')+' 加速';sound='swap'}
  else if(e.type==='sea'){text=retry?'已重试 · 120 秒重新起计':'艇已就位 · 120 秒现在开始';sound=retry?null:'swap'}
  else if(e.type==='lap'){text='敌机完成 '+e.circle+' / 3 圈';sound=null}
  else if(e.type==='hit')text=e.hp?'脉冲命中 · 目标耐久 '+e.hp:'目标损毁'
  else if(e.type==='stopped')text='皮卡停下了 · 靠近取回「'+targetName()+'」'
  else if(e.type==='enemy-at-dock')text='敌方到达唯一出海口 · 到场后按 '+kb('interact')+' 换艇'
  else if(e.type==='fuel-warning'||e.type==='rescue-warning')text=e.type==='fuel-warning'?'余油只剩 30 秒':'最后 10 秒 · 敌方援艇接近'
  else if(e.type==='jam')text='目标受干扰 · 效果 6 秒'
  else if(e.type==='item-pick')text='已拾取 '+ITEM_NAMES[e.item]+' · '+kb('use')+' 使用'
  else if(e.type==='item-use')text=e.item==='repair'?'当前载具恢复 +'+e.gain:e.item==='scan'?'路线扫描已开启 · 仅显示前方':'幻影刚刚分散追击目标 · 5.5 秒'
  else if(e.type==='item-refused')text=({empty:'当前没有可使用的道具',full:'当前载具满状态，维修包未消耗','no-ahead':'前方近段没有布置的障碍，扫描器未消耗',stopped:'目标已停车，信标未消耗',occupied:'一槽已满：路上的道具保留'})[e.cause]
  else if(e.type==='soft-hit')text='轻擦 '+e.label+' · 减速 / 耐久 −12'
  else if(e.type==='hard-hit')text='正撞 '+e.label+' · 已熄火'
  else if(e.type==='restarted')text='已重启 · 按住 '+kb('brake')+' 倒车并切换车道'
  else if(e.type==='recovered')text='退回已通过的安全点 · 耐久不恢复'
  else if(e.type==='recovery-refused')text='没有位于对手后方的同段安全点 · 按 '+kb('interact')+' 重启，倒车或掉头'
  else if(e.type==='lost'){lostAt=clock;continue}
  else continue;
  const name=driverFeedback.accept(e.type,clock,text,sound);
  if(name){
   const foreground=audioForeground(),posted=foreground?audio.play(name):false;
   if(qa)audioEvent={type:e.type,name,posted,foreground,stage:mission.stage,tick:mission.tickNo};
  }
 }
}
const writeText=(element,value)=>{if(element.textContent!==value)element.textContent=value};
function card(tag,title,description,primaryText,restart=false,back=false){
 $('eyebrow').textContent=tag;$('headline').textContent=title;$('summary').textContent=description;
 $('resultAction').textContent=primaryText;$('restart').hidden=!restart;$('resultBack').hidden=!back
}
function resultMetrics(){
 const summary=$('resultStats');summary.replaceChildren()
 if(!settled){summary.hidden=true;return}
 const balance=lobby.getState().balance
 for(const [label,val] of [['本次用时',formatTime(settled.timeMs)],['本次追缉点',settled.ok?'+'+settled.points:'未记录'],['当前余额',balance]]){
  const d=el('div');d.append(el('label',label),el('b',val));summary.append(d)
 }
 summary.hidden=false
 if(!settled.persistent){
  $('summary').textContent+=' 当前进度未确认写入。回备战后可导出。'
 }
}
function refresh({p,e,mode}){
 const a=mission.snapshot(),st=a.stage
 if(prev!==st){
  putAway();document.body.dataset.stage=st;
  const trophy=$('trophy');trophy.hidden=st!=='won';trophy.replaceChildren();
  if(st==='won')trophy.append(glyph(settled?.targetId),el('b',targetName()),el('small',settled?.discovery==='first'?'首次入藏':settled?.discovery==='repeat'?'已更新':'已追回'));
  const over=st==='won'||st==='lost';
  $('cover').hidden=!['paused','lost','won'].includes(st);
  $('hud').hidden=st==='ready'||st==='paused'||over;
  $('resultStats').hidden=!over;
  $('resultCollection').hidden=st!=='won'||!settled?.ok;$('resultIssue').hidden=true;
  $('pause').hidden=st==='ready'||over;$('pause').textContent=st==='paused'?'继续':'暂停';
  if(st==='paused'){
   card('任务已暂停','暂停追缉','倒计时停止。刷新或关闭不会保存这局的途中位置。继续后重新按住加速。','继续追缉',true,true)
   if(assist.open()!=='settings')ensureFocus($('resultAction'))
  }
  if(focusReturn&&st!=='paused'){focusReturn=false;ensureFocus(resumeFocus?.matches('button')?resumeFocus:$('view'));resumeFocus=null}
  assist.sync()

  if(st==='won'){
   const land=a.reason==='land-recovery',r=a.player.road;
   const endpoints=r&&(a.player.reverse?[r[1],r[0]]:[r[0],r[1]]);
   const at=land&&endpoints?endpoints.map(n=>labels[n]||n).join(' → '):'南部码头以外 · 外湾';
   card('目标回收成功',land?'陆地截停':'外湾追回','回收地点　'+(lobby.progress.locationLabel(settled?.locationId)||at),'返回备战　→')
   resultMetrics();ensureFocus($('resultAction'))
  }
  if(st==='lost'){
   card('外湾 · 燃油耗尽','追缉失败','「'+targetName()+'」已随援艇离开。重试沿用同一件实物，本局未入藏。','从码头重试',true,true)
   resultMetrics();ensureFocus($('resultAction'))
  }
  prev=st;
 }
 if($('hud').hidden)return
 writeText($('enemyCargo'),'携带 · '+targetName());
 $('phase').textContent=phaseNames[st];$('vehicle').textContent=cars[transfer.land?.pick||p.kind][0];
 $('hpbar').style.width=e.hp+'%';$('hp').textContent=e.hp+'%';
 writeText($('metres'),a.gap<12?a.gap.toFixed(1):String(Math.round(a.gap)));
 $('driverHealth').textContent=a.player.hp+'%';$('driverBar').style.width=a.player.hp+'%';
 $('slot').hidden=mode!=='land'&&mode!=='sea';
 $('slot').dataset.item=a.inventory||'none';
 $('slot-name').textContent=a.inventory?ITEM_NAMES[a.inventory]:'道具槽';
 $('slot-key').textContent=a.inventory?kb('use')+' 使用':mode==='sea'?'空':'驶过拾取';
 const effects=[];
 if(a.scanTicks)effects.push('扫描 '+Math.ceil(a.scanTicks/60)+'s');
 if(a.phantomTicks)effects.push('幻影 '+Math.ceil(a.phantomTicks/60)+'s');
 $('slot-effect').textContent=effects.join(' · ');
 const feedback=driverFeedback.read(clock,comfort.reduce),badge=engineBadge(mode,p,{stalled:a.stalled,restart:feedback.restart,handoff:feedback.handoff,interactLabel:kb('interact')});
 $('engineState').hidden=!badge;document.body.classList.toggle('halted',!!a.stalled);
 if(badge){$('engineState').dataset.tone=badge.tone;writeText($('engineIcon'),badge.icon);writeText($('engineText'),badge.id==='restart'?'已重启 · '+kb('brake')+' 倒车':badge.id==='handoff'?(mode==='sea'?'上艇就绪':'换乘就绪')+' · '+kb('gas')+' 加速':badge.name)}
 $('impact').style.opacity=String(feedback.motion.border);
 const velocity=mode==='landing'&&mission.stageTick>=660?0:Math.round(Math.abs(p.speed)*72);
 writeText($('velocity'),String(velocity));
 writeText($('unit'),' km/h'+(p.speed<-.04?' · 倒车':''));
 $('tach-fill').style.width=(signal.speed*100).toFixed(1)+'%';
 writeText($('leg'),mode==='air'?'01':mode==='landing'||mode==='land'?'02':'03');
 document.body.classList.toggle('boarding',mode==='landing'||mode==='dock'||!!(mode==='land'&&a.enemyAtDock&&a.dockReady&&a.enemy.hp>0));
 $('quiet').hidden=!feedback.cue;writeText($('quiet'),feedback.cue?.message||'');
 $('lap').textContent=mode==='sea'?'余油 '+a.left.toFixed(1)+' s':mode==='air'?'敌机 '+a.circle+' / 3 圈':mode==='landing'?a.island+' · '+ISLANDS[a.island]:mode==='land'?(a.section?a.section.name:'路段 '+a.player.road+' · 码头 D'):'码头 D'
 $('lap').classList.toggle('warning',mode==='sea'&&a.left<=30);
 $('lap').dataset.fuel=mode==='sea'&&a.left<=5?'critical':'';
 let info='',detail='',swap='',waitAction='',actionHint=''
 if(mode==='air'){
  info=comfort.guide&&mission.stageTick<660?'按住 '+kb('gas')+' 靠近目标，再按 '+kb('action'):'压近敌机，按 '+kb('action')+' 释放脉冲';
  detail=[kb('gas')+'/'+kb('brake')+' 控速',kb('left')+'/'+kb('right')+' 横移',kb('up')+'/'+kb('down')+' 升降'].join('  ·  ')
 }
 if(mode==='landing'){
  info=(a.mode==='disabled'?'敌机受损迫降':'敌机完成三圈')+'，前往最近岛 '+ISLANDS[a.island];
  detail='当前首选：'+cars[a.landPick][0];
  actionHint='1 选摩托 · 2 选皮卡';
  if(transfer.land){
   const truck=transfer.land.pick===2;
   info=truck?'从机坪到左侧车门，再坐进驾驶席':'从机坪绕开机翼后跨上摩托';
   detail='上车后接回陆路追缉';waitAction=truck?'正在登上皮卡':'正在跨骑摩托';actionHint='过场期间不走任务时间';
  }else if(mission.stageTick>=660&&!transfer.exit?.ready){info='停稳后打开座舱盖，脚沿踏点下到机坪';detail='可以先按 1 / 2 选陆地载具';waitAction='正在离开座舱';actionHint='按 '+kb('skip')+' 可跳过'}
  else if(mission.stageTick>=660){swap='已停稳 · 驾驶'+cars[a.landPick][0];info='1 选摩托、2 选皮卡，按 '+kb('interact')+' 确认'}
  else if(mission.stageTick>=420){waitAction='准备停稳换乘';actionHint+='　·　停稳后按 '+kb('interact')}
 }

 if(mode==='land'){
  const node=p.road[p.reverse?0:1],ed=a.fork[a.junction],next=ed&&ed.replace(node,'')
  info=a.enemy.hp===0?'敌方已停车，靠近可回收「'+targetName()+'」':a.enemyAtDock?'敌方已在码头，抵达后按 '+kb('interact')+' 换艇':a.dockReady?'你已先到码头，敌方还未过停车线':'追上皮卡，按 '+kb('action')+' 拦截'
  detail=kb('select')+' 选岔路：'+(next?labels[next]:'终点')+'　 ·　 '+kb('reverse')+' 掉头　 ·　 '+kb('jam')+' 干扰'+(a.signal?'（已用）':'（一次）')
  if(a.section)detail='靠青边避障，橙边可拾取道具。'+kb('select')+' 选岔路，'+kb('reverse')+' 掉头。';
  if(a.ahead.length){const b=a.ahead[0];info='扫描：'+b.label+' '+Math.round(b.delta*20)+' m · '+b.bypass+'侧可绕行'}
  if(a.enemyAtDock&&a.dockReady&&a.enemy.hp>0){swap='换上单人水上摩托 →';actionHint='换艇完成后才开始 120 秒计时'};
  if(a.stalled){swap='重启载具';actionHint='重启后按住 '+kb('brake')+' 倒车';info='正撞停机 · 重启后按住 '+kb('brake')+' 倒车，'+kb('left')+'/'+kb('right')+' 绕过';detail=a.hold?'安全恢复 '+Math.round(Math.min(a.hold/72,1)*100)+'%':'若仍被卡，按住 '+kb('resetHold')+' 退回已通过的安全点'}

 }
 if(mode==='dock'){info='「'+targetName()+'」正转移到敌艇';detail='双方完成换艇后，开始 120 秒有效追缉时间';waitAction='正在换艇';actionHint='计时尚未开始，稍候即可操控'}

 if(mode==='sea'){info=e.hp>0?kb('action')+' 击毁敌艇，再靠近 8 m 回收':'敌艇失去动力  ·  靠近 8 m 回收';detail=[kb('gas')+'/'+kb('brake')+' 控速',kb('left')+'/'+kb('right')+' 转向','自由追击，无固定终点'].join('  ·  ')}
 writeText($('info'),info);writeText($('guide'),detail);
 $('stallHint').hidden=!a.stalled;if(a.stalled)writeText($('stallHint'),detail);
 const critical=!!(swap||waitAction);
 if(critical&&!$('guide').hidden)putAway();
 $('skipTransfer').hidden=!(transfer.active||mode==='dock');
 $('nextAction').hidden=!critical;$('nextKey').hidden=!swap;$('nextWait').hidden=!waitAction;
 $('nextWait').textContent=waitAction;$('nextDetail').textContent=actionHint;
 $('swap').hidden=!swap;$('swap').textContent=swap;
 if(swap){writeText($('nextKey'),kb('interact'));$('swap').setAttribute('aria-label','按 '+kb('interact')+' 或空格：'+swap)}
 if(transfer.active||mode==='dock')writeText($('skipTransfer'),'跳过 '+kb('skip'));
 document.body.classList.toggle('critical',critical)

 const target=e.p.clone().add(new V(0,e.kind===0?3.5:1.56,0)), proj=target.clone().project(cam)
 const dot=target.sub(cam.position).dot(cam.getWorldDirection(new V()))
 const cx=dot>0?clamp((1+proj.x)*50,8,92):(Math.sin(e.heading-p.heading)>0?91:9);
 const tx=cx,baseY=clamp((1-proj.y)*50,16,69);
 // Reserve the upper-left one-slot HUD. In particular, the rear target marker must not hide item status.
 const itemHUD=!$('slot').hidden;
 $('target').style.left=tx+'%';$('target').style.top=(itemHUD&&tx<24&&baseY<38?43:baseY)+'%';
 $('target').hidden=mode==='dock'||landedLabel(mode);$('target').textContent=dot>0?'◆　'+targetName():'◀　目标在后'
}
function landedLabel(mode){return mode==='landing'}
function frame(now){
 const dt=clamp((now-last)*.001,0,.1);last=now;if(contextLost||renderer.getContext().isContextLost())return;clock+=dt;
 if(liveMap){scenarioFrame(dt);return}
assetDt=dt;simulate(dt);mission.parking?.advanceAfterResult(mission,dt);audioSync();eventUI(mission.drain());settle();course.update(mission.snapshot(),clock)
 const data=syncModels();camera(data,Math.max(dt,.003));refresh(data)
 if(qa&&window.__skipRelayRaster===true)return
 renderScene();
 if(!stageTimes['first-frame-submit'])mark('first-frame-submit');
 if(mission.stage==='air'&&!stageTimes['first-air-frame-submit'])mark('first-air-frame-submit');
}
function scenarioFrame(dt,input=null,options={}){
 if(!liveMap||contextLost)return;
 liveMap.update(dt,input||controls());
 const a=liveMap.modelState(),st=a.view;
 for(const e of liveMap.drain()){
  const cue=({impact:'collision',restart:'restart',apron:'swap',dock:'swap',signal:'confirm','atv-slot':'confirm',miss:'warning','intercept-warning':'warning','intercept-hit':'use'})[e.id];
  if(cue&&audioForeground())audio.play(cue)
 }
 const receipt=liveMap.result();
 if(receipt&&run&&!settled){
  recordSettlement({id:run.id,targetId:run.targetId,...receipt});
  if(audioForeground())audio.play(st==='won'?'success':'failed');
 }
 audioSync();
 if(st!==mapStage){
  const over=st==='won'||st==='lost',meta=liveMap.definition,tag=meta.number+'　'+meta.label;mapStage=st;mapDrawDirty=true;putAway();
  document.body.dataset.stage=st==='run'?a.phase:st;
  $('cover').hidden=st==='run';$('hud').hidden=st!=='run';$('pause').hidden=over;
  $('pause').textContent=st==='paused'?'继续':'暂停';$('resultIssue').hidden=true;
  $('resultCollection').hidden=st!=='won'||!settled?.ok;$('resultStats').hidden=!over;
  const trophy=$('trophy');trophy.hidden=st!=='won';trophy.replaceChildren();
  if(st==='won')trophy.append(glyph(run.targetId),el('b',targetName()),el('small',settled?.discovery==='first'?'首次入藏':'已追回'));
  if(st==='paused'){card(tag,'暂停追缉','本局计时已停止。可继续、返回备战换地图，或以新目标再开一局。','继续追缉',true,true);if(assist.open()!=='settings')ensureFocus($('resultAction'))}
  if(st==='won'){card(tag,'成功拦截','回收地点　'+lobby.progress.locationLabel(settled?.locationId),'返回备战　→');resultMetrics();ensureFocus($('resultAction'))}
  if(st==='lost'){
   const missed=receipt?.reason===liveMap.definition.missed;
   card(tag,'追缉失败',(meta.failureText?.(receipt)||((missed?'从运送者旁驶过但没能截住。':a.limit+' 秒行动时间已用完。')+'重试仍是同一件实物。')),'从'+meta.label+'入口重试',true,true);
   resultMetrics();ensureFocus($('resultAction'))
  }
  assist.sync();
 }
 if(st!=='run')$('map-route-info').hidden=true;
 if(st==='run'){
  document.body.dataset.stage=a.phase;
  if(focusReturn){focusReturn=false;ensureFocus(resumeFocus?.matches('button')?resumeFocus:$('view'));resumeFocus=null}
  renderScenarioHud(a,{target:targetName(),key:kb,guide:comfort.guide,describe:liveMap.definition.describe})
 }
 const size=$('view').width+'×'+$('view').height;
 if(options.render!==false&&(!qa||window.__skipRelayRaster!==true||options.force)&&(st!=='paused'||mapDrawDirty||mapDimensions!==size)){
  liveMap.draw(innerWidth/innerHeight,comfort.reduce,comfort.quality);mapDrawDirty=false;mapDimensions=size;renderCalls++
 }
}
if(qa){
 window.relayMapState=()=>({active:liveMap?.id||'islands',loading:mapLoading,worlds:[mapsCreated,mapsReleased],
  runtime:liveMap?.debug()||null,port:liveMap?.id==='tidal-port'?liveMap.debug():null,run:run?{...run}:null,settled:settled?{...settled}:null,
  profile:lobby.getState(),lobby:lobby.peek(),audio:audio.snapshot(),raster:renderCalls,
  build:{timing:{...stageTimes},bytes:renderer.info.memory}});
 window.relayPortTicks=window.relayScenarioTicks=(frames=1,input=null,draw=false)=>{
  if(!liveMap)return window.relayMapState();
  for(let i=0;i<Math.min(14400,frames);i++)scenarioFrame(liveMap.definition.step,input,{render:false});
  if(draw)scenarioFrame(0,input,{force:true});
  return window.relayMapState()
 };
 window.relayPortPilot=window.relayScenarioPilot=(frames=1,mode={})=>{
  if(!liveMap)return window.relayMapState();
  for(let i=0;i<Math.min(14400,frames);i++){
   const s=liveMap.modelState();if(s.view!=='run'||(mode.until===s.phase)||(mode.stopAtHit&&s.hit)||(mode.untilS&&s.s>=mode.untilS)||(mode.untilD&&s.d>=mode.untilD))break;
   const input=liveMap.suggested(mode);
   scenarioFrame(liveMap.definition.step,input,{render:false});
  }
  return window.relayMapState()
 };
}
const counts=()=>{const r=renderer.info.render;return {calls:r.calls,triangles:r.triangles,lines:r.lines,points:r.points}}
function renderScene(mode='auto',trace=false){
 if(vault.active()){
  const at=trace?performance.now():0;
  renderer.render(vault.scene,vault.camera);renderCalls++;
  if(trace){const submitted=performance.now();renderer.getContext().finish();return {shadow:null,scene:counts(),shadowMs:0,submitMs:+(submitted-at).toFixed(3),frameMs:+(performance.now()-at).toFixed(3)}}
  return
 }
 sky.tick(clock,comfort.reduce);sky.setGulf?.(cam,mission,comfort.quality,comfort.reduce,comfort.classicSea,comfort.wetOptics,comfort.harborPhoto);for(const o of land.fans)o.rotation.z=clock*.48;
 land.forest.update(cam,weatherIndex,comfort.quality)
 land.shoal?.update(cam,comfort.quality,shoalArt);
 islandsRelief?.update(cam,comfort.quality);
 // Do not put semitransparent fog geometry into the old R21 custom terrain depth pass.
 islandsAir.root.visible=false;
 const t0=trace?performance.now():0;
 let shadow=null;
 if(mode!=='never'){
  const frame0=renderer.info.render.frame;
  sky.cast(renderer,cam,mode==='force'?0:QUALITY[comfort.quality].shadowMove,weatherIndex,land.forest.pass);
  if(frame0!==renderer.info.render.frame&&trace)shadow=counts()
 }
 land.forest.pass?.(cam);
 islandsAir.update(cam,{enabled:weatherIndex===2&&mission.stage==='land',quality:comfort.quality,reduce:comfort.reduce,clock,
  intensity:comfort.reduce?.81:1});
 const t1=trace?performance.now():0;
 sky.seaOptics?.(renderer,cam,mission,comfort.quality);
 sky.seaSpray?.(cam,mission,comfort.quality,comfort.reduce,comfort.classicSea);
 renderer.render(scene,cam);renderCalls++;
 if(trace) {
  const submit=performance.now();
  renderer.getContext().finish();
  const done=performance.now();
  return {shadow,scene:counts(),shadowMs:+(t1-t0).toFixed(3),submitMs:+(submit-t0).toFixed(3),
   frameMs:+(done-t0).toFixed(3)};
 }
}
if(qa){
 window.relayHarborReady=()=>comfort.harborPhoto&&sky.preparePort?.(true);
 window.relayDeparture=on=>sky.departure?.(!!on);
 window.relaySkiSpray=on=>sky.toggleSpray?.(!!on);
 window.relaySkiContact=on=>sky.contactWake?.(!!on);
 window.relaySkiSeed=(x,z,h=0)=>{
  mission.reset();mission.initSea(x+14,z+5,h,x,z,h);
  if(!mission.water(x,z))throw Error('Preview points must be navigable');
  transfer.reset();keys.clear();clock=33;prev='';syncModels();
  return relayMetrics();
 };
 window.relaySkiStep=(ticks,input)=>{
  for(let i=0;i<ticks;i++){mission.step(TICK,input);clock+=TICK;assetDt=TICK;syncModels();}
  sky.setGulf?.(cam,mission,comfort.quality,comfort.reduce,comfort.classicSea,comfort.wetOptics,comfort.harborPhoto);
  return relayMetrics();
 };
 window.relayOpticCamera=(eye,target)=>{cam.position.fromArray(eye);look.fromArray(target);cam.lookAt(look);cam.updateMatrixWorld();};
 window.relayOpticExit=()=>returnToDeck();
 window.relayOpticPixels=()=>sky.opticPixels?.(renderer)??null;
}
if(qa)window.relayPerfPose=(id,weatherValue=0,seed=null)=>{
 mission.reset();transfer.reset();landPlans.clear();last=performance.now();clock=33;followMode='';followHeading=null;dockAudit=null;prev='';keys.clear();did=false;
 if(id==='mount-bike'){
  mission.go();
  for(let i=0;i<850&&mission.stage==='air';i++)mission.step(TICK,{gas:true,action:true});
  if(mission.stage!=='landing')throw Error('Fixture failed to land.');
  for(let i=0;i<662;i++)mission.step(TICK,{});
  transfer.arrive(mission,true);syncModels();
  const prep=landingPlans(1);transfer.start(mission,1,prep.path.duration);transfer.advanceLand(mission,prep.path.duration+.805,false);
 }else if(id==='sea-clear'){
  mission.initSea(754,446,0,749,444,0)
  for(let j=0;j<410;j++)mission.step(TICK,{gas:true})
 }else{
  mission.island='A';mission.landingGap=5.2;mission.enterLand();
  mission.player.cursor=403.07;mission.enemy.cursor=425;mission.player.speed=5.6;mission.enemy.speed=4;
  mission.roadPose(mission.player);mission.roadPose(mission.enemy);
 }
 while(weatherIndex!==weatherValue)stepWeather();
 for(let i=0;i<38;i++)camera(syncModels(),1/60);
 if(seed) {
  cam.position.fromArray(seed.eye);look.fromArray(seed.look);
  cam.lookAt(look);cam.updateMatrixWorld();
 }
 refresh(syncModels());
 return relayMetrics();
}
if(qa)window.relayPerformance=({mode='auto',frames=1,probe=false}={})=>{
 const rows=[];
 if(probe){renderer.setScissor(0,0,8,8);renderer.setScissorTest(true)}
 for(let i=0;i<Math.max(1,Math.min(20,Math.floor(frames)));i++)rows.push(renderScene(mode,true));
 if(probe)renderer.setScissorTest(false);
 const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
 return {rows,probe,gpu:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
  weather:weather[weatherIndex],quality:comfort.quality,buffer:[$('view').width,$('view').height],
  camera:{eye:v3(cam.position),look:v3(look)},clock:+clock.toFixed(4),
  relief:{islands:islandsRelief?.snapshot(),banks:islandsAir.snapshot()},
  stage:mission.stage,sea:mission.seaTicks,position:mission.snapshot().player,stageTimes:{...stageTimes},
  trees:{...land.forest.stats.scans.counts},ravineDressing:land.forest.stats.scans.dress,tune:{seascape:sky.tune?.(),shoal:land.shoal?.stats(),ravine:land.tiles??null,instanceCull:[
    land.forest.stats.scans.passBefore,land.forest.stats.scans.passAfter,land.forest.stats.scans.passRemoved]}};
}
islandsRelief=await islandsReliefReady;
if(!(await land.forest.images))throw new Error('部分山谷贴图未能解码，建议重新解压或重新打开。');
mark('assets-ready');
refresh(syncModels());
function loaded(){
 if(contextLost||renderer.getContext().isContextLost()){showFault('首次绘制未成功。请重新打开试玩。');return}
 mark('first-frame-start');frame(performance.now());
 if(contextLost||renderer.getContext().isContextLost()){showFault('首次绘制未成功。请重新打开试玩。');return}
 inputReady=true;$('deck').inert=false;$('labels').inert=false;$('load').hidden=true;
 mark('ready');
 renderer.setAnimationLoop(frame);
 requestAnimationFrame(()=>mark('first-paint-opportunity'))
}
// No preparation is left for the player clicking Start. The first frame and all
// original local texture/GLB decodes are finished before the CTA is interactive.
setTimeout(()=>{try{loaded()}catch(err){showFault('首次绘制遇到错误。请尝试重新打开试玩。');console.error(err)}},0)
}catch(e){
 $('load').hidden=true;$('err').hidden=false;$('err').textContent='无法启动 3D 试玩：'+e.message+'。请开启浏览器硬件加速后刷新。未完成的追缉不会跨重开续跑。';console.error(e)
}

}
main()
