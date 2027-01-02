import {configureCinematicRenderer,installCinematicWorld} from '../render/cinematic.mjs';
import {makeIslandsAirTerrainShell} from './islands-air-terrain-contact.mjs';
import {planLossRescue,lossRescuePose,lossRescueCamera} from './islands-loss-rescue.mjs';
import {makeParkedAirframeContactFactory} from './islands-parked-airframes-contact.mjs';
import {parkedBikeChase} from './islands-parked-bike-chase.mjs';
import {makeMotoValleyCargoContact} from './moto-valley-cargo-contact.mjs';
import {makeMotoRepairContact} from './moto-repair-contact.mjs';
import {ASSISTED_LIMIT as TIDAL_ASSISTED_LIMIT} from './tidal/time-budget.mjs';
import {coastalLookEnabled} from '../coastal-look.mjs';
import {bindFlightPointer,hasScenarioFlightPointer,observeFlightChase,alignFlightChase,waitsForMouseFlightCapture} from './game-flight-pointer.mjs'
import {createFlightFeelStorage,resolveFlightSpecials,DEFAULT_FLIGHT_FEEL,RECOMMENDED_MOUSE_FLIGHT_FEEL,withLiveFlightSensitivity} from './keyboard-led-flight.mjs'
import {createVehicleBindings} from './hub/vehicle-bindings.mjs'
import {skiStartPrompt} from './ski-helm-rc3.mjs'
import {tidemarkDisplay} from './tidemark-display.mjs'
import {PICKUP_REST_EPS} from './pickup-control-rc1.mjs'
import {createDockTap} from './dock-tap-rc4.mjs'
import {actualSeaCargoFrame,actualSeaCargoStage,actualSeaCargoCopy} from './islands-sea-cargo-custody.mjs';
import {supportedCargoRoute,RAIL} from './cargo-rail.mjs'
import {makeCargoRail,makeSternCradle} from './cargo-rail-view.mjs'
import {readyToRecoverByItems} from './pursuit-presence.mjs'
import {kitDirection,kitGuideCopy} from './sea-kit-guide.mjs'
import {makePickupRepairMount} from './pickup-repair-view.mjs'
import {failureFrame,mountSkiFailure} from './rival-ski-failure.mjs';
import {createRivalWreckVisual,frameWaterRecovery} from './maps/rival-wreck-visual.mjs';
import {disabledSkiRoll,realRepairCue,dockRiderLoad,RECOVERY_TIME} from './cargo-recovery-motion.mjs'
import {valleyAirWeight} from './relief/valley-air-r36.mjs'
import {bindDockBoots} from './dock-boot-fit.mjs';
import {fitPickupPanels} from './pickup-hood-mirrors.mjs';
import {PRACTICE_GATE,PRACTICE_SECONDS} from './dock-practice.mjs'
import {WorldPickupDrill,drillRead} from './world-pickup-drill.mjs'
import {WorldBikeDrill} from './world-bike-route.mjs'
import {IslandsFlightPractice} from './islands-flight-practice.mjs'
import {IslandsFlightControlPractice,flightControlLessonCopy} from './islands-flight-control-lesson.mjs'
import {IslandsManualLandingPractice} from './islands-manual-landing-practice.mjs';
import {makeWhiteTowerRunwayShell} from './white-tower-runway-shell.mjs';
import {createWhiteTowerParkingPaint,WHITE_TOWER_PARK} from './islands-apron-parking.mjs';
import {IslandsSkiPractice} from './islands-ski-practice.mjs'
import {IslandsContactPractice} from './islands-contact-practice.mjs'
import {IslandsFreeAirMission} from './islands-free-air-mission.mjs'
import {motoWheelAngle} from './world-bike.mjs'
import {WORLD_PICKUP_KMH as ISLANDS_ROAD_KMH,PARK_SPEED_SUFFIX} from './pickup-world-route.mjs'
import {PARK as FREE_PARK,PRACTICE_KMH} from './free-dock-drive.mjs'
import {chooseAirBoostKey,airBoostText} from './arcade-air-boost.mjs'
import {practiceBerthCue} from './hub/practice-berth-cue.mjs'
import {seaContact,seaCopy,seaDistance,pulseRefusal} from './sea-contact.mjs'
import {shoreCopy} from './shore-guide.mjs'
import {practiceMarker} from './practice-marker.mjs'
import {outerWave} from '../outer-sea-wave.mjs'
import {dressIslands} from './relief/islands.mjs';
import {banks} from './relief/banks.mjs';
import * as T from 'three'
import {atmosphere} from '../weather'
import {build,terrain,surface} from '../land'
import {lanePoint as asPoint,halfRoadWidth as asPave,roadDeckWidth as asDeck,laneLimits as asLimits} from './course.mjs'
import {highwayRailFace,highwayLane} from './as-highway.mjs'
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
import {createBindings,formatCode} from './hub/keybinds.mjs'
import {loadSpecimens,makeCargo,makeVault} from './vault-scene.js'
import {collectorDeskAvailable} from './collector-desk-profiles.mjs'
import {createDriveAudio} from './sfx.mjs'
import {scenarioFor,openScenario} from './maps/registry.mjs'
import {renderScenarioHud,dismissScenarioTip,placeScenarioFigures} from './maps/overlay.mjs'
import {bind as bindNote,putAway} from './hub/field-notes.js'
import {glyph} from "./hub/dock-ink.js"
import {NOMINAL,pickupRoadRoll,driveSignal,scenarioDriveSignal,engineBadge,createVehicleFeedback,feedbackEvent} from './feedback.mjs'
import {retainGasOnHandoff,offerWorldLandConfirm,offerManualParkConfirm} from './handoff-input.mjs'
import {driverLensFov} from './driver-lens.mjs'
import {pickupRecoveryCopy} from './pickup-contact-advice.mjs'
import {CAB_EYE,CAB_LENS,createTruckView,vehicleCameraKeys,cabGlassOnly,bearingFromRight,trackClearance,truckForkName,rearCheckAvailable,placeRearCheck,REAR_CHECK_LENS,createScenarioRearHold} from './truck-view.mjs'
import {truckCluster} from './truck-cluster.mjs'
import {createTruckMirrors} from './truck-mirror-optics.mjs'
import {cabBrakePose,updateCabBrake} from './cab-brake-rc7.mjs'
import {truckTravelAim} from './truck-travel-look-rc8.mjs'
import {createTruckInstruments} from './hub/truck-instruments.mjs'
import {createSkiInstruments} from './hub/ski-instruments.mjs'
import {SKI_LENS,SKI_EYE,SKI_IDLE_WATERLINE,createSkiView,skiingEyes,seatedTidemarkEyes} from './ski-view.mjs'
import {BIKE_LENS,createBikeView,bikeEyes,seatedBikeEyes,reducedBikeFollowYaw} from './bike-view.mjs'
import {createBikeInstruments,mechanicalBikeReadout} from './hub/bike-instruments.mjs'
import {mountBikeCockpit} from './bike-cockpit-cluster.mjs'
import {createAtvInstruments} from './hub/atv-instruments.mjs'
import {AIR_EYE,AIR_LENS,createAirView,flightHeading,airViewAim} from './air-view.mjs'
import {createRivalStop,warningText,stoppedText} from './rival-stop.mjs'
import {mountRivalStop} from './rival-stop-effects.mjs'
import {createAirInstruments} from './hub/air-instruments.mjs'
import {latchDockApproach,dockApproach} from './dock-approach.mjs'
import {TICK,DOCK_END,AIR_EXIT_TIME,atApron,transferClock,finishDock,boardPhase,dockPhase,ease,canopyAngle,doorAngle} from './transfer.mjs'
import {STOP_Y,STAGING_TAXI,boardingPath,actorWalk,stageGround,cockpitCamera,standFromAircraft} from './apron'
import {initialBoot,poseOnSeat,seatXform,transferScenery,walking,handoverCamera,viewpoint} from './cinema'


const $=id=>document.getElementById(id), V=T.Vector3
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
const labels={A:'白塔岛',B:'云脊岛',C:'风轮岛',S:'山口',H:'崖壁公路',T:'货运道',F:'港城',N:'港城东口',P:'滨海道',D:'码头'}
const phaseNames={ready:'待起飞',air:'空中追击',landing:'迫降换乘',land:'陆地追缉',dock:'码头换艇',sea:'外湾追缉',paused:'暂停',won:'目标回收',lost:'追缉失败'}
async function main(){
try{
const stageTimes={},mark=(name)=>stageTimes[name]=+performance.mark('relay-'+name).startTime.toFixed(2);mark('main');
const SCENARIO_AIR_BOOT=Symbol('one trusted scenario launch capture');
let flightPointer=null,scenarioFlightLaunchLease=null;
const qa=location.hash==='#qa',preferences=createPreferences(),bindings=createBindings(),vehicleBindings=createVehicleBindings(bindings);
let comfort=preferences.get(),assist=null,keyLabels={},vehicleScope=null;
let ffStorage;try{ffStorage=globalThis.localStorage}catch{}
const flightFeel=createFlightFeelStorage(ffStorage,{mouseDefault:true});
const heldRollKeys=new Set;
const tideFlightFeel=()=>liveMap?run?.tideFlightFeel??null:practice?.airDrill?practice.gameFlightFeel:run?.tideFlightFeel??null;
const modernAir=(scope=vehicleScope)=>scope==='flight'&&['mouse','keyboard'].includes(tideFlightFeel()?.mode);
const mouseAir=(scope=vehicleScope)=>scope==='flight'&&tideFlightFeel()?.mode==='mouse';
const internalAirMode=mode=>mode==='mouse'?'keyboard':mode;
function mouseMotionLabel(k,scope){
 const f=tideFlightFeel()??flightFeel.read();
 return scope==='flight'&&f.mode==='mouse'?({gas:'滚轮向上',brake:'滚轮向下',left:'鼠标左移',right:'鼠标右移',up:f.invertY?'鼠标下移':'鼠标上移',down:f.invertY?'鼠标上移':'鼠标下移'})[k]??null:null;
}
function modernFlightKeys(feel=tideFlightFeel()??flightFeel.read()){
 return resolveFlightSpecials(Object.fromEntries(Object.keys(bindings.snapshot().bindings).map(a=>[a,vehicleBindings.code('flight',a)])),feel);
}
function effectiveFlightAction(code,original,scope=vehicleScope){
 if(!modernAir(scope))return original;
 const a=modernFlightKeys();
 if(code===a.interact)return 'interact';
 if(mouseAir(scope)&&['gas','brake','left','right','up','down'].includes(original))return null;
 if(code===a.rollLeft||code===a.rollRight||code===a.boost||original==='interact'||
    original==='select'&&code==='KeyQ')return null;
 return original;
}
const actionForPhysical=(scope,k)=>modernAir(scope)?effectiveFlightAction(k,vehicleBindings.actionFor(scope,k),scope):vehicleBindings.actionFor(scope,k);
// Camera allocation may also reserve flight-only controls without changing stored vehicle bindings.
vehicleBindings.cameraConflict=(scope,code)=>modernAir(scope)&&Object.values(modernFlightKeys()).includes(code);
const flightInteraction=()=>modernAir()?modernFlightKeys().interact:bindings.code('interact');
function updateKeyLabels(){vehicleBindings.refresh();keyLabels=Object.fromEntries(Object.keys(bindings.snapshot().bindings).map(k=>[k,bindings.label(k)]))}
const legacyBoostPhysical=()=>chooseAirBoostKey(code=>!!(vehicleBindings.actionFor('flight',code)||bindings.actionFor(code)));
const boostPhysical=()=>modernAir()?modernFlightKeys().boost:legacyBoostPhysical();
let heldBoostCode=null;
const kb=(k,scope=vehicleScope)=>mouseMotionLabel(k,scope)??(k==='boost'?(boostPhysical()?formatCode(boostPhysical()):''):
 k==='interact'&&modernAir(scope)?formatCode(modernFlightKeys().interact):scope&&scope!=='common'?vehicleBindings.label(scope,k):keyLabels[k]||'');
const guideKeyboardFlight=()=> ['mouse','keyboard'].includes((tideFlightFeel()??flightFeel.read()).mode);
const guideMouseFlight=()=> (tideFlightFeel()??flightFeel.read()).mode==='mouse';
function guideKeyLabels(action,scope){
 if(scope==='flight'&&guideKeyboardFlight()&&['interact','rollLeft','rollRight','boost'].includes(action))
  return formatCode(modernFlightKeys()[action]);
 return kb(action,scope);
}
updateKeyLabels();
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.025,6200)
cam.layers.enable(19); // Authored street batch: main camera only, not the full-scene shadow override or water passes.
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})
configureCinematicRenderer(renderer);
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
mark('map-start');const sky=atmosphere(scene,{sun,ambient,terrain,surface}),land=build(scene,sky.land,mark,{roadSurvey:true,workshopStudy:coastalLookEnabled()});sky.set(1);mark('map')
const islandsAir=banks(scene,'islands');
const islandsReliefReady=dressIslands(scene,surface,sky.land).catch(error=>{console.warn('岩面细节未可用，继续加载原路网',error);return null;});
await boot('载入道具、车辆与人物模型…')
mark('course-start');const course=await courseView(scene);mark('course');let weatherIndex=1
const weather=['晴空','落日','雾海','雨天（皮卡练习）'];let dryWeather=weatherIndex;
// Per-map launch presentation, intentionally not a scoring or saved-progress
// setting. The original dock preview remains the original Islands scene.
const scenarioWeatherChoices=new Map();
const rainPractice=()=>!!practice?.worldDrill&&!practice.transferDrill&&
 (practice.stage==='land'||practice.stage==='paused'&&practice.resumeAs==='land');
const pendingWeatherMap=()=>!liveMap&&mission.stage==='ready'&&lobby.open()?scenarioFor(lobby.peek().map):null;
const mapWeatherLabel=(definition,selected)=>definition.atmosphereLabel?.(selected,comfort.reduce)||(selected?'天气：海雾':'天气：晴空');
const fixedWeather=definition=>definition.id==='polar-lantern-bay'&&comfort.reduce;
function syncWeatherControl(){
 const button=$('weatherToggle'),definition=liveMap?.definition??pendingWeatherMap();
 if(definition){
  const selected=liveMap?liveMap.fog():scenarioWeatherChoices.get(definition.id)===true;
  button.textContent=(liveMap?'':'出发')+mapWeatherLabel(definition,selected);
  if(fixedWeather(definition)){button.setAttribute('aria-disabled','true');button.title='低动效下灯光固定常亮；关闭低动效后可切换';}
  else{button.removeAttribute('aria-disabled');button.title=liveMap?'按 '+bindings.label('weather')+' 切换本图环境':'设置所选地图出发环境；备战背景仍为原三岛';}
  return;
 }
 button.removeAttribute('aria-disabled');button.textContent='天气：'+weather[weatherIndex];
 button.title=rainPractice()?'切换天气；雨天只影响练习码头的湿混凝土':'按 '+bindings.label('weather')+' 切换天气';
}
function applyIslandsWeather(i){
 weatherIndex=i===3&&!rainPractice()?dryWeather:i;if(weatherIndex!==3)dryWeather=weatherIndex;
 sky.set(weatherIndex);practice?.setRainyQuay?.(weatherIndex===3);syncWeatherControl();
}
function closePracticeRain(){if(weatherIndex===3)applyIslandsWeather(dryWeather);else syncWeatherControl();}
function stepWeather(){
 const definition=liveMap?.definition??pendingWeatherMap();
 if(definition){
  if(!fixedWeather(definition)){
   const selected=liveMap?liveMap.toggleFog():scenarioWeatherChoices.get(definition.id)!==true;
   scenarioWeatherChoices.set(definition.id,selected);
   if(liveMap)mapDrawDirty=true;
  }
  syncWeatherControl();return;
 }
 applyIslandsWeather((weatherIndex+1)%(rainPractice()?weather.length:3));
}
const officialMission=new IslandsFreeAirMission({terrain,outerShoalContact:land.shoal.contact,visualAirGround:surface,roadWorld:land.surveyedRoad.mesh}),transfer=transferClock();
let mission=officialMission,practice=null,practiceBest=Infinity;
const whiteTowerPaint=createWhiteTowerParkingPaint();scene.add(whiteTowerPaint.root);
let liveMap=null,mapLoading=false,mapStage='',mapsCreated=0,mapsReleased=0,mapDrawDirty=false;
let mapDimensions='';
let shoalArt=true;if(qa){
 window.relayShoreLayers=(landOn,swashOn)=>{shoalArt=!!landOn;sky.shoreSwash?.(!!swashOn);};
 window.relayShoreStatus=()=>land.shoal?.stats();
}
const activeStage=()=>liveMap?liveMap.modelState().view:mission.stage;

let dockSkip=false,snapNext=false,dockAudit=null,visualTransfer=null,landPlans=new Map(),interactHeld=false
const standard=(c,s)=>new T.MeshStandardMaterial({color:c,roughness:.76,metalness:s||0})
mark('fleet-start');const fleet=await getFleet({riderFallback:rider,waterCoat:sky.land.uniforms});mark('models')
const whiteTowerRunwayShell=makeWhiteTowerRunwayShell(fleet.models[0][0]);
const islandsAirTerrainShell=makeIslandsAirTerrainShell(fleet.models[0][0],land.airGroundTiles);
officialMission.setAirTerrainShell(islandsAirTerrainShell);
officialMission.setParkedAirframesFactory(makeParkedAirframeContactFactory(fleet.models));
officialMission.setMotoRepairContact(makeMotoRepairContact(fleet.models[0][1],course.existingRepairModel()));
officialMission.setMotoValleyCargoContact(makeMotoValleyCargoContact(fleet.models[0][1],scene.getObjectByName('hazard:valley-crates')));
mission.parking=await makeParkingGuard(fleet.models[0]);

await boot('载入六件追缉实物…');
const specimens=await loadSpecimens(),cargo=makeCargo(specimens),vault=makeVault(specimens);mark('specimens')
const modelMaps=fleet.models,people=fleet.characters,avatars=fleet.transfers;
const pickupExterior=modelMaps[0][2].userData.breakwaterB01?
 {stats:()=>({ready:true,shown:true,source:'Fjordline-S-B01R',wheels:modelMaps[0][2].wheels.length,
 nativeSeats:['seat_driver','seat_passenger'].map(n=>modelMaps[0][2].getObjectByName(n).position.toArray())})}:
 await fitPickupPanels(modelMaps[0][2]);
if(qa)window.relayPickupExterior=()=>pickupExterior.stats();
const truckView=createTruckView(),truckGlass=cabGlassOnly(modelMaps[0][2]),cluster=truckCluster(modelMaps[0][2]);
const truckMirrors=modelMaps[0][2].userData.breakwaterB01?createTruckMirrors(modelMaps[0][2]):null;
const truckSteeringRotor=modelMaps[0][2].userData.breakwaterB01?modelMaps[0][2].getObjectByName('FjordlineSteeringRotor'):null;
if(qa)window.relayTruckMirrors=()=>truckMirrors?.stats()??null;
const cabEye=new V(),cabAim=new V(),truckPivot=new V();
const cabBrake={load:0};let truckTravelLook=0;
let previousTruckView='chase',truckViewAudit=null,driverLensChoice='normal';
const isTruckTravel=mode=>!liveMap&&mode==='land'&&mission.player.kind===2;
const canToggleTruck=()=>isTruckTravel(mission.stage)&&!transfer.active&&!assist?.open()&&document.hasFocus()&&!document.hidden;
const seatCameraKeys=(scope=currentVehicleScope())=>vehicleCameraKeys(key=>vehicleBindings.actionFor(scope,key)||vehicleBindings.cameraConflict?.(scope,key),
 {boost:scope==='flight'?boostPhysical():null});
const truckKey=()=>seatCameraKeys().view;
const rearCheckKey=()=>seatCameraKeys().rear;
const canCheckTruckRear=()=>canToggleTruck()&&rearCheckAvailable(mission.player.speed);
function toggleTruckRearCheck(){
 if(!truckView.toggleRearCheck({allowed:canCheckTruckRear(),speed:mission.player.speed}))return false;
 snapNext=true;return true;
}
function toggleTruckView(){
 if(!truckView.toggle({allowed:canToggleTruck(),speed:mission.player.speed}))return false;
 if(truckView.view()==='cab')driverLensChoice=comfort.driverFov;
 snapNext=true;return true;
}
const truckInstruments=createTruckInstruments(document,toggleTruckView,toggleTruckRearCheck);
const truckViewControl=$('truck-view-control');
let pickupViewPointerFocus=false, heldCabDown=null, heldSkiInspect=null, heldATVInspect=null;
const atvInspectKey=()=>seatCameraKeys('atv').inspect;
function releaseATVInspect(code=null){
 if(!heldATVInspect||code!==null&&heldATVInspect.code!==code)return;
 heldATVInspect.owner.inspectATV(false);heldATVInspect=null;mapDrawDirty=true;
}
function atvInspectAllowed(focus=document.activeElement){
 return !!(inputReady&&!contextLost&&!mapLoading&&liveMap?.canInspectATV?.()&&!assist?.open()&&document.hasFocus()&&!document.hidden&&!$('hud').hidden&&
 (focus===stageCanvas||focus===$('atv-view-control')&&focus===document.activeElement));
}
const cabDownKey=()=>seatCameraKeys('pickup').inspect;
function pickupCabDownAllowed(focus=document.activeElement){
 return !!(inputReady&&!contextLost&&!mapLoading&&canToggleTruck()&&truckView.view()==='cab'&&!$('hud').hidden&&
  // The cover can release focus to body before the existing camera control is shown again.
  (focus===stageCanvas||focus===truckViewControl||(focus===document.body&&$('cover').hidden&&$('deck').hidden)));
}
truckViewControl.addEventListener('click',e=>{
 // This opt-in is scoped to a deliberate pointer-operated pickup view.
 // Keyboard button activation retains native Space and focus behavior.
 pickupViewPointerFocus=e.isTrusted&&e.detail>0&&document.activeElement===truckViewControl&&canToggleTruck();
});
truckViewControl.addEventListener('blur',()=>{pickupViewPointerFocus=false;heldCabDown=null;});
function toggleAtvView(){
 if(!liveMap||assist?.open()||!document.hasFocus()||document.hidden||!liveMap.switchDriverView(comfort.driverFov))return false;
 releaseATVInspect();mapDrawDirty=true;return true;
}
let scenarioParkViewFocus=null;
function rememberScenarioParkView(e,switched){
 const focus=e?.currentTarget,owner=liveMap?.parkedTransferAttempt?.(),air=liveMap?.inputVehicle()==='flight';
 const button=$(air?'air-view-control':'atv-view-control'),panel=$(air?'air-instruments':'atv-instruments');
 // Keep focus on the camera button. Only deliberate pointer use at the
 // actual parked handoff can borrow the existing one-step confirmation.
 scenarioParkViewFocus=switched&&owner&&e?.isTrusted===true&&e.detail>0&&e.pointerType!=='touch'&&
  focus===button&&focus===document.activeElement&&!button.hidden&&!panel.hidden?{owner,focus,panel}:null;
}
const atvInstruments=createAtvInstruments(document,e=>rememberScenarioParkView(e,toggleAtvView()));
const scenarioRear=$('scenario-rear-control'),scenarioRearHold=createScenarioRearHold();
const scenarioRearFocus=node=>node===$('view')||node===scenarioRear;
// The new hold key is non-native. It remains usable immediately after a
// driver clicks the stock cab-view button; Enter/Space keep native meaning.
const scenarioRearHoldMode=()=>liveMap?.rearHoldMode?.()===true;
const heldRearFocus=node=>scenarioRearFocus(node)||scenarioRearHoldMode()&&
 node===$('atv-view-control')&&!node.hidden&&!$('atv-instruments').hidden&&['pickup','boat','atv'].includes(liveMap.inputVehicle());
function toggleScenarioRear(){
 if(scenarioRearHoldMode()||!inputReady||mapLoading||contextLost||assist?.open()||!document.hasFocus()||document.hidden||
   !scenarioRearFocus(document.activeElement)||!liveMap?.toggleRearCheck())return false;
 mapDrawDirty=true;return true;
}
function beginScenarioRearHold(code){
 if(!inputReady||mapLoading||contextLost||assist?.open()||!document.hasFocus()||document.hidden||
   !heldRearFocus(document.activeElement)||!scenarioRearHold.begin(liveMap,code))return false;
 mapDrawDirty=true;return true;
}
function endScenarioRearHold(code=null){
 const changed=scenarioRearHold.end(code);if(changed)mapDrawDirty=true;return changed;
}
function paintScenarioRear(possible,active=false,returnCab=false){
 const hold=scenarioRearHoldMode(),boat=liveMap?.inputVehicle()==="boat";
 if(hold&&!possible)endScenarioRearHold();
 if(!possible&&document.activeElement===scenarioRear&&activeStage()==='run'&&!assist?.open())ensureFocus($('view'));
 scenarioRear.hidden=!possible;
 const pressed=String(active),back=returnCab?'返回驾驶席':'返回追尾',returnLabel=boat&&returnCab?'返回艇首':back,label=hold?(active?'松开 · '+returnLabel:boat?'按住查看艇尾后方，松开恢复':'按住查看车尾近景，松开恢复'):(active?back+(returnCab?'':'视角'):'查看车尾近景');
 if(scenarioRear.getAttribute('aria-pressed')!==pressed)scenarioRear.setAttribute('aria-pressed',pressed);
 if(scenarioRear.getAttribute('aria-label')!==label)scenarioRear.setAttribute('aria-label',label);
 const key=possible?rearCheckKey():null,cap=$('scenario-rear-key');
 cap.hidden=!key;writeText(cap,key?formatCode(key):'');
 writeText($('scenario-rear-label'),hold?(active?'松开 · '+returnLabel:'按住后望'):(active?back:'车尾近景'));
}
scenarioRear.addEventListener('click',toggleScenarioRear);
scenarioRear.addEventListener('pointerdown',e=>{
 if(!scenarioRearHoldMode()||!e.isTrusted||e.button!==0)return;
 ensureFocus(scenarioRear);
 if(beginScenarioRearHold('pointer:'+e.pointerId)){e.preventDefault();scenarioRear.setPointerCapture?.(e.pointerId);}
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])scenarioRear.addEventListener(type,e=>endScenarioRearHold('pointer:'+e.pointerId));
scenarioRear.addEventListener('keydown',e=>{
 if(!scenarioRearHoldMode()||!e.isTrusted||!['Enter','NumpadEnter','Space'].includes(e.code))return;
 e.preventDefault();e.stopPropagation();if(!e.repeat)beginScenarioRearHold('key:'+e.code);
});
scenarioRear.addEventListener('keyup',e=>{
 if(!scenarioRearHoldMode()||!['Enter','NumpadEnter','Space'].includes(e.code))return;
 e.preventDefault();e.stopPropagation();endScenarioRearHold('key:'+e.code);
});
document.addEventListener('focusout',e=>{
 if(heldRearFocus(e.target)&&!heldRearFocus(e.relatedTarget)){
  endScenarioRearHold();if(liveMap?.closeRearCheck())mapDrawDirty=true;
 }
},true);
const skiView=createSkiView(),skiEye=new V(),skiAim=new V();
const tidemarkDash=tidemarkDisplay(modelMaps[0][5]);
if(qa)window.relayTidemarkArt=()=>{
 const ship=modelMaps[0][5],r=avatars[0], caster=new T.Raycaster();
 const from=new T.Vector3(),dir=new T.Vector3(0,-1,0).applyQuaternion(ship.quaternion);
 const sample=(k)=>{
  const foot=r.getObjectByName('Foot'+k);
  if(!foot)return null;
  const p=ship.worldToLocal(foot.getWorldPosition(new T.Vector3()));
  const hits=[-.067,-.031,.002].map(z=>{
   from.set(p.x,p.y+.19,p.z+z);ship.localToWorld(from);caster.set(from,dir);
   const hit=caster.intersectObject(ship,true).find(h=>h.object.name!== 'Tidemark real ground speed pixels in its dashboard plane');
   if(!hit)return null;
   return ship.worldToLocal(hit.point.clone()).toArray();
  });
  return {ankle:p.toArray(),below:hits};
 };
 return {active:!!ship.userData.tidemarkB03,display:tidemarkDash.stats(),hull:ship.position.toArray(),dock:mission.stage==='dock'?['L','R'].map(sample):null}
};

let previousSkiView='chase',skiViewAudit=null;
const isSkiTravel=mode=>!liveMap&&mode==='sea'&&mission.player.kind===5;
const canToggleSki=()=>isSkiTravel(mission.stage)&&!transfer.active&&!assist?.open()&&document.hasFocus()&&!document.hidden;
const SKI_INSPECT_SLOW=.62,SKI_INSPECT_DROP=.710;
const skiInspectKey=()=>seatCameraKeys('boat').inspect;
function skiInspectAllowed(focus=document.activeElement){
 return !!(inputReady&&!contextLost&&!mapLoading&&practice?.skiDrill&&canToggleSki()&&skiView.view==='bow'&&
  modelMaps[0][5].userData.tidemarkB03&&mission.player.speed<=SKI_INSPECT_SLOW&&!$('hud').hidden&&
  (focus===stageCanvas||focus===$('ski-view-control')||(focus===document.body&&$('cover').hidden&&$('deck').hidden)));
}
function toggleSkiView(){
 if(!skiView.toggle(canToggleSki()))return false;
 heldSkiInspect=null;
 if(skiView.view==='bow')driverLensChoice=comfort.driverFov;
 snapNext=true;return true;
}
const skiInstruments=createSkiInstruments(document,toggleSkiView);
const bikeView=createBikeView(),bikeEye=new V(),bikeAim=new V();
const bikeCockpit=await mountBikeCockpit(modelMaps[0][1],document).catch(()=>null);
let previousBikeView='chase',bikeViewAudit=null;
const isBikeTravel=mode=>!liveMap&&mode==='land'&&mission.player.kind===1;
const canToggleBike=()=>isBikeTravel(mission.stage)&&!transfer.active&&!assist?.open()&&document.hasFocus()&&!document.hidden;
function toggleBikeView(){
 if(!bikeView.toggle(canToggleBike()))return false;
 if(bikeView.view==='rider')driverLensChoice=comfort.driverFov;
 snapNext=true;return true;
}
const bikeInstruments=createBikeInstruments(document,toggleBikeView);
const bikeViewControl=$('bike-view-control');
let bikeViewPointerFocus=false;
bikeViewControl.addEventListener('click',e=>{
 // Restart or boarding after a deliberate pointer view choice. Ordinary keyboard
 // focus and native Space/Enter activation keep their original behavior.
 bikeViewPointerFocus=e.isTrusted&&e.detail>0&&e.pointerType!=='touch'&&
  document.activeElement===bikeViewControl&&!$('bike-instruments').hidden&&canToggleBike();
});
bikeViewControl.addEventListener('blur',()=>{bikeViewPointerFocus=false});
const airView=createAirView(),airEye=new V(),airAim=new V(),airGlass=cabGlassOnly(modelMaps[0][0]);
let previousAirView='chase',airViewAudit=null,airViewPointerFocus=false;
const isAirTravel=mode=>!liveMap&&mode==='air'&&mission.player.kind===0;
const canToggleAir=()=>isAirTravel(mission.stage)&&!transfer.active&&!assist?.open()&&document.hasFocus()&&!document.hidden;
function toggleAirView(){
 if(!airView.toggle(canToggleAir()))return false;
 if(airView.view==='cockpit')driverLensChoice=comfort.driverFov;
 snapNext=true;return true;
}
const isScenarioAirCockpit=()=>['tidal-port','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'].includes(liveMap?.id)&&liveMap.inputVehicle()==='flight'&&liveMap.canDriverView();
function groundedManualPracticeCamera(){
 return !liveMap&&!mapLoading&&!!practice?.manualLandingDrill&&practice===mission&&practice.manualGrounded&&
   canToggleAir()&&inputReady&&!contextLost&&!$('hud').hidden&&!$('air-instruments').hidden&&!$('air-view-control').hidden;
}
const airInstruments=createAirInstruments(document,e=>{
 const switched=isScenarioAirCockpit()?toggleAtvView():toggleAirView();
 rememberScenarioParkView(e,switched);
 airViewPointerFocus=switched&&groundedManualPracticeCamera()&&e?.isTrusted===true&&
   e.detail>0&&e.pointerType!=='touch'&&e.currentTarget===$('air-view-control')&&e.currentTarget===document.activeElement;
 // A pointer click is a temporary HUD interaction, not a keyboard focus switch.
 // Leave native Space/Enter on Tab-focused controls and do not reacquire the mouse.
 if(switched&&modernAir('flight')&&inputReady&&!contextLost&&visibleFlightSeat()&&e?.isTrusted===true&&
    e.detail>0&&e.pointerType!=='touch'&&e.currentTarget===document.activeElement)
  ensureFocus($('view'));
});
function paintFlightEnergy(e,shown){
 const energy=$('flight-energy');
 energy.hidden=!(shown&&e?.kind==='held');
 if(!energy.hidden){
  const used=Math.round(e.energy*100);
  $('flight-energy-bar').value=used;writeText($('flight-energy-value'),used+'%');
 }
}
function paintScenarioAir(a){
 // This cockpit is a flight-owned presenter, not one of the surface instruments.
 const f=a.flight;
 if(a.view!=='run'||a.phase!=='air'||!f||!isScenarioAirCockpit()){
  airInstruments.paint({possible:false});return;
 }
 const key=truckKey();
 airInstruments.paint({possible:true,view:a.driverEye==='rider'?'cockpit':'chase',key:key?formatCode(key):'',
  speedKmH:f.speed*3.6,height:f.height,heading:Number(f.degree??f.heading),phase:f.vertical>.10?'climb':f.vertical<-.10?'descend':'',
  braking:vk('brake')&&f.speed>.05,pitch:a.cockpitPose?.pitch,bank:a.cockpitPose?.bank,below:a.cockpitPose?.below,routeText:a.cockpitPose?.routeText});
}
const rivalStop=createRivalStop(),rivalEffects=mountRivalStop(modelMaps[1][2]);
function paintRivalStop(e,mode){
 const active=Boolean(!liveMap&&run&&e?.kind===2&&(mode==='land'||(mode==='won'&&mission.reason==='land-recovery')));
 const state=rivalStop.read({enabled:active,targetHp:e?.hp,stopped:mission.landStops,reduced:comfort.reduce,
  paused:mission.stage==='paused',now:clock,tick:mission.tickNo,hitTick:mission.lastShot?.tick,terminal:mode==='won'});
 rivalEffects.paint(state,$('view').height);
 return state;
}
const launchPts=[[749,444],[754,446]],aprons=transferScenery(scene,launchPts,sky.land)
for(const o of avatars)scene.add(o)
const my=Object.entries(modelMaps[0]),bad=Object.entries(modelMaps[1])
for(const [,mesh] of [...my,...bad])scene.add(mesh)
sky.bindOptics?.(land.quay,modelMaps.map(m=>m[5]));
const skiFailure=mountSkiFailure(modelMaps[1][5],scene);
let originalWreck=null;
for(const set of people)for(const person of Object.values(set))scene.add(person)
const crate=cargo.root;scene.add(crate);const cargoRail=makeCargoRail(scene);let cargoStage='none';
const sternCradles=modelMaps.map(m=>makeSternCradle(m[5]));
const CARGO_BOTTOM=.0865; // makeCargo's original .045-deep base centered at -.064.
function sternCargo(out,boat,index){
 const seat=sternCradles[index]?.seat;
 if(!seat){anchor(out,boat,'cargo_anchor',0,index===1?.022:.072,0);return out;}
 seat.getWorldPosition(out);out.y+=CARGO_BOTTOM;return out;
}
const recoverFrom=new V(),recoverTo=new V(),recoverEye=new V(),recoverLook=new V(),recoveryBounds=new T.Box3();
function recoveryTurnGuard(rider,heading){
 const ux=Math.cos(heading),uz=-Math.sin(heading),vx=Math.sin(heading),vz=Math.cos(heading);
 const minY=recoveryBounds.setFromObject(rider,true).min.y,ih=.115,slabs=[];
 const temp=[new V(),new V(),new V()];
 rider.traverse(o=>{
  if(!o.isMesh)return;
  const attr=o.geometry.attributes.position,ix=o.geometry.index,N=ix?.count??attr.count;
  for(let j=0;j+2<N;j+=3){
   const idx=k=>ix?ix.getX(j+k):j+k;
   for(let k=0;k<3;k++)o.getVertexPosition(idx(k),temp[k]).applyMatrix4(o.matrixWorld);
   const low=Math.max(0,Math.floor((Math.min(...temp.map(v=>v.y))-minY)/ih));
   const hi=Math.max(low,Math.floor((Math.max(...temp.map(v=>v.y))-minY)/ih));
   const R=temp.map(v=>[v.x*ux+v.z*uz,v.x*vx+v.z*vz]);
   for(let h=low;h<=hi;h++){
    const slab=slabs[h]??=[minY+h*ih,minY+(h+1)*ih,Infinity,-Infinity,Infinity,-Infinity];
    for(const [u,v] of R){
     slab[2]=Math.min(slab[2],u);slab[3]=Math.max(slab[3],u);
     slab[4]=Math.min(slab[4],v);slab[5]=Math.max(slab[5],v);
    }
   }
  }
 });
 return {ux,uz,vx,vz,slabs:slabs.filter(Boolean)};
}
const deckRay=new T.Raycaster(),deckOrigin=new V(),deckDown=new V(0,-1,0);
function deckUnder(x,z,hulls){
 deckRay.set(deckOrigin.set(x,1.85,z),deckDown);
 return deckRay.intersectObjects(hulls,true).find(h=>h.object.visible&&!h.object.userData.recoveryArt)?.point.y??null;
}
function checkRecoveryDeck(route,me,him,headingA,headingB){
 me.updateMatrixWorld(true);him.updateMatrixWorld(true);
 const seats=[];
 const hulls=[him,me],turn=Math.atan2(Math.sin(headingB-headingA),Math.cos(headingB-headingA));
 for(const end of [0,1]){
  const mount=sternCradles[1-end];
  for(const [x,y,z] of mount.feet){
   const contacts=[];
   for(const dx of [-.028,0,.028])for(const dz of [-.010,0,.010]){
    const foot=mount.node.parent.localToWorld(new V(x+dx,y,z+dz));
    const deck=deckUnder(foot.x,foot.z,[hulls[end]]);
    contacts.push(deck===null?null:foot.y-deck);
   }
   seats.push({end,local:[x,y,z],contacts,contact:contacts.every(g=>g!==null&&g>=-.029&&g<=.012)});
  }
 }
 let pallet=Infinity,rail=Infinity;const clashes=[];
 for(let j=0;j<=42;j++){
  const t=j/42,{point,normal}=route.at(t),[x,y,z]=point,bottom=y-route.below;
  // During the slide the cargo keeps boat-space yaw, not track yaw.
  // Scan the extents of the existing cargo plank and its four clamps.
  const yaw=headingA+Math.PI+turn*t*t*(3-2*t),dx=Math.sin(yaw),dz=Math.cos(yaw);
  for(const [a,b] of [
   ...[-.170,-.085,0,.085,.170].flatMap(a=>[-.1825,-.091,0,.091,.1825].map(b=>[a,b])),
   ...[-.184,.184].flatMap(a=>[-.1925,-.146,.146,.1925].map(b=>[a,b]))
  ]){
   const cx=x+a*dz+b*dx,cz=z-a*dx+b*dz;
   const h=deckUnder(cx,cz,hulls);if(h===null)continue;
   pallet=Math.min(pallet,bottom-h);
   if(bottom<h-.01&&clashes.length<12)clashes.push({t,a,b,clear:bottom-h});
  }
  for(const side of [-1,1])for(const edge of [-.017,0,.017]){
   const w=side*RAIL.half+edge,h=deckUnder(x+w*normal[0],z+w*normal[1],hulls);if(h===null)continue;
   rail=Math.min(rail,bottom-RAIL.top-RAIL.thick-h);
  }
 }
 return {seats,pallet:Number.isFinite(pallet)?pallet:null,rail:Number.isFinite(rail)?rail:null,clashes};
}
const pickupRepair=makePickupRepairMount(modelMaps[0][2],course.existingRepairModel());
let recoveryShot=null,seaDisable=null,itemRepair=null,dockLoadView=null;
const releaseInteraction=()=>{
 originalWreck?.(null,comfort.reduce);skiFailure.reset();cargoRail.hide();pickupRepair.reset();recoveryShot=seaDisable=itemRepair=null;delete document.body.dataset.recoveryShot;
 if($('skipRecovery'))$('skipRecovery').hidden=true;
};
$('skipRecovery').onclick=()=>{if(recoveryShot){recoveryShot.skip=true;$('skipRecovery').hidden=true;ensureFocus($('resultAction'))}};
if(qa)window.relayInteractionMotion=()=>({
 recovery:recoveryShot?{id:recoveryShot.specimen,beat:recoveryShot.beat,from:recoveryShot.from,to:recoveryShot.to,
  reduced:!!comfort.reduce,skip:recoveryShot.skip,safeMargin:recoveryShot.route?.margin??null,examined:recoveryShot.examined,rail:recoveryShot.route?{span:recoveryShot.route.span,length:recoveryShot.route.length,bow:recoveryShot.route.bow,integralClearance:recoveryShot.route.hardware,feet:recoveryShot.footing??null,open:recoveryShot.open}:null,point:v3(crate.position),view:v3(cam.position),aim:v3(look)}:null,
 disabled:seaDisable?{roll:seaDisable.roll,at:seaDisable.at}:null,
 stern:skiFailure.debug(),
 boarding:dockLoadView,repairHardware:pickupRepair.debug(),
 repair:itemRepair?{gain:itemRepair.gain,from:itemRepair.from,to:itemRepair.to}:null
});
function paintRecoveryCargo(p,e,me,him,riders){
 sternCargo(recoverFrom,him,1);
 sternCargo(recoverTo,me,0);
 if(recoveryShot?.id!==run?.id){
  const from=recoverFrom.toArray(),to=recoverTo.toArray();
  crate.position.copy(recoverFrom);crate.rotation.y=e.heading+Math.PI;crate.updateMatrixWorld(true);
  const extent=recoveryBounds.setFromObject(crate,true);
  const radius=Math.hypot(Math.max(Math.abs(extent.min.x-from[0]),Math.abs(extent.max.x-from[0])),
   Math.max(Math.abs(extent.min.z-from[2]),Math.abs(extent.max.z-from[2])));
  const shape=[radius,from[1]-extent.min.y,extent.max.y-from[1]];
  const blockers=!comfort.reduce&&!comfort.classicSea&&riders[0]&&riders[1]?[recoveryTurnGuard(riders[0],p.heading),recoveryTurnGuard(riders[1],e.heading)]:[];
  let footing=null;const examined=[];
  const route=sternCradles.every(Boolean)&&blockers.length===2&&blockers.every(b=>b.slabs.length)&&shape.every(Number.isFinite)?
   supportedCargoRoute(from,to,[-Math.sin(e.heading),-Math.cos(e.heading)],[-Math.sin(p.heading),-Math.cos(p.heading)],blockers,shape,r=>{
    const check=checkRecoveryDeck(r,me,him,e.heading,p.heading);
    const clear=check.seats.every(s=>s.contact)&&(check.pallet??0)>=-.005&&(check.rail??0)>=-.010;
    examined.push({bow:r.bow,clear,...check});if(clear){footing=check;return true;}
    return false;
   }):null;
  recoveryShot={id:run.id,specimen:run.targetId,at:clock,from,to,route,examined,
   footing,eye:cam.position.clone(),aim:look.clone(),heading:p.heading,skip:false,beat:'connect',lastFrame:null,stopped:false};
  if(!route){
   // This is not a transfer shot. Fit the same real two hulls, riders and
   // still-present rival cargo into the result, without moving any actor.
   const boxes=[new T.Box3().setFromObject(me,true),new T.Box3().setFromObject(him,true)];
   for(let i=0;i<2;i++)if(riders[i]?.visible)boxes[i].union(new T.Box3().setFromObject(riders[i],true));
   boxes[1].union(new T.Box3().setFromObject(crate,true));
   const center=boxes[0].clone().union(boxes[1]).getCenter(new V());
   const lateral=recoverFrom.clone().sub(recoverTo).setY(0);
   if(lateral.lengthSq()<.08)lateral.set(Math.cos(p.heading),0,-Math.sin(p.heading));
   lateral.normalize();
   const back=new V(-lateral.z,0,lateral.x),forward=new V(Math.sin(p.heading),0,Math.cos(p.heading));
   if(back.dot(forward)>0)back.negate();
   const corners=b=>[b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].flatMap(y=>[b.min.z,b.max.z].map(z=>[x,y,z])));
   recoveryShot.custodyView={originalEye:center.clone().addScaledVector(back,4.8).add(new V(0,3.1,0)).toArray(),
    originalTarget:center.toArray(),endCenter:center.toArray(),boxes:boxes.map(corners)};
  }
 }
 const a=recoveryShot,f=actualSeaCargoFrame(a,recoverFrom.toArray(),recoverTo.toArray(),clock-a.at,comfort.reduce||a.skip);
 a.lastFrame=f;a.stopped=f.stopped;a.beat=f.beat;a.open=f.open;
 if(f.progress===0)crate.position.copy(recoverFrom);
 else if(f.progress>=1)crate.position.copy(recoverTo);
 else crate.position.fromArray(f.point);
 const r=f.progress*f.progress*(3-2*f.progress);
 const da=Math.atan2(Math.sin(p.heading-e.heading),Math.cos(p.heading-e.heading));
 crate.rotation.y=e.heading+Math.PI+da*r;
 cargoRail.paint(a.route,f);
 cargoStage=actualSeaCargoStage(f);
 document.body.dataset.recoveryShot='true';
 $('skipRecovery').textContent='停止交接演出';
 $('skipRecovery').hidden=!!activeCollectorDesk||!a.route||f.stopped||f.beat==='stowed';

}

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
const rescue=vehicle(3,true);scene.add(rescue);rescue.visible=false;rescue.scale.setScalar(.64);let lossRescue=null
const nav=new T.Group()
const board=new T.Mesh(new T.TorusGeometry(.98,.05,8,32),new T.MeshBasicMaterial({color:0xffc453}))
board.rotation.x=Math.PI/2;nav.add(board);nav.visible=false;scene.add(nav)
const drillMarkers=practiceMarker();scene.add(drillMarkers.root);
const freeParking=new T.Group();
freeParking.name='Free practice: actual quay parking bay';
const parkMat=new T.MeshBasicMaterial({color:0x8cf0c5,side:T.DoubleSide});
for(const [x,z,w,d] of [[-FREE_PARK.w/2,0,.052,FREE_PARK.l],[FREE_PARK.w/2,0,.052,FREE_PARK.l],
 [0,-FREE_PARK.l/2,FREE_PARK.w,.052],[0,FREE_PARK.l/2,FREE_PARK.w,.052]]){
 const p=new T.Mesh(new T.PlaneGeometry(w,d),parkMat);p.rotation.x=-Math.PI/2;p.position.set(FREE_PARK.x+x,3.025,FREE_PARK.z+z);freeParking.add(p);
}
freeParking.visible=false;scene.add(freeParking);
const ray=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V()]),new T.LineBasicMaterial({color:0x63fff1,transparent:true,opacity:.8}))
ray.frustumCulled=false;ray.visible=false;scene.add(ray)
const keys=new Set(),fixedGameplay=new Set(['Digit1','Digit2','Escape','Enter','NumpadEnter'])
const dockTap=createDockTap(),restartTap=createDockTap(),flightTap=createDockTap(),apronTap=createDockTap(),mapTransferTap=createDockTap(),marineTap=createDockTap(),mapMarineTap=createDockTap(),pickupRepairTap=createDockTap(),pickupActionTap=createDockTap();
let restartTapKey=null,flightTapKey=null,apronTapKey=null,mapTransferTapKey=null,postSkipThrottle=null,physicalBrakeCode=null;
function clearRestartTap(){restartTap.clear();restartTapKey=null}
function clearFlightTap(){flightTap.clear();flightTapKey=null}
function clearApronTap(){apronTap.clear();apronTapKey=null}
function clearMapTransferTap(){mapTransferTap.clear();mapTransferTapKey=null}
const hasWorldPickup=()=>!!mission.worldPickup||!!practice?.free;
function readoutScale(mode){
 // A world-space bike and truck on the same Original Islands roads use
 // the same kilometre as the distance HUD. Individual model scales are
 // still used for anchors/tire fit, never as a second map metre.
 const worldLand=hasWorldPickup()||(mission.worldBike&&mission.player.kind===1);
 return mode==='land'&&worldLand?ISLANDS_ROAD_KMH:72;
}
function clearHeld(reason){if(reason==='new-flight-attempt')flightPointer?.resetSpeed();endScenarioRearHold();releaseATVInspect();if(reason!==SCENARIO_AIR_BOOT){scenarioFlightLaunchLease=null;flightPointer?.release();}pickupViewPointerFocus=false;bikeViewPointerFocus=false;airViewPointerFocus=false;heldCabDown=null;heldSkiInspect=null;postSkipThrottle=null;scenarioParkViewFocus=null;heldBoostCode=null;heldRollKeys.clear();keys.clear();pickupActionTap.clear();marineTap.clear();mapMarineTap.clear();pickupRepairTap.clear();dockTap.clear();clearRestartTap();clearFlightTap();clearApronTap();clearMapTransferTap();liveMap?.releaseControl?.();mission.clearAirBoostRequest?.();mission.releaseWorldInput?.()}
function dockTapContext(){
 const focus=document.activeElement,swap=$('swap');
 const pickupCamera=pickupViewPointerFocus&&focus===truckViewControl&&isTruckTravel(mission.stage);
 // The original bike also uses this real parked handoff. A pointer-selected
 // camera may hold focus, but never owns a native button activation or active throttle.
 const bikeCamera=bikeViewPointerFocus&&focus===bikeViewControl&&mission.worldBike&&isBikeTravel(mission.stage)&&
  !$('bike-instruments').hidden&&!vk('gas')&&!['Space','Enter','NumpadEnter'].includes(bindings.code('interact'));
 return {owner:mission,focus,code:bindings.code('interact'),allowed:
  inputReady&&!liveMap&&!mapLoading&&!contextLost&&!document.hidden&&document.hasFocus()&&!assist?.open()&&
  (focus===$('view')||focus===swap||pickupCamera||bikeCamera)&&!swap.hidden&&!$('hud').hidden&&mission.stage==='land'&&
  !transfer.active&&mission.dockReady&&mission.enemyAtDock&&mission.enemy.hp>0&&!mission.landStops&&!mission.stalled};
}
function bikeRestartCopy(key){return '已重启 · 停稳后按住 '+key('brake')+' + '+key('reverse')+' 挪车';}
function restartTapContext(code=restartTapKey){
 const focus=document.activeElement,swap=$('swap');
 // The mouse-operated view control may keep its focus after a collision.
 // Its native Space activation and keyboard-driven focus remain untouched.
 const pickupCamera=pickupViewPointerFocus&&focus===truckViewControl&&isTruckTravel(mission.stage)&&
  code!=='Space'&&code===bindings.code('interact');
 const bikeCamera=bikeViewPointerFocus&&focus===bikeViewControl&&isBikeTravel(mission.stage)&&
  !['Space','Enter','NumpadEnter'].includes(code)&&code===bindings.code('interact')&&!$('bike-instruments').hidden;
 // Collision recovery is a distinct one-use action from boarding. It
 // belongs to the current visible stop on the real world-driven vehicle.
 return {owner:mission,focus,code,allowed:
  (code==='Space'||code===bindings.code('interact'))&&inputReady&&!liveMap&&!mapLoading&&!contextLost&&
  !document.hidden&&document.hasFocus()&&!assist?.open()&&(focus===$('view')||focus===swap||pickupCamera||bikeCamera)&&
  !swap.hidden&&!$('hud').hidden&&mission.stage==='land'&&!transfer.active&&
  !!mission.stalled&&(mission.worldPickup||mission.worldBike)};
}
function flightTapContext(code=flightTapKey){
 const focus=document.activeElement,swap=$('swap');
 // After a deliberate pointer seat switch a short confirmed park input
 // must not disappear between steps. Keep native activation on the
 // actual camera button and do not extend this to a formal handoff.
 const groundedPracticeCameraTap=code===flightInteraction()&&!['Space','Enter','NumpadEnter'].includes(code)&&
  airViewPointerFocus&&focus===$('air-view-control')&&groundedManualPracticeCamera()&&!!mission.flightSnapshot?.manual?.parked;
 const lockFallback=code===flightInteraction()&&!['Space','Enter','NumpadEnter'].includes(code)&&
  flightPointer?.permitsKeyboardLanding(focus);
 // Bind this one-use event to the real flight instance and the current
 // ready prompt. A fresh operation, focus change or different key never
 // inherits a press. Space is the already supported accessibility alias.
 return {owner:mission.flight,focus,code,allowed:
  (code===flightInteraction()||code==='Space'&&!modernAir())&&inputReady&&!liveMap&&!mapLoading&&!contextLost&&
  !document.hidden&&document.hasFocus()&&!assist?.open()&&(focus===$('view')||focus===swap||lockFallback||groundedPracticeCameraTap)&&
  !swap.hidden&&!$('hud').hidden&&mission.stage==='air'&&!!mission.flightSnapshot?.gate?.ready&&!transfer.active};
}
function apronTapContext(code=apronTapKey){
 const focus=document.activeElement,swap=$('swap'),exit=transfer.exit;
 // This is the actual aircraft-to-land boarding confirmation, not the
 // earlier landing clearance or the later dock-to-water interaction.
 return {owner:exit,focus,code,allowed:
  (code===flightInteraction()||code==='Space'&&!modernAir())&&inputReady&&!liveMap&&!mapLoading&&!contextLost&&
  !document.hidden&&document.hasFocus()&&!assist?.open()&&(focus===$('view')||focus===swap)&&
  !swap.hidden&&!$('hud').hidden&&atApron(mission)&&!!exit?.ready&&!transfer.land};
}
function marineTapContext(){
 const focus=document.activeElement;
 // The existing formal slowdown item is a one-press action. Never queue
 // Practice only opts in with the authentic sea chase; free boating still cannot queue.
 // No input before pickup, while paused or from another seat.
 return {owner:mission,focus,code:bindings.code('jam'),allowed:(!practice||practice.contactDrill)&&!liveMap&&
  inputReady&&!mapLoading&&!contextLost&&!document.hidden&&document.hasFocus()&&!assist?.open()&&
  focus===$('view')&&!$('hud').hidden&&mission.stage==='sea'&&
  !!mission.seaKit?.charges&&mission.enemy.hp>0};
}
function pickupRepairTapContext(){
 const focus=document.activeElement;
 // Both original-islands free ground vehicles carry the same repair
 // item. A real fresh use press owns exactly one eligible fixed step;
 // the original item rule still owns both repair benefit and consumption.
 const groundSeat=mission.worldPickup&&mission.player.kind===2&&vehicleScope==='pickup'||
  mission.worldBike&&mission.player.kind===1&&vehicleScope==='bike';
 return {owner:run,focus,code:motionCode('use'),allowed:
  !!run&&!practice&&!liveMap&&mission===officialMission&&groundSeat&&
  mission.stage==='land'&&!transfer.active&&
  inputReady&&!mapLoading&&!contextLost&&!document.hidden&&document.hasFocus()&&!assist?.open()&&
  focus===stageCanvas&&!$('hud').hidden&&!$('slot').hidden&&
  mission.carried==='repair'&&mission.player.hp>0&&mission.player.hp<100};
}
function pickupActionTapContext(){
 const focus=document.activeElement;
 return {owner:run,focus,code:motionCode('action'),allowed:
  !!run&&!practice&&!liveMap&&mission===officialMission&&vehicleScope==='pickup'&&
  mission.pickupActionReady?.()&&!transfer.active&&inputReady&&!mapLoading&&!contextLost&&
  !document.hidden&&document.hasFocus()&&!assist?.open()&&focus===stageCanvas&&!$('hud').hidden};
}
function mapTransferContext(code=mapTransferTapKey){
 const focus=document.activeElement,owner=liveMap?.parkedTransferAttempt?.();
 const camera=!!owner&&scenarioParkViewFocus?.owner===owner&&scenarioParkViewFocus.focus===focus&&
  !scenarioParkViewFocus.panel.hidden&&!focus.hidden&&code===flightInteraction()&&!['Space','Enter','NumpadEnter'].includes(code);
 return {owner,focus,code,allowed:!!owner&&(code===flightInteraction()||code==='Space'&&!modernAir())&&
  inputReady&&!mapLoading&&!contextLost&&!document.hidden&&document.hasFocus()&&!assist?.open()&&
  (focus===$('view')||camera||modernAir()&&flightPointer?.permitsKeyboardLanding(focus))&&!$('hud').hidden&&!$('quiet').hidden};
}
function mapMarineContext(){
 const focus=document.activeElement,owner=liveMap?.marineItemAttempt?.();
 return {owner,focus,code:bindings.code('jam'),allowed:!!owner&&inputReady&&
  !mapLoading&&!contextLost&&!document.hidden&&document.hasFocus()&&!assist?.open()&&
  focus===$('view')&&!$('hud').hidden};
}
const consumeMapMarineTap=()=>mapMarineTap.take({...mapMarineContext(),steps:true});
function consumeMapTransferTap(){
 const accepted=mapTransferTap.take({...mapTransferContext(),steps:true});
 if(!mapTransferTap.active())mapTransferTapKey=null;
 return accepted;
}
document.addEventListener('focusout',()=>{bikeViewPointerFocus=false;releaseATVInspect();airViewPointerFocus=false;scenarioParkViewFocus=null;heldCabDown=null;heldSkiInspect=null;postSkipThrottle=null;pickupActionTap.clear();if(modernAir()){heldRollKeys.clear();heldBoostCode=null;}marineTap.clear();mapMarineTap.clear();pickupRepairTap.clear();dockTap.clear();clearRestartTap();clearFlightTap();clearApronTap();clearMapTransferTap()},true);
 // Only veto permission here. A logical key clear at boarding/skip is
 // not physical release of a brake the player still has depressed.
 addEventListener('keydown',e=>{if(e.isTrusted&&e.code===vehicleBindings.code(currentVehicleScope(),'brake')&&document.hasFocus()&&!document.hidden)physicalBrakeCode=e.code;},true);
 addEventListener('keyup',e=>{if(e.isTrusted&&e.code===physicalBrakeCode)physicalBrakeCode=null;},true);

let last=performance.now(),assetDt=0,clock=0,prev='',lostAt=0,look=new V(),did=false
function currentVehicleScope(){
 if(liveMap)return liveMap.inputVehicle();
 const phase=mission.stage==='paused'?mission.resumeAs:mission.stage;
 if(phase==='air'||phase==='landing')return 'flight';
 if(phase==='land'||phase==='dock')return mission.player.kind===1?'bike':mission.player.kind===2?'pickup':null;
 if(phase==='sea')return 'boat';
 return null;
}
function syncVehicleInputs(){
 const next=currentVehicleScope();
 if(next===vehicleScope)return;
 releaseATVInspect();
 if(modernAir()&&next!=='flight'){keys.delete(modernFlightKeys().interact);heldRollKeys.clear();heldBoostCode=null;}
 // The handoff steering latch belongs to a physical key from the departing seat.
 // A different key for the same direction is a genuinely new command.
 if(liveMap&&vehicleScope&&next)for(const dir of ['left','right'])
  if(vehicleBindings.code(vehicleScope,dir)!==vehicleBindings.code(next,dir))liveMap.releaseHandoffSteering?.(dir);
 if(vehicleBindings.discardSwitch(keys,vehicleScope,next))postSkipThrottle=null;
 vehicleScope=next;
}
const motionCode=id=>id==='interact'&&modernAir()?modernFlightKeys().interact:vehicleBindings.code(vehicleScope,id);
const vk=id=>keys.has(motionCode(id));
const interactKeyHeld=()=>vk('interact')||!modernAir()&&keys.has('Space');
const gasHeld=()=>vk('gas')&&!vk('brake');
const handoffWindow=()=>document.hasFocus()&&!document.hidden&&!assist?.open()&&!comfort.reduce;
function clearForHandoff(driverOnly=false){
 heldCabDown=null;pickupActionTap.clear();pickupRepairTap.clear();dockTap.clear();clearRestartTap();clearFlightTap();clearApronTap();
 return retainGasOnHandoff(keys,{gas:motionCode('gas'),brake:motionCode('brake'),
  active:handoffWindow()&&(!driverOnly||document.activeElement===$('view'))});
}
function dockThrottleHint(practiceMode=false){
 // Resolve the destination seat, not the pickup/bike still playing its
 // boarding shot. Keep the old held-pedal clue only when the same motion
 // profile can actually survive the established handoff input rules.
 const boatGas=kb('gas','boat');
 const keep=vehicleBindings.sameMotion(vehicleScope,'boat')&&gasHeld()&&handoffWindow()&&document.activeElement===$('view');
 const repress=!keep&&vk('gas')&&motionCode('gas')===vehicleBindings.code('boat','gas');
 const start=practiceMode?'艇就绪后':'上艇后',fresh=(repress?'松开再按 ':'按 ')+boatGas+' 加速';
 return keep?(practiceMode?'保持 '+boatGas+'，艇就绪再加速':'保持 '+boatGas+'，上艇后加速 · 计时尚未开始'):
  start+fresh+(practiceMode?'':' · 计时尚未开始');
}
function postSkipCanDrive(){
 return inputReady&&!liveMap&&!mapLoading&&!contextLost&&mission.stage==='dock'&&dockSkip&&
   handoffWindow()&&document.activeElement===$('view');
}
function takeOverDock(discardKeys){
 // Takeover may carry only a real, unopposed throttle. Automatic skips
 // discard everything; a manual request first discards the old keys,
 // then may admit a fresh throttle pressed before the next game update.
 postSkipThrottle=null;
 if(discardKeys)clearHeld();
 else clearForHandoff(true);
 mission.previous={};interactHeld=false;
}
function controls(){
 syncVehicleInputs();
 const air=modernAir(),select=air?modernFlightKeys():null,flying=air&&eligibleFlightSeat(),primary=mouseAir()&&pointerFlightSeat();
 if(air&&!flying){heldRollKeys.clear();heldBoostCode=null;}
 const level=primary&&flightPointer?.held()?flightPointer.speedLevel():0;
 return {gas:primary?level===1:vk('gas'),brake:primary?level===-1:vk('brake'),left:!primary&&vk('left'),right:!primary&&vk('right'),up:vehicleScope==='flight'&&!primary&&vk('up'),down:vehicleScope==='flight'&&!primary&&vk('down'),
  ...(air?{airControlMode:'keyboard',airMousePrimary:primary,airTurnScale:tideFlightFeel()?.turn??DEFAULT_FLIGHT_FEEL.turn,airRollLeft:flying&&!primary&&heldRollKeys.has(select.rollLeft),
   airRollRight:flying&&!primary&&heldRollKeys.has(select.rollRight),airBoostHeld:!!(flying&&heldBoostCode&&heldBoostCode===select.boost)}:{}),
  action:vk('action'),interact:interactKeyHeld(),select:vk('select')&&!air,reverse:vk('reverse'),jam:vk('jam'),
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
  signal=scenarioDriveSignal(a,input,liveMap.definition.pace,enabled);
  audio.update(signal);if(a.practice)audio.countdown(null);else if(enabled)audio.countdown(a.left);return;
 }
 const st=mission.stage,front=audioForeground(),enabled=front&&!['paused','won','lost'].includes(st);
 audio.setActive(enabled);
 signal=enabled?driveSignal(st,mission.player,controls(),mission.stalled,mission.startGrace):
  {type:null,speed:0,throttle:0,reverse:false};
 if(enabled&&comfort.roadNoise&&signal.type==='truck')signal.roadRoll=pickupRoadRoll(st,mission.player,mission.stalled,mission.startGrace);
 if(mission.worldBike&&st==='land'&&mission.player.bikeVisual?.walking){signal.throttle=0;signal.reverse=false;}
 audio.update(signal);
 if(st==='sea'&&enabled&&!practice?.skiDrill)audio.countdown(practice?practice.report().left:Math.max(0,(7200-mission.seaTicks)/60));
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
 // Reading or editing controls is never permission to take the wheel.
 if(activeStage()==='paused'&&assist?.open())return;
 clearHeld();truckView.closeRearCheck();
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
// A map or its independent practice can finish loading after the user
// has left the window. The old blur handler saw only the ready menu then;
// initialise the real scene but keep its clock and controls paused until
// a returning player explicitly continues. A quick return during loading
// is not a second pause request.
function settleLaunchedInputFocus(){
 if(!document.hidden&&document.hasFocus()){ensureFocus($('view'));return false;}
 if(['ready','paused','won','lost'].includes(activeStage()))return false;
 pause();
 // This is a fresh driving seat, not the now-closed launch button.
 resumeFocus=$('view');
 return true;
}
let run=null,settled=null,activeEquipped={},inputReady=false,seaNote=null
let originalSeaModule=null;
async function prepareOriginalContact(){
 if(originalSeaModule)return true;
 const source=await import('./islands-rapier-sea-bridge.mjs');
 await source.prepareIslandsRapier();
 // The loading path chooses the actual currently loaded player and rival
 // bodies, including the independent Tidemark model. No per-frame scan.
 const shells=[source.collectIslandsSkiShell(modelMaps[0][5]),source.collectIslandsSkiShell(modelMaps[1][5])];
 originalSeaModule={...source,createIslandsSeaBridge:()=>source.createIslandsSeaBridge(shells)};return true;
}
const originalPhysicalActive=()=>!!(practice?.contactDrill||run?.physicalFinish&&!practice);
const originalHullContact=()=>originalPhysicalActive()&&!!mission.originalSeaBridge?.impact;
const seaRivalActive=()=>!!(practice?.contactDrill||run&&!practice);
const lobby=makeLobby({onLaunch:launch,prepareOriginalContact,onPractice:()=>launchPractice('transfer'),onFreePractice:()=>launchPractice('free'),onBikePractice:()=>launchPractice('bike'),onPhysicalBikePractice:launchPhysicalBikePractice,onAirPractice:e=>launchPractice('air',e),onAirControlPractice:e=>launchPractice('air-controls',e),onManualAirPractice:e=>launchPractice('air-manual',e),onMarkedAirPractice:e=>launchPractice('air-park',e),onSkiPractice:()=>launchPractice('ski'),onSeaContactPractice:launchSeaContactPractice,onATVPractice:launchATVPractice,onATVGatePractice:launchATVGatePractice,onPhysicalPickupPractice:launchPhysicalPickupPractice,onPhysicalSkiPractice:launchPhysicalSkiPractice,onSkiControlPractice:launchSkiControlPractice,onLook:()=>{},mapSpec:scenarioFor,keyLabel:guideKeyLabels,keyboardFlight:guideKeyboardFlight,mouseFlight:guideMouseFlight,showBindings:()=>assist.showBindings(document.activeElement),guideEnabled:()=>comfort.guide,
 onMap:()=>{assist?.sync();syncWeatherControl()},onRulesChange:()=>assist?.sync(),showGuide:()=>assist.show('guide',document.activeElement),hideGuide:()=>assist.apply({guide:false})})
assist=bindAssist(preferences,{stage:activeStage,map:()=>liveMap?.id||lobby.peek().map,
 rules:()=>({...run?{physicalFinish:run.physicalFinish,formalRapierSki:run.formalRapierSki,tidalAssisted:run.tidalAssisted,tidalManualDock:run.tidalManualDock,activeRun:true}:
  liveMap?.definition.practiceMode==='physical-ski'?{physicalSkiPractice:true,skiControlLesson:liveMap.definition.skiControlLesson===true}:
  practice?.contactDrill?{physicalFinish:true,activeRun:true}:practice||liveMap?{}:lobby.launchRules(),keyboardFlight:guideKeyboardFlight(),mouseFlight:guideMouseFlight()}),
 bindings,vehicleBindings,keyLabel:guideKeyLabels,clearHeld:()=>clearHeld(),
 pauseForPanel:()=>{if(!['ready','paused','won','lost'].includes(activeStage()))pause()},
 pauseForBinding:()=>{clearHeld();if(!['ready','paused','won','lost'].includes(activeStage()))pause()},
 onBindingsChange:()=>{clearHeld();driverFeedback.reset();updateKeyLabels();syncFlightSettings();lobby.refreshState()},onChange:(next,old,e)=>{
 comfort=next;
 if(next.reduce&&!old.reduce&&!liveMap&&(transfer.active||mission.stage==='dock'))clearHeld();
 if(next.harborPhoto&&!next.classicSea&&!next.reduce&&next.quality!=='low')sky.preparePort?.(true);
 if(old.quality!==next.quality)resize();
 if(old.reduce!==next.reduce){if(liveMap)mapDrawDirty=true;syncWeatherControl()}
 if(old.sound!==next.sound||old.soundLevel!==next.soundLevel){audioRevision++;audioSettings();audioSync();}
 else if(old.roadNoise!==next.roadNoise)audioSync();
 if(next.sound&&(!old.sound||old.soundLevel===0&&next.soundLevel>0))maybeUnlock(e,!old.sound);
 if(old.guide!==next.guide)lobby.refreshState();
}})
function activeSensitivityOwner(){
 // Opening the real settings panel pauses the active game. Apply only the
 // input gains to this same aircraft seat; never start/advance gameplay.
 if(liveMap)return liveMap.inputVehicle()==='flight'&&['run','paused'].includes(activeStage())&&run?{owner:run,field:'tideFlightFeel'}:null;
 const air=mission.stage==='air'||mission.stage==='paused'&&mission.resumeAs==='air';
 if(!air)return null;
 return practice?.airDrill?{owner:practice,field:'gameFlightFeel'}:run?{owner:run,field:'tideFlightFeel'}:null;
}
function applyLiveSensitivity(f){
 const seat=activeSensitivityOwner();
 if(!seat)return false;
 const next=withLiveFlightSensitivity(seat.owner[seat.field],f);
 if(!next)return false;
 seat.owner[seat.field]=next;
 return true;
}
function paintSensitivity(f){
 for(const a of ['vertical','horizontal']){
  const value=Math.round(f[a]*100),legacy=f.mode==='legacy';
  $('flight-feel-'+a).value=value;$('flight-feel-'+a).disabled=legacy;
  $('flight-feel-'+a+'-number').value=value;$('flight-feel-'+a+'-number').disabled=legacy;
  $('flight-feel-'+a+'-value').textContent=value+'%';
 }
 $('flight-feel-calm').disabled=f.mode==='legacy';
 const current=tideFlightFeel(),active=activeSensitivityOwner();
  $('flight-feel-live-note').textContent=f.mode==='legacy'?'原版兼容模式固定输入灵敏度；选鼠标全向驾驶或键盘主转向后可调。':
  active&&current?.mode!==f.mode?'当前飞行仍使用此前的操控方式；新方式和对应灵敏度下一次出发生效。':
  active?'横向 / 俯仰可直接修改，本次暂停结束后生效。':'横向 / 俯仰可直接修改，下一次出发使用。';
}
function syncFlightSettings(){
 const f=flightFeel.read(),s=modernFlightKeys(f),list=$('flight-feel-boost'),legacy=f.mode==='legacy',mouse=f.mode==='mouse';
 paintSensitivity(f);
 $('flight-feel-turn').value=Math.round(f.turn*100);$('flight-feel-turn').disabled=legacy;
 $('flight-feel-turn-value').textContent=Math.round(f.turn*100)+'% · 下一次出发生效';
 $('flight-feel-mode').value=f.mode;$('flight-feel-follow-roll').checked=f.followRoll;
 $('flight-feel-invert-y').checked=f.invertY;$('flight-feel-invert-y').disabled=legacy;
 $('flight-feel-auto-level').checked=f.autoLevel;$('flight-feel-auto-level').disabled=legacy;
 $('flight-feel-follow-roll').disabled=list.disabled=legacy;
 const options=['Space',...'BYNMUIOLZ'.split('').map(k=>'Key'+k),'Period','Comma'];
 const legal=options.filter(k=>modernFlightKeys({...f,boost:k}).boost===k);
 if(s.boost&&!legal.includes(s.boost))legal.push(s.boost);
 list.replaceChildren(...legal.map(k=>new Option(formatCode(k),k)));list.value=s.boost??'';
 const legacyBoost=legacy?legacyBoostPhysical():null;
 $('flight-feel-keys').textContent=legacy?[
  '鼠标转向／俯仰','左 Shift 观察',vehicleBindings.label('flight','interact')+'/空格 降落确认／换乘',
  legacyBoost?formatCode(legacyBoost)+' 短按加速':'无可用加速键','新版灵敏度、加力键和追尾滚转设置仅用于新鼠标或键盘主转向'
 ].join(' · '):mouse?['鼠标左右转向／上下俯仰','滚轮向上加速／向下减速（中档巡航）','自动侧倾，停手默认保持机头',formatCode(s.interact)+' 降落确认／换乘',formatCode(s.boost)+' 按住加力','左 Shift 观察'].join(' · '):[kb('left','flight')+'/'+kb('right','flight')+' 主转向',
  formatCode(s.rollLeft)+'/'+formatCode(s.rollRight)+' 滚转',formatCode(s.interact)+' 降落确认／换乘',
  formatCode(s.boost)+' 按住加力',kb('up','flight')+'+'+kb('down','flight')+' 同按回平','左 Shift 观察'].join(' · ');
}
function saveFlightSettings(x,reset=false){
 const ok=flightFeel.save(x,reset),live=reset&&applyLiveSensitivity(flightFeel.read());syncFlightSettings();clearHeld();lobby.refreshState();assist.sync();
 writeText($('flight-feel-status'),(ok?'已保存':'本次可用，无法保存到浏览器')+(live?' · 横纵灵敏度本次继续后生效；其余恢复项下次出发':' · 下一次出发生效'));
}
function saveFlightSensitivity(patch){
 const f=flightFeel.read();if(f.mode==='legacy')return;
 const ok=flightFeel.save({...f,...patch}),actual=flightFeel.read(),live=applyLiveSensitivity(actual);
 // Do not rebuild the menu or clear capture on every slider movement. The
 // real settings panel has already paused the game; each edit is usable
 // even before a browser happens to dispatch its final change event.
 paintSensitivity(actual);
 writeText($('flight-feel-status'),(ok?'已保存':'本次可用，无法保存到浏览器')+(live?' · 关闭设置继续后，本次飞行立即使用':' · 下一次出发使用新的鼠标灵敏度'));
}
$('flight-feel-mode').onchange=e=>saveFlightSettings({...flightFeel.read(),mode:e.target.value});
for(const a of ['vertical','horizontal']){
 const apply=e=>{
  const raw=String(e.target.value).trim(),n=Number(raw);
  if(!raw||!Number.isFinite(n)){paintSensitivity(flightFeel.read());return;}
  saveFlightSensitivity({[a]:n/100});
 };
 $('flight-feel-'+a).oninput=apply;$('flight-feel-'+a).onchange=apply;
 $('flight-feel-'+a+'-number').onchange=apply;
}
$('flight-feel-turn').oninput=e=>writeText($('flight-feel-turn-value'),e.target.value+'% · 下一次出发生效');
$('flight-feel-turn').onchange=e=>saveFlightSettings({...flightFeel.read(),turn:Number(e.target.value)/100});
$('flight-feel-calm').onclick=()=>saveFlightSensitivity({vertical:RECOMMENDED_MOUSE_FLIGHT_FEEL.vertical,horizontal:RECOMMENDED_MOUSE_FLIGHT_FEEL.horizontal});
$('flight-feel-auto-level').onchange=e=>saveFlightSettings({...flightFeel.read(),autoLevel:e.target.checked});
$('flight-feel-invert-y').onchange=e=>saveFlightSettings({...flightFeel.read(),invertY:e.target.checked});
$('flight-feel-follow-roll').onchange=e=>saveFlightSettings({...flightFeel.read(),followRoll:e.target.checked});
$('flight-feel-boost').onchange=e=>saveFlightSettings({...flightFeel.read(),boost:e.target.value});
$('flight-feel-reset').onclick=()=>saveFlightSettings(RECOMMENDED_MOUSE_FLIGHT_FEEL,true);
syncFlightSettings();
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
 clearCollectorDesk(true);
 truckView.reset();truckGlass.set(false);cluster.paint(false,0,0);truckInstruments.paint({possible:false});
 skiView.reset();skiInstruments.paint({possible:false});
 bikeView.reset();bikeInstruments.paint({possible:false});
 airView.reset();airGlass.set(false);airInstruments.paint({possible:false});
 rivalStop.reset();paintRivalStop(null,'ready');
 driverFeedback.reset();audio.countdown(null);audioStage='';dockSkip=false;dockAudit=null;transfer.reset();snapNext=false;landPlans.clear();interactHeld=false;
 run={id:hunt.id,start:mission.tickNo,targetId:hunt.targetId,target:hunt.target,isRetry:!!hunt.isRetry};
 activeEquipped=lobby.getState().equipped;settled=null;seaNote=null;cargo.set(run.targetId);$('resultIssue').hidden=true
}
const targetName=()=>practice?.contactDrill?'训练艇':run?.target?.name||'追缉实物';
function startFlight(kind,hunt,gesture){
 if(!stageTimes['launch'])mark('launch');
 clearHeld('new-flight-attempt');assist.close(false);mission.landPick=kind===2?2:1;newAttempt(hunt);run.physicalFinish=!!mission.originalSeaBridge;run.tideFlightFeel=flightFeel.read();mission.go(internalAirMode(run.tideFlightFeel.mode));lobby.setOpen(false);ensureFocus($('view'));
 flightPointer?.launch(gesture);
}
const practiceMode=p=>p?.physicalBikeDrill?'physical-bike':p?.contactDrill?'contact':p?.parkingPractice?'air-park':p?.manualLandingDrill?'air-manual':p?.controlLesson?'air-controls':p?.airDrill?'air':p?.skiDrill?'ski':p?.bikeDrill?'bike':p?.transferDrill?'transfer':'free';
const practiceEntry=mode=>mode==='physical-bike'?'physical-bike-practice-launch':mode==='contact'?'contact-practice-launch':mode==='air-park'?'air-park-practice-launch':mode==='air-manual'?'air-manual-practice-launch':mode==='air-controls'?'air-control-practice-launch':mode==='air'?'air-practice-launch':mode==='ski'?'ski-practice-launch':mode==='bike'?'bike-practice-launch':mode==='transfer'?'practice-launch':'free-practice-launch';
async function launchSeaContactPractice(event){
 const button=event?.currentTarget;
 if(!inputReady||contextLost||liveMap||mapLoading||practice||run||mission.stage!=='ready'||
    !lobby.open()||lobby.peek().map!=='islands'||lobby.peek().tab!=='brief'||!button?.isConnected||button.disabled)return;
 button.disabled=true;button.setAttribute('aria-busy','true');
 try{
  await prepareOriginalContact();
  if(button.isConnected&&lobby.open()&&lobby.peek().map==='islands'&&lobby.peek().tab==='brief'&&!assist.open())launchPractice('contact');
 }catch{
  if(button.isConnected&&lobby.open())lobby.feedback('实碰练习未能载入。可重试，或先用摩托艇自由练习。',true);
 }finally{if(button.isConnected){button.disabled=false;button.removeAttribute('aria-busy')}}
}
const bikeExitMark=new T.Mesh(new T.PlaneGeometry(2.20,.20),new T.MeshBasicMaterial({color:0xefc842,side:T.DoubleSide}));
bikeExitMark.visible=false;bikeExitMark.name='Physical motorcycle practice exit';scene.add(bikeExitMark);
let physicalBikeModule=null,physicalBikeGeometry=null;
async function launchPhysicalBikePractice(event){
 const button=event?.currentTarget;
 if(!inputReady||contextLost||liveMap||mapLoading||practice||run||mission.stage!=='ready'||
    !lobby.open()||lobby.peek().map!=='islands'||lobby.peek().tab!=='brief'||!button?.isConnected||button.disabled)return;
 button.disabled=true;button.setAttribute('aria-busy','true');
 try{
  if(!physicalBikeGeometry){
   physicalBikeModule=await import('./physical-bike-practice.mjs');
   physicalBikeGeometry=await physicalBikeModule.prepareBikePractice(land);
  }
  if(button.isConnected&&lobby.open()&&lobby.peek().map==='islands'&&lobby.peek().tab==='brief'&&!assist.open())
   launchPractice('physical-bike');
 }catch{
  if(button.isConnected&&lobby.open())lobby.feedback('码头的原实体未准备好。练习未开始，正式进度没有改变。',true);
 }finally{if(button.isConnected){button.disabled=false;button.removeAttribute('aria-busy');}}
}
function launchPractice(mode='transfer',gesture){
 if(!inputReady||contextLost||liveMap||mapLoading||run||(!practice&&(mission.stage!=='ready'||lobby.peek().map!=='islands')))return;
 let physicalBikeDrill=null;
 if(mode==='physical-bike'){
  if(!physicalBikeModule||!physicalBikeGeometry)return;
  try{physicalBikeDrill=new physicalBikeModule.PhysicalBikePractice(terrain,land.surveyedRoad.mesh,physicalBikeGeometry);}
  catch{lobby.feedback('摩托刚体未准备好。正式进度未变。',true);return;}
 }
 const contactDrill=mode==='contact'&&originalSeaModule?new IslandsContactPractice({terrain,bridge:originalSeaModule.createIslandsSeaBridge()}):null;
 if(mode==='contact'&&!contactDrill?.go()){
  contactDrill?.dispose();lobby.feedback('实碰练习暂不可用。正式进度未改变。',true);return;
 }
 const FlightDrill=['air-manual','air-park'].includes(mode)?IslandsManualLandingPractice:mode==='air-controls'?IslandsFlightControlPractice:mode==='air'?IslandsFlightPractice:null;
 const flightDrill=FlightDrill?new FlightDrill({terrain,visualAirGround:surface,roadWorld:land.surveyedRoad.mesh,requirePark:mode==='air-park',runwayShell:whiteTowerRunwayShell,airTerrainShell:islandsAirTerrainShell}):null;
 if(flightDrill)flightDrill.gameFlightFeel=flightFeel.read();
 if(flightDrill&&!flightDrill.go(internalAirMode(flightDrill.gameFlightFeel.mode))){lobby.feedback('当前空中练习起点不在可飞区域。正式进度未变。',true);return;}
 const skiDrill=mode==='ski'?new IslandsSkiPractice({terrain}):null;
 if(skiDrill&&!skiDrill.go()){lobby.feedback('码头的水上起点暂时不可用。正式进度未改变。',true);return;}
 clearHeld();flightPointer?.resetSpeed();assist.close(false);sky.releaseOptics?.();
 practice?.dispose?.();seaNote=null;
 practice=physicalBikeDrill||contactDrill||flightDrill||skiDrill||(mode==='bike'?new WorldBikeDrill(terrain,land.surveyedRoad.mesh):new WorldPickupDrill(terrain,land.surveyedRoad.mesh,{transfer:mode==='transfer'}));mission=practice;mission.outerShoalContact=land.shoal.contact;settled=null;cargo.set(null);applyIslandsWeather(weatherIndex);
 activeEquipped=lobby.getState().equipped;
 truckView.reset();truckGlass.set(false);cluster.paint(false,0,0);truckInstruments.paint({possible:false});
 skiView.reset();skiInstruments.paint({possible:false});driverFeedback.reset();audio.countdown(null);audioStage='';
 transfer.reset();landPlans.clear();interactHeld=false;dockSkip=false;dockAudit=null;focusReturn=false;resumeFocus=null;
 rivalStop.reset();paintRivalStop(null,'ready');
 prev='';followMode='';followHeading=null;snapNext=true;document.body.classList.add('dock-practice');document.body.classList.toggle('air-practice',!!flightDrill);document.body.classList.toggle('contact-practice',!!contactDrill);
 lobby.setOpen(false);audioSync();
 if(physicalBikeDrill){
  const gate=physicalBikeDrill.exitGate;
  bikeExitMark.position.set(gate.x,3.016,gate.z);
  bikeExitMark.rotation.set(-Math.PI/2,Math.atan2(gate.fx,gate.fz),0,'YXZ');
  bikeExitMark.visible=true;bikeView.reset();
 }else bikeExitMark.visible=false;
 if(flightDrill?.controlLesson)airView.reset();
 const backgroundPaused=settleLaunchedInputFocus();
 if(flightDrill&&!backgroundPaused)flightPointer?.launch(gesture);
}
function launch(kind=lobby.preferred(),expectedTargetId,map='islands',mapVehicle=null,intercept=false,gesture=null,tidalAssisted=false,physicalFinish=false,formalRapierPickup=false,formalRapierSki=false,tidalManualDock=false,formalATVConnected=false){
 if(!inputReady||contextLost||liveMap||mapLoading||practice||mission.stage!=='ready')return
 const scenario=scenarioFor(map);
 if(scenario){loadMapScenario(scenario,expectedTargetId,landVehicleFor(map,mapVehicle),map==='tidal-port'&&intercept===true,gesture,tidalAssisted,physicalFinish,formalRapierPickup,formalRapierSki,map==='tidal-port'&&tidalManualDock===true,map==='tidal-port'&&formalATVConnected===true);return}
 const hunt=planHunt({expectedTargetId});if(hunt){
  officialMission.setOriginalSeaBridge(physicalFinish&&originalSeaModule?originalSeaModule.createIslandsSeaBridge():null);
  startFlight(kind,hunt,gesture);
 }
}
function launchATVPractice(){return launchTidalATVPractice(false)}
function launchATVGatePractice(){return launchTidalATVPractice(true)}
function launchTidalATVPractice(lesson){
 if(!inputReady||contextLost||mapLoading||practice||liveMap||run||mission.stage!=='ready'||lobby.peek().map!=='tidal-port')return;
 const def=scenarioFor('tidal-port'),scenario=lesson?def?.atvGatePractice?.():def?.atvPractice?.();
 if(scenario)return loadMapScenario(scenario);
}
function launchPhysicalPickupPractice(){
 if(!inputReady||contextLost||mapLoading||practice||liveMap||run||mission.stage!=='ready'||lobby.peek().map!=='tidal-port')return;
 const scenario=scenarioFor('tidal-port')?.physicalPickupPractice?.();
 if(scenario)return loadMapScenario(scenario);
}
function launchPhysicalSkiPractice(){return launchTidalSkiPractice(false)}
function launchSkiControlPractice(){return launchTidalSkiPractice(true)}
function launchTidalSkiPractice(lesson){
 if(!inputReady||contextLost||mapLoading||practice||liveMap||run||mission.stage!=='ready'||lobby.peek().map!=='tidal-port')return;
 const def=scenarioFor('tidal-port'),scenario=lesson?def?.skiControlPractice?.():def?.physicalSkiPractice?.();
 if(scenario)return loadMapScenario(scenario);
}
async function loadMapScenario(scenario,expectedTargetId,mapVehicle,intercept=false,gesture=null,tidalAssisted=false,physicalFinish=false,formalRapierPickup=false,formalRapierSki=false,tidalManualDock=false,formalATVConnected=false){
 mapLoading=true;clearHeld();assist.close(false);$('deck').inert=true;$('labels').inert=true;
 $('load').hidden=false;let made=null,scenarioAirStarted=false;
 if(!scenario.practiceMode&&hasScenarioFlightPointer(scenario.id)&&gesture?.isTrusted===true&&gesture.pointerType!=='touch'){
  scenarioFlightLaunchLease=SCENARIO_AIR_BOOT;ensureFocus($('view'));
  if(!flightPointer.launch(gesture))scenarioFlightLaunchLease=null;
 }
 try{
  await boot('准备'+scenario.label+'：路线、地形与碰撞…');
  made=await openScenario(scenario,renderer);mapsCreated++;
  if(!inputReady||contextLost)return
  if(scenario.practiceMode){
   made.start(null,lobby.getState().equipped,k=>lobby.entries.get(k));
   liveMap=made;made=null;settled=null;cargo.set(null);
   document.body.classList.add('atv-practice');showScenario();
  }else{
   const hunt=planHunt({expectedTargetId});if(!hunt)return
   liveMap=made;made=null;startScenario(hunt,mapVehicle,intercept,scenarioFlightLaunchLease,tidalAssisted,physicalFinish,formalRapierPickup,formalRapierSki,tidalManualDock,formalATVConnected);scenarioAirStarted=hasScenarioFlightPointer(liveMap.id);
  }
 }catch(e){
  if(!contextLost){lobby.refreshState();lobby.feedback(scenario.label+'未能加载，可返回三岛。已取得的进度不受影响。',true)}
  console.error(e);
 }finally{
  if(made){made.dispose();mapsReleased++}
  mapLoading=false;scenarioFlightLaunchLease=null;
  if(!scenarioAirStarted)flightPointer.release();
  if(!contextLost){$('load').hidden=true;$('deck').inert=false;$('labels').inert=false;if(!liveMap)ensureFocus($('go'))}
  flightPointer.sync();
 }
}
function startScenario(hunt,mapVehicle=run?.mapVehicle??null,intercept=run?.intercept??false,nativeLaunch=null,tidalAssisted=run?.tidalAssisted??false,physicalFinish=run?.physicalFinish??false,formalRapierPickup=run?.formalRapierPickup??false,formalRapierSki=run?.formalRapierSki??false,tidalManualDock=run?.tidalManualDock??false,formalATVConnected=run?.formalATVConnected??false){
 flightPointer?.resetSpeed();clearHeld(hasScenarioFlightPointer(liveMap?.id)&&nativeLaunch===SCENARIO_AIR_BOOT?SCENARIO_AIR_BOOT:null);assist.close(false);newAttempt(hunt);
 run.mapId=liveMap.id;run.mapVehicle=mapVehicle;run.intercept=liveMap.id==='tidal-port'&&intercept===true;
 run.tideFlightFeel=flightFeel.read();
 run.tidalAssisted=liveMap.id==='tidal-port'&&!run.intercept&&tidalAssisted===true;
 run.tidalManualDock=liveMap.id==='tidal-port'&&tidalManualDock===true;
 run.formalRapierPickup=liveMap.id==='tidal-port'&&mapVehicle!=='trail_atv'&&formalRapierPickup===true;
 run.formalATVConnected=liveMap.id==='tidal-port'&&mapVehicle==='trail_atv'&&formalATVConnected===true;
 run.formalRapierSki=liveMap.id==='tidal-port'&&!run.intercept&&formalRapierSki===true;
 run.physicalFinish=['tidal-port','white-reef-lagoon','ridge-reservoir','polar-lantern-bay'].includes(liveMap.id)&&!run.intercept&&(physicalFinish===true||run.formalRapierSki);
 liveMap.start(run.targetId,activeEquipped,k=>lobby.entries.get(k),{landVehicle:mapVehicle,intercept:run.intercept,tidalAssisted:run.tidalAssisted,physicalFinish:run.physicalFinish,formalRapierPickup:run.formalRapierPickup,formalRapierSki:run.formalRapierSki,formalATVConnected:run.formalATVConnected,tidalManualDock:run.tidalManualDock,airControlMode:internalAirMode(run.tideFlightFeel?.mode),airMousePrimary:run.tideFlightFeel?.mode==='mouse'});
 showScenario();
}
function showScenario(){
 mapDrawDirty=true;mapStage='';prev='';mapDimensions='';
 document.body.dataset.activeMap=liveMap.id;
 placeScenarioFigures(document,!!liveMap.definition.practiceMode);
 liveMap.setFog(scenarioWeatherChoices.get(liveMap.id)===true);
 lobby.setOpen(false);assist.sync();syncWeatherControl();settleLaunchedInputFocus();
}
function stopScenario(){
 $('flight-energy').hidden=true;
 scenarioFlightLaunchLease=null;flightPointer.release();
 if(!liveMap)return;
 liveMap.dispose();liveMap=null;placeScenarioFigures(document,false);mapsReleased++;mapStage='';mapDimensions='';atvInstruments.paint({possible:false});
 paintScenarioRear(false);delete document.body.dataset.activeMap;document.body.classList.remove('atv-practice');prev='';
 $('tidal-choice').hidden=true;$('map-route-info').hidden=true;
 syncWeatherControl();
 $('view').setAttribute('aria-label','群岛追缉 3D 实况');audio.countdown(null)
}
function returnToDeck({page='brief',specimen=null}={}){
 clearCollectorDesk(true);
 const localPractice=liveMap?.definition.practiceMode;
 const wasPractice=!!practice||!!localPractice,entry=liveMap?.definition.atvGateLesson?'atv-gate-practice-launch':liveMap?.definition.skiControlLesson?'ski-control-practice-launch':localPractice==='physical-ski'?'physical-ski-practice-launch':localPractice==='physical-pickup'?'physical-pickup-practice-launch':localPractice==='atv'?'atv-practice-launch':practiceEntry(practiceMode(practice));
 if(practice){
  practice.dispose?.();practice=null;mission=officialMission;closePracticeRain();bikeExitMark.visible=false;
  document.body.classList.remove('dock-practice','air-practice','contact-practice');drillMarkers.set(false);
  prev='';followMode='';followHeading=null;snapNext=true;focusReturn=false;resumeFocus=null;audioStage='';
 }
 truckView.reset();truckGlass.set(false);cluster.paint(false,0,0);truckInstruments.paint({possible:false});
 skiView.reset();skiInstruments.paint({possible:false});
 bikeView.reset();bikeInstruments.paint({possible:false});
 airView.reset();airGlass.set(false);airInstruments.paint({possible:false});
 rivalStop.reset();paintRivalStop(null,'ready');
 sky.releaseOptics?.();clearHeld();assist.close(false);stopScenario();mission.reset();transfer.reset();landPlans.clear();interactHeld=false;dockSkip=false;dockAudit=null;driverFeedback.reset();audio.countdown(null);audioSync();
 if(run)lobby.progress.abandonHunt(run.id);
 run=null;settled=null;seaNote=null;lossRescue=null;rescue.visible=false;cargo.set(null);vault.clear();cargoStage='none';
 lobby.setOpen(true,{reenter:true,page,specimen});syncWeatherControl();
 ensureFocus(page==='collection'?$('treasure-'+specimen)||$('vault-tab'):wasPractice?$(entry)||$('go'):$('go'))
}
function restartFromAir(gesture){
 if(!inputReady||contextLost||mapLoading)return;
 if(practice){launchPractice(practiceMode(practice),gesture);return}
 if(!run&&(liveMap?.definition.skiControlLesson||liveMap?.definition.atvGateLesson)&&liveMap.modelState().view==='paused'){
  clearHeld();assist.close(false);
  const restart=liveMap.definition.atvGateLesson?liveMap.restartATVGatePractice:liveMap.restartSkiControlPractice;
  if(restart(lobby.getState().equipped,k=>lobby.entries.get(k))){settled=null;cargo.set(null);showScenario();audioSync()}
  return;
 }
 if(liveMap?.definition.practiceMode)return; // A hidden formal restart never starts a hunt from practice.
 const hunt=planHunt();if(!hunt)return;
 if(liveMap){
  startScenario(hunt);
  // A deliberate fresh takeoff follows the same native gesture policy as
  // the initial launch. Plain Continue and checkpoint retries are unchanged.
  if(hasScenarioFlightPointer(liveMap.id))flightPointer.launch(gesture);
  return
 }
 sky.releaseOptics?.();mission.reset();startFlight(lobby.preferred(),hunt,gesture)
}
function canRetryRidgeRunway(state=liveMap?.modelState()){
 return !!run&&liveMap?.id==='ridge-reservoir'&&state?.view==='paused'&&state.phase==='air'&&state.flight?.runwayRetry===true;
}
// The safety/retry key must not act as the normal paused Continue button.
function retryRidgeRunway(){
 if(!inputReady||contextLost||mapLoading||assist.open()||document.hidden||!document.hasFocus()||
    $('ridge-runway-retry').hidden||!canRetryRidgeRunway())return false;
 checkpoint();return true;
}
function retryPausedScenarioCommand(){
 if(!inputReady||contextLost||mapLoading||!liveMap||activeStage()!=='paused'||
    assist.open()||document.hidden||!document.hasFocus())return false;
 // Only a real completed/failed practice owns its existing fresh start.
 // Ordinary paused lessons stay paused. A real overrun has a separate
 // existing same-target retry; never redirect either case to a new hunt.
 if(!run&&liveMap.practiceRetryReady?.()){handleStage();return true;}
 return retryRidgeRunway();
}
function checkpoint(){
 if(!run||!inputReady||contextLost)return;
 const hunt=planHunt({retryOf:run.id});if(!hunt)return;
 if(liveMap){startScenario(hunt);return}
 clearHeld('new-flight-attempt');assist.close(false);const feel=flightFeel.read();mission.preferredAirMode=feel.mode==='mouse'?'keyboard':feel.mode;mission.retry();newAttempt(hunt);
 // A same-target checkpoint retry keeps the real original-sea bridge. Restore
 // the run's chosen physical mode just as a normal fresh departure does.
 run.physicalFinish=!!mission.originalSeaBridge;run.tideFlightFeel=feel;lobby.setOpen(false);ensureFocus($('view'))
}
function handleStage(gesture){
 const st=activeStage();
 if(!run&&liveMap?.practiceRetryReady?.()){
  clearHeld();assist.close(false);
  if(liveMap.retryFailedPractice(lobby.getState().equipped,k=>lobby.entries.get(k))){
   settled=null;cargo.set(null);showScenario();audioSync();
  }
  return;
 }
 if(practice&&['won','lost'].includes(st)){launchPractice(practiceMode(practice),gesture);return}
 if(st==='paused')pause();
 else if(st==='lost')checkpoint();
 else if(st==='won')returnToDeck()
}
function settle(){
 if(practice||!run||settled||!['won','lost'].includes(mission.stage))return;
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
const collectorButton=$('collector-desk-button');
let collectorDesk=null,activeCollectorDesk=null,collectorRequest=null;
// A result reserves the collectible once. On these actual Tide Port
// physical runs nothing crosses the seawater at the moment of settlement.
function tidalCargoSecured(state=liveMap?.modelState()){
 return liveMap?.id==='tidal-port'&&run?.mapId==='tidal-port'&&run.physicalFinish===true&&
  state?.view==='won'&&state?.physicalRecovery?.contact!=null&&state.physicalRecovery.settled===true;
}
// These four actual physical-recovery sessions share a settled/contact
// projection; Polar additionally requires positive real-boat identification.
// No other mode or merely nearby object is eligible.
function scenarioCargoSecured(state=liveMap?.modelState()){
 const id=liveMap?.id;
 if(id==='tidal-port')return tidalCargoSecured(state);
 return ['ridge-reservoir','white-reef-lagoon','polar-lantern-bay'].includes(id)&&
  run?.mapId===id&&run.physicalFinish===true&&state?.view==='won'&&
  state.physicalRecovery?.contact!=null&&state.physicalRecovery.settled===true&&
  (id!=='polar-lantern-bay'||state.confirmed===true);
}
function collectorDeskEligible(){
 if(contextLost||practice||!run||!settled?.ok||settled.targetId!==run.targetId||!collectorDeskAvailable(settled.targetId))return false;
 // Land capture already reserves a real specimen on the stopped rival.
 // A later harbor display is optional, read-only, and never a roadside grab.
 if(!liveMap&&(!run.mapId||run.mapId==='islands')&&mission.stage==='won'&&mission.reason==='land-recovery'&&
    mission.landStops===true&&mission.landedOnce===true&&mission.enemy?.kind===2&&mission.enemy.hp===0&&mission.enemy.speed===0&&
    ((mission.player?.kind===2&&mission.worldPickup===true)||(mission.player?.kind===1&&mission.worldBike===true))){
  return settled.id===run.id&&settled.outcome==='won'&&settled.reason==='land-recovery';
 }
 // Sea handoffs retain the actual contact/settled requirement.
 if(run?.physicalFinish!==true)return false;
 if(liveMap)return scenarioCargoSecured();
 return mission.stage==='won'&&mission.reason==='sea-recovery'&&mission.originalSeaBridge?.read()?.settled===true;
}
function drawActiveCollectorDesk(){
 if(!activeCollectorDesk||!collectorDeskEligible()||run.id!==activeCollectorDesk.id||settled.targetId!==activeCollectorDesk.targetId)return false;
 collectorDesk.draw(renderer,{elapsed:clock-activeCollectorDesk.at,reduce:comfort.reduce,width:innerWidth,height:innerHeight});
 renderCalls++;return true;
}
function clearCollectorDesk(hide=false){
 collectorRequest=null;activeCollectorDesk=null;collectorDesk?.hide();
 if(hide){collectorDesk?.drop();collectorDesk=null;}
 delete document.body.dataset.collectorDesk;
 $('collector-desk-caption').hidden=true;
 collectorButton.removeAttribute('aria-busy');collectorButton.hidden=hide;
 collectorButton.textContent='查看回港交接';collectorButton.setAttribute('aria-pressed','false');
}
collectorButton.onclick=async()=>{
 if(activeCollectorDesk){clearCollectorDesk();return;}
 if(!collectorDeskEligible()||collectorRequest)return;
 const id=run.id,targetId=settled.targetId,request={id,targetId};collectorRequest=request;
 collectorButton.setAttribute('aria-busy','true');collectorButton.textContent='准备回港画面…';
 try{
  const cached=collectorDesk?.targetId===targetId?collectorDesk:null;
  const next=cached??await import('./collector-desk-view.mjs').then(m=>m.createCollectorDesk(specimens,vault,targetId));
  if(collectorRequest!==request||!collectorDeskEligible()||run.id!==id||settled.targetId!==targetId){
   if(!cached)next.drop();
   return;
  }
  if(next!==collectorDesk){collectorDesk?.drop();collectorDesk=next;}
  activeCollectorDesk={id,targetId,at:clock};
  document.body.dataset.collectorDesk='true';
  $('collector-desk-caption').textContent=next.mode==='tray'?'回港后 · 保持原托承载，滑放 '+targetName()+'，不另计分。':'回港后 · '+targetName()+'收纳，不另计分。';
  $('collector-desk-caption').hidden=false;$('skipRecovery').hidden=true;
  collectorButton.textContent=liveMap?.id==='tidal-port'?'返回货港结果':liveMap?'返回'+liveMap.definition.label+'结果':mission.reason==='land-recovery'?'返回陆地结果':'返回外湾结果';collectorButton.setAttribute('aria-pressed','true');
 }catch{
  if(collectorRequest===request)collectorButton.textContent='回港画面未载入 · 重试';
 }finally{
  if(collectorRequest===request){collectorRequest=null;collectorButton.removeAttribute('aria-busy');}
 }
};
$('resultAction').onclick=handleStage;
$('ridge-runway-retry').onclick=retryRidgeRunway;
$('resultBack').onclick=()=>returnToDeck();
$('resultCollection').onclick=()=>{if(settled?.ok&&settled.outcome==='won')returnToDeck({page:'collection',specimen:settled.targetId})};
$('pause').onclick=pause;$('weatherToggle').onclick=stepWeather;$('restart').onclick=restartFromAir;
for(let i=1;i<=2;i++)$('tidal-route-'+i).onclick=()=>{liveMap?.choose(i);ensureFocus($('view'))};
const stageCanvas=$('view');let dockDrag=null
// One native capture, two kinds of entry: original flight starts during
// the genuine gesture; the other maps finish loading asynchronously.
// Neither accepts relative input until the real flight HUD is visible.
function islandsFlightSeat(){
 const playerFlight=(!practice&&!!run&&mission===officialMission)||(practice?.airDrill&&mission===practice);
 return !liveMap&&!mapLoading&&playerFlight&&mission.stage==='air'&&mission.player.kind===0&&!transfer.active&&!practice?.manualGrounded;
}
function islandsMouseFlightSeat(){
 return islandsFlightSeat()||!liveMap&&!mapLoading&&practice?.manualLandingDrill&&practice===mission&&practice.manualGrounded&&practice.gameFlightFeel?.mode==='mouse'&&mission.stage==='air'&&mission.player.kind===0&&!transfer.active;
}
function eligibleFlightSeat(){return liveMap?(liveMap.airborneFlightSeat?.()??liveMap.flightPointerSeat()):islandsFlightSeat();}
function pointerFlightSeat(){
 if(eligibleFlightSeat())return true;
 return liveMap?run?.tideFlightFeel?.mode==='mouse'&&liveMap.flightPointerSeat():islandsMouseFlightSeat();
}
// The host owns elapsed real-game time. Only the default, mouse-only
// flight seat waits for real relative input ownership; the old opt-in
// keyboard/legacy modes and all non-aircraft phases remain live as before.
function mouseFlightCaptureWaiting(){
 if(!mouseAir('flight')||!pointerFlightSeat()||flightPointer?.held())return false;
 const confirmReady=liveMap?!!liveMap.parkedTransferAttempt?.():!!mission.flightSnapshot?.gate?.ready;
 const confirmation=confirmReady&&(interactKeyHeld()||(liveMap
  ?mapTransferTap.active()&&mapTransferContext().allowed
  :flightTap.active()&&flightTapContext().allowed));
 return waitsForMouseFlightCapture({mouse:true,seat:true,captured:false,confirmReady,confirmation:!!confirmation});
}
function suspendMouseAircraft(){
 if(!mouseFlightCaptureWaiting())return false;
 heldBoostCode=null;heldRollKeys.clear();
 return true;
}
function visibleFlightSeat(){
 return !mapLoading&&!$('hud').hidden&&$('cover').hidden&&$('deck').hidden&&document.body.dataset.stage==='air'&&
  (!liveMap||hasScenarioFlightPointer(document.body.dataset.activeMap))&&pointerFlightSeat();
}
flightPointer=bindFlightPointer({doc:document,win:window,canvas:stageCanvas,
 button:$('flight-pointer-button'),label:$('flight-pointer-label'),panel:$('flight-pointer-panel'),
 allowed:()=>!contextLost&&inputReady&&!document.hidden&&document.hasFocus()&&!assist?.open()&&
  ((mapLoading&&scenarioFlightLaunchLease===SCENARIO_AIR_BOOT)||pointerFlightSeat()),
 visible:visibleFlightSeat,feel:()=>liveMap?run?.tideFlightFeel??null:practice?.airDrill?practice.gameFlightFeel:run?.tideFlightFeel??null,waiting:mouseFlightCaptureWaiting});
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
 if(started){clearForHandoff();assist.close(false);ensureFocus($('view'))}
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
 // Explicitly skipping is a fresh start, like pause/resume. Do not launch
 // the new vehicle using a physical key carried through the skipped shot.
 snapNext=true;clearHeld();ensureFocus($('view'))
 if(postSkipCanDrive())postSkipThrottle={owner:mission,code:motionCode('gas'),pressed:false};
}
$('skipTransfer').onclick=skipTransfer;
$('swap').onclick=event=>{
 if(mission.stage==='air'&&practice?.manualLandingDrill){
  // This button confirms the physical parked practice state, rather
  // than completing a landing in a DOM callback on an old physics pose.
  // It must obey the same no-throttle intent and next fixed-step check
  // as the actual manual practice confirmation key.
  ensureFocus($('swap'));
  const code=flightInteraction(),context=flightTapContext(code),input=controls();
  if(offerManualParkConfirm(flightTap,input,context,event?.isTrusted===true))flightTapKey=code;
  else if(!flightTap.active())flightTapKey=null;
  return;
 }
 if(mission.stage==='air'&&mission.requestAirLanding?.()){flightPointer?.release();ensureFocus($('view'));return;}
 if(transfer.land||!['landing','land'].includes(mission.stage))return
 if(atApron(mission)){boardLand();return}
 if(mission.stage!=='land')return;
 clearRestartTap();
 if((mission.worldPickup||mission.worldBike)&&!mission.stalled){
  // The ordinary world-driven parking button must not insert artificial
  // neutral-pedal ticks. Consume the same current parked intent as a key.
  ensureFocus($('swap'));
  const input=controls(),context=dockTapContext();
  offerWorldLandConfirm(dockTap,mission.worldBike?'bike':'pickup',input,context,event?.isTrusted===true);
  return;
 }
 mission.step(TICK,{interact:false});mission.step(TICK,{interact:true});
 if(mission.stage==='dock'){clearForHandoff();ensureFocus($('view'))}
}
function simulate(dt){
 const before=mission.stage,input=controls(),steps=dt>0&&mission.bank+Math.min(dt,.25)+1e-9>=TICK;
 if(practice?.controlLesson){input.lessonView=airView.view;input.lessonBoostHeld=!!heldBoostCode&&heldBoostCode===boostPhysical();}
 if(islandsMouseFlightSeat()&&flightPointer?.held())input.readFlightPointer=flightPointer.readTick;
 if(flightTap.active()){
  if(flightTap.take({...flightTapContext(),steps})){
   input.interact=true;
   if(mission.previous.interact)mission.previous={...mission.previous,interact:false};
  }
  if(!flightTap.active())flightTapKey=null;
 }
 if(dockTap.active()&&dockTap.take({...dockTapContext(),steps})){
  input.interact=true;
  // A second physical down/up can happen before a fixed step saw the
  // first release. That new accepted down is an edge, not a key repeat.
  if(mission.previous.interact)mission.previous={...mission.previous,interact:false};
 }
 if(restartTap.active()){
  if(restartTap.take({...restartTapContext(),steps})){
   input.interact=true;
   if(mission.previous.interact)mission.previous={...mission.previous,interact:false};
  }
  if(!restartTap.active())restartTapKey=null;
 }
 if(marineTap.active()&&marineTap.take({...marineTapContext(),steps})){
  // The normal item rules still check cooldown and distance at this
  // actual simulation step; this is a fresh edge, not a held activation.
  input.jam=true;
  if(mission.previous.jam)mission.previous={...mission.previous,jam:false};
 }
 if(before==='land'&&pickupRepairTap.active()&&pickupRepairTap.take({...pickupRepairTapContext(),steps})){
  input.use=true;
  if(mission.previous.use)mission.previous={...mission.previous,use:false};
 }
 // A complete trusted tap delivered between frames may be consumed by
 // exactly the next eligible update. The normal held action and its
 // existing range, facing and cooldown rules are unchanged.
 if(before==='land'&&pickupActionTap.active()&&pickupActionTap.take({...pickupActionTapContext(),steps}))input.action=true;
 const edge=input.interact&&!interactHeld;
 interactHeld=!!input.interact;
 if(before==='paused')return;
 if(before==='landing'){
  if(practice?.airDrill){mission.step(dt,{interact:false});return;}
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
  // A short confirmation may finish between fixed updates. Only an
  // actual ready apron can consume its own one-shot key edge.
  const tapped=apronTap.take({...apronTapContext(),steps});
  if(!apronTap.active())apronTapKey=null;
  // Idle selection keeps the original clock. Only new visual motion freezes the race.
  if(edge||tapped){
   chooseLand(input);
   if(boardLand())return;
  }
  mission.step(dt,{...input,interact:false});
  return
 }
 if(before==='dock'&&(dockSkip||comfort.reduce)){
  dockAudit={kind:'ski',skip:true,at:mission.stageTick,sea:0};
  const fresh=postSkipThrottle?.owner===mission&&postSkipThrottle.pressed&&
   postSkipThrottle.code===motionCode('gas')&&postSkipCanDrive()&&
   physicalBrakeCode!==motionCode('brake')&&gasHeld();
  finishDock(mission);takeOverDock(!fresh);snapNext=true;dockSkip=false;
  return
 }
 const by=before==='dock'?Math.min(dt,Math.max(0,(DOCK_END-mission.stageTick)*TICK-mission.bank)):dt;
 mission.step(by,input);
 if(before==='air'&&mission.stage!=='air')flightPointer?.release();
 if(before==='land'&&mission.stage==='dock'){
  if(practice?.worldDrill)closePracticeRain();clearForHandoff();
  if(document.activeElement===$('swap')||document.activeElement===bikeViewControl)ensureFocus($('view'));
 }
 if(before==='dock'&&mission.stage==='sea'){
  takeOverDock(false);
  dockAudit={kind:'ski',skip:false,at:360,sea:mission.seaTicks};
 }
}
addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.getModifierState?.('AltGraph')||e.isComposing||['Process','Dead'].includes(e.key)||e.keyCode===229){clearHeld();return}
 if(!inputReady||contextLost||mapLoading){clearHeld();return}
 // Let the editor decline browser shortcuts and Tab without leaking them into the mission.
 if(assist.captureKey(e))return
 const target=e.target instanceof HTMLElement?e.target:null;
 const nativeButton=target?.closest('button,input,select,a,summary,textarea,[contenteditable],[role=button],[role=tab]');
 const nativeForm=target?.closest('input,select,textarea,[contenteditable],[role=textbox]');
 if(['Enter','NumpadEnter','Space'].includes(e.code)&&nativeButton)return
 if(e.code==='Escape'&&assist.open()){e.preventDefault();assist.close();clearHeld();return}
 if(e.code==='Escape'&&activeCollectorDesk){e.preventDefault();clearCollectorDesk();ensureFocus(collectorButton);return}
 if(nativeForm)return
 const panelFocus=target?.closest('#assist-panel'),panelMode=assist.open();
 if(panelFocus&&panelMode==='settings')return
 syncVehicleInputs();
 const rawAction=vehicleBindings.resolve(vehicleScope,e),action=effectiveFlightAction(e.code,rawAction);
 // Reading the focused guide must not invoke the deck's Enter launch,
 // digit preview shortcuts, or a drive command on its heading/content.
 // Native buttons, form controls, Tab, Escape and the configured help
 // toggle keep their original behavior; explicit deck launch is unchanged.
 if(panelFocus&&panelMode==='guide'&&action!=='help')return;
 if(modernAir()){
   const a=modernFlightKeys(),airKey=e.code===a.boost||e.code===a.rollLeft||e.code===a.rollRight;
   if(airKey){
    const hudCamera=e.code!=='Space'&&target===$('air-view-control')&&target===document.activeElement&&(liveMap?isScenarioAirCockpit():canToggleAir())&&!$('air-instruments').hidden;
    if(eligibleFlightSeat()&&(!mouseAir()||flightPointer?.held())&&(target===stageCanvas||hudCamera)&&!assist.open()&&document.hasFocus()&&!document.hidden){
     e.preventDefault();
     if(e.isTrusted&&!e.repeat){
      if(e.code===a.boost)heldBoostCode=e.code;
      else if(!mouseAir())heldRollKeys.add(e.code);
     }
    }
    return;
   }
 }
 if(liveMap){
  const st=activeStage();
  if(!modernAir()&&['tidal-port','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'].includes(liveMap.id)&&!action&&e.code===boostPhysical()&&st==='run'&&
    liveMap.inputVehicle()==='flight'&&(target===stageCanvas||(target===$('air-view-control')&&
     target===document.activeElement&&isScenarioAirCockpit()&&!$('air-instruments').hidden))&&!assist.open()&&document.hasFocus()&&!document.hidden){
   e.preventDefault();
   if(e.isTrusted&&!e.repeat&&heldBoostCode!==e.code){
    heldBoostCode=e.code;liveMap.requestAirBoost(vk('brake'));
   }
   return;
  }
  if(e.code==='Escape'&&!e.repeat&&st==='run'&&dismissScenarioTip()){e.preventDefault();return}
  if(action==='help'&&!e.repeat){e.preventDefault();clearHeld();assist.show('guide',target);return}
  if(!action&&e.code===rearCheckKey()&&liveMap.canRearCheck()&&heldRearFocus(target)&&!assist?.open()){
   e.preventDefault();
   if(!e.repeat){if(scenarioRearHoldMode()){if(e.isTrusted)beginScenarioRearHold('key:'+e.code);}else toggleScenarioRear();}
   return;
  }
  if(!action&&e.code===atvInspectKey()&&atvInspectAllowed(target)){
   e.preventDefault();
   if(e.isTrusted&&!e.repeat&&!heldATVInspect&&liveMap.inspectATV(true)){heldATVInspect={owner:liveMap,code:e.code};mapDrawDirty=true;}
   return;
  }
  if(!action&&e.code===truckKey()&&liveMap.canDriverView()&&!assist?.open()){
   e.preventDefault();if(!e.repeat)toggleAtvView();return;
  }
  if(!action&&!fixedGameplay.has(e.code))return
  e.preventDefault();if(e.repeat)return
  if(action==='pause'||e.code==='Escape'){pause();return}
  if(action==='weather'){stepWeather();return}
  if(action==='resetHold'&&st==='paused'){
   if(e.isTrusted)retryPausedScenarioCommand();
   return;
  }
  if((action==='resetHold'||e.code==='Enter'||e.code==='NumpadEnter')&&['paused','lost','won'].includes(st)){handleStage();return}
  if(st!=='run')return
  if(e.code==='Digit1'||e.code==='Digit2'){liveMap.choose(+e.code.at(-1));return}
  if(action==='interact'&&mapTransferTap.offer({...mapTransferContext(e.code),trusted:e.isTrusted,repeat:e.repeat,
   held:liveMap.id==='white-reef-lagoon'?interactKeyHeld():keys.has(e.code)}))mapTransferTapKey=e.code;
  if(action==='jam')mapMarineTap.offer({...mapMarineContext(),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)});
  if(liveMap.definition.inputs.includes(action))keys.add(e.code)
  return
 }
 // Switching either flight view leaves its native button focused. Keep the
 // offered boost available there without changing native button keystrokes.
 const cockpitBoostFocus=target===$('air-view-control')&&document.activeElement===target&&
  !$('air-instruments').hidden&&canToggleAir();
 if(!modernAir()&&!action&&e.code===boostPhysical()&&mission.stage==='air'&&mission.readAirBoost?.()&&
    (target===stageCanvas||cockpitBoostFocus)&&!assist.open()&&document.hasFocus()&&!document.hidden){
  e.preventDefault();
  if(e.isTrusted&&!e.repeat&&heldBoostCode!==e.code){heldBoostCode=e.code;mission.queueAirBoost(vk('brake'));}
  return;
 }
 if(action==='skip'&&!e.repeat&&(transfer.active||mission.stage==='dock')){e.preventDefault();skipTransfer();return}
 if(action==='help'&&!e.repeat){e.preventDefault();clearHeld();assist.show('guide',target);return}
 if(mission.stage==='ready'){
  if(action==='weather'){e.preventDefault();if(!e.repeat)stepWeather();return}
  if(!e.repeat&&lobby.key(e))e.preventDefault()
  return
 }
 if(!action&&e.code===skiInspectKey()&&skiInspectAllowed(target)){
  e.preventDefault();if(e.isTrusted&&!e.repeat)heldSkiInspect=e.code;return;
 }
 if(!action&&e.code===cabDownKey()&&pickupCabDownAllowed(target)){
  e.preventDefault();if(e.isTrusted&&!e.repeat)heldCabDown=e.code;return;
 }
 if(!action&&e.code===rearCheckKey()&&canCheckTruckRear()){
  e.preventDefault();if(!e.repeat)toggleTruckRearCheck();return;
 }
 if(!action&&e.code===truckKey()){
  if(canToggleTruck()){e.preventDefault();if(!e.repeat)toggleTruckView();return;}
  if(canToggleSki()){e.preventDefault();if(!e.repeat)toggleSkiView();return;}
  if(canToggleBike()){e.preventDefault();if(!e.repeat)toggleBikeView();return;}
  if(canToggleAir()){e.preventDefault();if(!e.repeat)toggleAirView();return;}
 }
 if(!action&&!fixedGameplay.has(e.code))return
 e.preventDefault();if(e.repeat)return
 if(action==='pause'||e.code==='Escape'){pause();return}
 if(action==='weather'){stepWeather();return}
 if(action==='resetHold'&&['lost','won'].includes(mission.stage)){handleStage();return}
 if(['Enter','NumpadEnter'].includes(e.code)&&['lost','won','paused'].includes(mission.stage)){handleStage();return}
 if(e.code==='Digit1'||e.code==='Digit2'){
  // These are discrete buttons for the pilot's existing land choice, not
  // held flight controls. A short tap still applies before confirmation.
  if(e.isTrusted&&mission.stage==='landing'&&!practice?.airDrill&&!transfer.land&&!assist.open()&&
     !document.hidden&&document.hasFocus()&&[stageCanvas,$('swap'),$('skipTransfer')].includes(target))
   mission.landPick=e.code==='Digit1'?1:2;
  return
 }
 if(action==='interact'){
  const context=dockTapContext();
  // Space is the advertised reserved interact alias on the driving view.
  // Keep the actual binding as the latch token so rebindings still cancel it.
  if(e.code===context.code||(e.code==='Space'&&context.focus!==truckViewControl&&context.focus!==bikeViewControl))dockTap.offer({...context,trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)});
  if(restartTap.offer({...restartTapContext(e.code),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)}))restartTapKey=e.code;
  if(flightTap.offer({...flightTapContext(e.code),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)}))flightTapKey=e.code;
  if(apronTap.offer({...apronTapContext(e.code),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)}))apronTapKey=e.code;
 }
 if(action==='jam')marineTap.offer({...marineTapContext(),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)});
 if(action==='action')pickupActionTap.offer({...pickupActionTapContext(),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)});
 if(action==='use')pickupRepairTap.offer({...pickupRepairTapContext(),trusted:e.isTrusted,repeat:e.repeat,held:keys.has(e.code)});
 if(action==='gas'&&e.isTrusted&&!keys.has(e.code)&&postSkipThrottle?.owner===mission&&
    postSkipThrottle.code===e.code&&postSkipCanDrive())postSkipThrottle.pressed=true;
 if(action)keys.add(e.code)
})
addEventListener('keyup',e=>{
 if(e.isTrusted){endScenarioRearHold('key:'+e.code);releaseATVInspect(e.code);}
 if(e.isTrusted&&heldCabDown===e.code)heldCabDown=null;
 if(e.isTrusted&&heldSkiInspect===e.code)heldSkiInspect=null;
 if(e.isTrusted){heldRollKeys.delete(e.code);if(heldBoostCode===e.code)heldBoostCode=null;}
 if(postSkipThrottle?.code===e.code)postSkipThrottle.pressed=false;
 const released=keys.delete(e.code);
 // A different pedal binding may have already discarded this shared steering
 // key. Its actual release must still rearm steering before the next step.
 if(!released&&e.isTrusted&&liveMap)liveMap.releaseHandoffSteering?.(actionForPhysical(vehicleScope,e.code));
 if(released){
  const action=actionForPhysical(vehicleScope,e.code);
  // White Reef must see the confirmation action fully released; Space and the
  // bound key are not independent requests while one is still held.
  if(action==='interact'&&liveMap?.id==='white-reef-lagoon'&&interactKeyHeld())return;
  liveMap?.releaseControl?.(action||null);
  if(!liveMap&&e.isTrusted&&action==='brake')mission.releaseWorldBrake?.();
  // Do not carry part of a deliberate motorcycle parking hold across a real
  // brake/walk release, even if both physical edges fit between fixed updates.
  if(!liveMap&&mission.stage==='land'&&mission.worldBike&&(action==='brake'||action==='reverse'))
   mission.releaseMotoParkingChord();
 }
})
function leaveAudioFocus(){
 // New focus epoch: a key released outside this page cannot send us keyup.
 // Only a fresh observed brake can veto new throttle on a later dock skip.
 physicalBrakeCode=null;
 clearHeld();truckView.closeRearCheck();audioFocus=false;audioRevision++;assist?.cancelCapture();audio.setActive(false);
 if(!qa&&!['ready','won','lost','paused'].includes(activeStage()))pause();
}
addEventListener('blur',leaveAudioFocus);
addEventListener('pagehide',leaveAudioFocus);
// Account pages are safe to repaint on a peer storage change or return
// to the window. Keep the current reviewed target, asynchronous launch,
// practice and live driving wholly outside this read-only refresh.
function refreshDeckPeerProgress(event=null){
 if(!inputReady||contextLost||mapLoading||run||practice||liveMap||mission.stage!=='ready'||
  document.hidden||!document.hasFocus()||!lobby.open())return false;
 return lobby.refreshOpenFromStorage(event);
}
addEventListener('storage',refreshDeckPeerProgress);
addEventListener('focus',e=>{audioFocus=true;refreshDeckPeerProgress(e);audioSync()});
addEventListener('pageshow',e=>{audioFocus=!document.hidden;refreshDeckPeerProgress(e);audioSync()});
document.addEventListener('visibilitychange',e=>{
 if(document.hidden)leaveAudioFocus()
 else if(document.hasFocus()){audioFocus=true;refreshDeckPeerProgress(e);audioSync()}
});
let contextLost=false;
function showFault(message){
 inputReady=false;clearHeld();audio.setActive(false);
 for(const id of ['labels','deck','hud','cover','view'])$(id).inert=true;
 $('load').hidden=true;$('err').hidden=false;
 $('err').replaceChildren();
 const main=el('section',null,'fault-body')
 main.append(el('b','3D 画面暂时无法运行'),el('p',message),el('p','重新打开不会续跑未完成的追缉。已落盘的结算和外观可以正常读档。'))
 const reload=el('button','重新载入试玩','primary');reload.type='button';reload.id='safeReload';reload.onclick=()=>location.reload();
 main.append(reload);$('err').append(main);ensureFocus(reload)
}
$('view').addEventListener('webglcontextlost',e=>{
 e.preventDefault();clearHeld();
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
if(qa)window.relayPavement45=()=>sky.land.uniforms.pavement45Active.value===1;
if(qa)window.relayMetrics=()=>({...mission.snapshot(),practice:practice?{...practice.report(),best:Number.isFinite(practiceBest)?practiceBest:null,markers:drillMarkers.root.visible,gateWater:practice.water(PRACTICE_GATE.x,PRACTICE_GATE.z)}:null, scans:loadAssetCounts(), vegetation:!!land.forest.stats.scans?.ready,
 actualModels:modelMaps.map(m=>Object.values(m).filter(o=>o.visible).map(o=>o.name)),
 formalHero:fleet.fitted,courseAssets:course.snapshot(),weather:weather[weatherIndex],heroModels:people.map((m,i)=>[...Object.values(m),avatars[i]].filter(o=>o.visible).map(o=>o.name)),
 lobbies:lobby.snapshot(),progress:lobby.getState(),run:run?{...run}:null,settled:settled?{...settled}:null,
 livery:fleet.auditLivery(mission.stage==='ready'?lobby.peek().kind:mission.player.kind),
 keyboard:{...bindings.snapshot(),storage:bindings.storageStatus()},
 objects:{cargo:{...cargo.snapshot(),stage:cargoStage},vault:vault.snapshot()},
 comfort:{...comfort,audioActive:cachedAudio().state==='running',persistent:preferences.persistent(),drawWidth:$('view').width,drawHeight:$('view').height,cameraHeading:followHeading,contextLost},

 transfer:{...transfer.audit,dock:dockAudit,render:visualTransfer},truckView:truckViewAudit,skiView:skiViewAudit,bikeView:bikeViewAudit,airView:airViewAudit,rivalStop:rivalEffects.debug(),
 driverAudio:cachedAudio(),
 ...(mission.stage==='won'&&mission.reason==='land-recovery'?{parkedVisible:[mission.player,mission.enemy].map((a,i)=>{
  const x=modelMaps[i][a.kind];return {x:x.position.x,y:x.position.y,z:x.position.z,h:x.rotation.y-Math.PI,roll:x.rotation.z,kind:a.kind,
   wheels:x.wheels.map(w=>({name:w.name,angle:w.rotation.x}))}
 })}:{}),
 raster:renderCalls, drawCalls:renderer.info.render.calls, src:'原三岛与概念重建 GLB 模型'})
if(qa)window.relayASMovingClearance=(flag)=>{
 if(typeof flag==='boolean'&&mission.stage==='ready')officialMission.movingAS=flag;
 return {
  live:mission.stage==='land'&&mission.player.road==='AS'&&mission.enemy.road==='AS'&&!practice,
  on:officialMission.movingAS,width:mission.snapshot().deck??null,
  gap:mission.parking.clearance(mission.player,mission.enemy),held:mission.constrainedPass
 };
};
if(qa)window.relayRavineToe=()=>({...land.toes,anchored:land.forest.stats.ravineAnchored});
if(qa)window.relayWoodline=()=>({...land.forest.stats.woodline,scans:loadAssetCounts()});
if(qa)window.relayValleyAir=()=>({mix:valleyAirWeight(mission.player,mission.stage,weatherIndex,roads.AS.len),oldSlabs:islandsAir.snapshot()});
if(qa)window.relayBridgeDrain=()=>({...land.bridgeDrain});
if(qa)window.relayDockCam=()=>({
  stage:mission.stage,stageTick:mission.stageTick,sea:mission.seaTicks,tick:mission.tickNo,
  x:mission.player.p.x,y:mission.player.p.y,z:mission.player.p.z,h:mission.player.heading,kind:mission.player.kind,
  ready:mission.dockReady,enemy:mission.enemyAtDock,run:run?.id||null,practice:!!practice,
  eye:cam.position.toArray(),aim:look.toArray(),dir:cam.getWorldDirection(new V()).toArray(),
  fov:cam.fov,view:truckViewAudit?.view||bikeViewAudit?.view||skiViewAudit?.view||visualTransfer?.kind||'follow',
  hull:modelMaps[0][mission.player.kind].position.toArray(),
  near:cam.near,drawCalls:renderer.info.render.calls,shape:mission.player.road,
  cabinExit:!!(dockApproachFrom?.cab&&(mission.stage==='dock'||mission.stage==='paused'&&mission.resumeAs==='dock')&&mission.stageTick<=16),
  heading:followHeading,reduced:!!comfort.reduce,gasHeld:gasHeld(),liveMotion:visualTransfer?.clip||'',speed:mission.player.speed
 });
if(qa){window.relayAudioSnapshot=captureAudio;window.relayAudioRecording=()=>audio.recordingStream?.()||null}
function toWorld(o,c,x,y,z){o.updateMatrixWorld(true);c.copy(new V(x,y,z).applyMatrix4(o.matrixWorld))}
function landActor(c,a,i,mode){
 c.position.copy(a.p);c.rotation.set(a.kind===0?(a.pitch??0):0,a.heading+Math.PI,a.roll??0,'YXZ')
 // This rotor is purely a display of the actual front axle. No input or simulation writes.
 if(i===0&&a.kind===2&&truckSteeringRotor){
  const axle=(hasWorldPickup()&&(mode==='land'||mode==='dock')&&Number.isFinite(a.frontSteer))?a.frontSteer:0;
  truckSteeringRotor.rotation.z=clamp(axle*2.40,-1.464,1.464);
 }
 const wheelMoto=i===0&&a.kind===1&&mission.worldBike&&['land','dock','won'].includes(mode)?a.bikeVisual:null;
 if(wheelMoto){
  c.position.y=wheelMoto.y;
  if(wheelMoto.physicalQuaternion){
   const q=wheelMoto.physicalQuaternion;c.quaternion.set(q.x,q.y,q.z,q.w);
  }else c.rotation.x=wheelMoto.pitch;
 }
 const water=a.kind===5;
 if(water){
  const sea=['sea','won','lost'].includes(mode);
  const lockedResult=mode==='won'&&recoveryShot?.route&&recoveryShot.id===run?.id;
  const stillWater=!!comfort.reduce&&!lockedResult;
  if(sea&&(!comfort.classicSea||lockedResult)){
   const t=stillWater?0:mission.seaTicks/60,
    w=outerWave(a.p.x,a.p.z,t,-terrain(a.p.x,a.p.z));
   c.position.y=.036+.73*w.height+(stillWater?0:Math.cos(t*7.7+i)*.008);
   c.rotation.x=clamp(-(w.x*Math.sin(a.heading)+w.z*Math.cos(a.heading))*.31,-.059,.059);
  }else c.position.y=.036+Math.cos(clock*7.7+i)*.024
 }
 if(c.gear)c.gear.visible=a.p.y<11&&(mode==='landing'||mode==='ready'||!i&&practice?.manualLandingDrill);
 for(const wheel of c.wheels){
  if(a.kind===2&&(wheel.name==='frontL'||wheel.name==='frontR')){
   wheel.rotation.order='YXZ';wheel.rotation.y=i===0&&hasWorldPickup()&&mode==='land'?(a.frontSteer||0):i&&mode==='land'&&Number.isFinite(a.rivalWheel)&&a.rivalJoin?a.rivalWheel:0;
  }
  const pickupWheel=i===0&&a.kind===2&&a.pickupWheelTravel?['frontL','frontR','rearL','rearR'].indexOf(wheel.name):-1;
  if(pickupWheel>=0&&Number.isFinite(a.pickupWheelTravel[pickupWheel])){
   // Original free pickup pose is a deterministic fixed-step snapshot,
   // including a frozen wheel pose in pause/transfer and a fresh reverse.
   const radius=wheel.userData.rollingRadius;
   if(Number.isFinite(radius)&&radius>0)wheel.rotation.x=-a.pickupWheelTravel[pickupWheel]/radius;
  }else if(wheelMoto&&(wheel.name==='FrontWheel'||wheel.name==='RearWheel')){
   wheel.rotation.order='YXZ';const front=wheel.name==='FrontWheel';
   wheel.rotation.y=front?a.frontSteer:0;wheel.rotation.x=motoWheelAngle(wheelMoto,front?0:1);
  }else if(a.kind===1&&(wheel.name==='FrontWheel'||wheel.name==='RearWheel')){
   wheel.rotation.y=0;if(a.speed)wheel.rotation.x-=a.speed*assetDt/.225;
  }else if(a.speed)wheel.rotation.x-=a.speed*assetDt/(a.kind===2?.211:.225);
 }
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
 const actor={kind,lateral:-.45,roll:0,speed:0,p:new V(),...(kind===2?{pickupWheelTravel:[0,0,0,0]}:{})};mission.startRoad(actor,road,mission.island);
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
let dockBoots;
function syncModels(){
 whiteTowerPaint.set(practice?.parkingPractice,practice?.flightSnapshot?.manual?.parking?.ready);
 dockBoots?.restore?.();dockLoadView=null;
 resetMovingPanels();freeParking.visible=(hasWorldPickup()||mission.worldBike)&&mission.stage==='land'&&!practice?.physicalBikeDrill;bootsContact.visible=false;for(const pad of dockPads)pad.visible=false;
 if(mission.stage==='ready'){lossRescue=null;releaseInteraction();paintRivalStop(null,'ready');visualTransfer=null;for(const actor of avatars)actor.visible=false;for(const pad of aprons)pad.visible=false;return dockPreview()}
 crate.visible=!!run?.targetId;
 for(const car of VEHICLEDATA)fleet.applyLivery(car.kind,lobby.entries.get(activeEquipped[car.id])||null);
 const p=mission.player,e=mission.enemy,mode=mission.stage==='paused'?mission.resumeAs:practice&&['won','lost'].includes(mission.stage)?(practice.controlLesson?'air':practice.airDrill?'landing':practice.physicalBikeDrill?'land':'sea'):mission.stage
 for(const [,ob] of [...my,...bad])ob.visible=false
 for(const set of people)for(const person of Object.values(set))person.visible=false
 const me=modelMaps[0][p.kind],him=modelMaps[1][e.kind]
 // The original confirmed White Tower parking poses are the same
 // visible airframes and exact mesh surfaces used by the world driver.
 if(mission.parkedAirframes&&['land','dock','sea','won','lost'].includes(mode)){
  for(const parked of mission.parkedAirframes){
   const model=modelMaps[parked.index][0];
   model.visible=true;landActor(model,parked,parked.index,'landing');
   if(model.canopy)model.canopy.rotation.x=parked.canopyOpen?canopyAngle(1):0;
  }
 }
 const dock=mode==='dock',landed=mode==='landing'&&mission.stageTick>=660&&!practice?.airDrill;
 const originalImpact=originalPhysicalActive()&&['sea','won'].includes(mode)?mission.originalSeaBridge?.readImpactVisual():null;
 const seaShot=!!(!originalImpact&&seaRivalActive()&&e.kind===5&&p.kind===5&&['sea','won'].includes(mode)&&e.hp===0);
 const autoCargo=!!(run&&!practice&&e.kind===5&&p.kind===5&&mode==='won'&&mission.reason==='sea-recovery'&&
  (e.hp===0||mission.recoveryPath==='item'));
 if(seaShot){
  const id=run?.id??practice;
  if(seaDisable?.id!==id)seaDisable={id,at:mission.seaTicks,roll:0};
  seaDisable.roll=disabledSkiRoll((mission.seaTicks-seaDisable.at)/60,comfort.reduce&&!(mode==='won'&&recoveryShot?.route&&recoveryShot.id===run?.id));
 }else if(seaDisable)seaDisable=null;
 const sternStop=!!(!originalImpact&&seaRivalActive()&&e.kind===5&&p.kind===5&&e.hp===0&&mission.lastShot&&['sea','won','lost'].includes(mode));
 if(!sternStop)skiFailure.reset();
 if(originalImpact&&!originalWreck)originalWreck=createRivalWreckVisual(scene,him,{readableOriginalStern:true});
 originalWreck?.(originalImpact,comfort.reduce);

 if(!autoCargo){
  cargoRail.hide();recoveryShot=null;delete document.body.dataset.recoveryShot;$('skipRecovery').hidden=true;
 }
 if(itemRepair&&(mode!=='land'||itemRepair.id!==run?.id||clock-itemRepair.at>1.38))itemRepair=null;
 pickupRepair.paint({runId:run?.id,tick:mission.tickNo,enabled:!!run&&!practice&&mode==='land'&&p.kind===2,has:mission.carried==='repair',reduced:comfort.reduce});
 drillMarkers.set(!!practice&&!practice.skiDrill&&!practice.contactDrill&&mode==='sea',(x,z)=>comfort.classicSea?0:outerWave(x,z,comfort.reduce?0:mission.seaTicks/60,-terrain(x,z)).height);
 for(const actor of avatars)actor.visible=false;
 for(const pad of aprons)pad.visible=false;
 let sceneInfo=null;
 visualTransfer=null;
 let chosen=[],carrierVeh=him;
 const distance=p.p.distanceTo(e.p),
  closeSea=!mission.originalSeaBridge?.ownsPose&&!practice?.contactDrill&&p.kind===5&&e.kind===5&&['sea','won'].includes(mode)?clamp(1.9-distance,0,1.37):0;
 for(const [i,a,c] of [[0,p,me],[1,e,him]]){
  if(!c||i&&practice&&!practice.contactDrill){if(i)contacts[i].visible=false;continue}
  c.visible=true;landActor(c,a,i,mode);
  if(i&&seaShot)c.rotateZ(seaDisable.roll);
  if(!i&&mode==='landing'&&!practice?.manualLandingDrill&&!mission.whiteTowerPlayerPark){
   // Other legacy branches keep their existing presentation. The actual
   // original White Tower third-loop player pose is now the scene pose.
   const taxi=ease((mission.stageTick-519)/141),offset=taxi*STAGING_TAXI;
   c.position.x+=Math.sin(a.heading)*offset;c.position.z+=Math.cos(a.heading)*offset;
   const settling=ease((mission.stageTick-599)/61);
   c.position.y=c.position.y*(1-settling)+STOP_Y*settling;
   c.position.x=c.position.x*(1-settling)+nodes[mission.island][0]*settling;
   if(landed)c.rotation.z=0;;
  }
  if(mode==='landing'&&i&&!mission.whiteTowerRivalPark){
   // Legacy other cinematic branches retain their existing presentation.
   // White Tower third-loop now has one actual logical and rendered pose.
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
   sh.position.set(c.position.x,!i&&(mission.worldPickup||mission.worldBike)&&mode==='land'?a.p.y-.021:3.037,c.position.z);sh.rotation.y=c.rotation.y;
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
   if(!i&&phase.active){
    // The original actor and footwell remain on the same actual boat/seat
    // transform. The response ends at the unchanged handover tick.
    const load=dockRiderLoad(phase.mount,comfort.reduce);
    boat.position.y+=load.y;boat.rotateX(load.pitch);boat.rotateZ(load.roll);
    dockLoadView={...load,mount:phase.mount,originalClock:mission.stageTick};
   }
   boat.updateMatrixWorld(true)
   const seat=seatXform(boat,assetAnchor(boat,'seat_driver'),vehicleScale[5]),boot=initialBoot(seat,'SkiDockMount');
   const actor=avatars[i];
   if(phase.active){
    poseOnSeat(actor,seat,'SkiDockMount',phase.mount)
    if(!i&&fleet.skiFootwell&&phase.mount>.70)(dockBoots??=bindDockBoots(actor))(phase.mount);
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
   if(!practice?.physicalBikeDrill){mob=people[i][key];mob.visible=true;bindRider(mob,c,a.kind);}
  }
  chosen[i]=mob;
 }
 // The prior actual vehicles remain where the real berth accepted them.
 // The raised closed quay keeps the entire retained land bodies out of the
 // playable water; no new obstacle or actor/boat pose is manufactured.
 if(mission.parkedLandVehicles&&['sea','won','lost'].includes(mode)){
  for(const parked of mission.parkedLandVehicles){
   if(parked.index&&practice)continue;
   const model=modelMaps[parked.index]?.[parked.kind];
   if(!model)continue;
   model.visible=true;landActor(model,parked,parked.index,'dock');
   const sh=contacts[parked.index];sh.visible=true;
   sh.position.set(model.position.x,3.037,model.position.z);sh.rotation.y=model.rotation.y;
   sh.scale.set(parked.kind===2?1.31:.92,1,parked.kind===2?2.74:2.08);
  }
 }
 if(sternStop)skiFailure.paint((run?.id??'contact-practice')+':'+mission.lastShot.tick,
  failureFrame({hp:e.hp,age:(mission.tickNo-mission.lastShot.tick)/60,reduced:comfort.reduce,terminal:mode!=='sea'}),$('view').height);
 for(let i=0;i<sternCradles.length;i++)if(sternCradles[i])sternCradles[i].node.visible=!practice&&(dock||((i?e:p).kind===5&&['sea','won','lost'].includes(mode)));
 if(!practice){
 // A lawful land recovery reserves the specimen; nobody has lifted it
 // from the stopped rival pickup yet. Keep its real, existing cargo anchor.
 const landSecured=mode==='won'&&mission.reason==='land-recovery'&&mission.landStops===true&&e.kind===2&&e.hp<=0;
 cargoStage=landSecured?'land-secured-on-rival':mode==='won'?'player-recovered':dock?'moving-to-enemy-boat':landed?'enemy-carrying':(e.kind===5?'enemy-boat':e.kind===0?'enemy-air':'enemy-truck');
 crate.scale.setScalar(e.kind===0&&mode==='air'?1.18:1);
 if(autoCargo)paintRecoveryCargo(p,e,me,him,chosen);
 else if(landSecured)anchor(crate.position,him,'cargo_anchor',0,.022,0)
 else if(mode==='won')anchor(crate.position,me,'cargo_anchor',.14,.05,.12)
 else if(dock){
  const base=chosen[1].getObjectByName('Hips')?.getWorldPosition(new V())||chosen[1].position.clone().add(new V(0,.55,0));
  const destination=new V();sternCargo(destination,carrierVeh,1);
  crate.position.copy(base).add(new V(.055,.17,-.124)).lerp(destination,ease((mission.stageTick-300)/43));
 }
 else if(landed)crate.position.copy(chosen[1].position).add(new V(.055,.65,-.124))
 else if(e.kind===5)sternCargo(crate.position,carrierVeh,1)
 else anchor(crate.position,carrierVeh,'cargo_anchor',0,.022,0)
 if(!recoveryShot)crate.rotation.y=(mode==='won'&&!landSecured?p.heading:e.heading)+Math.PI
 }else cargoStage='none';
 nav.visible=mode==='land';nav.position.set(nodes.D[0],3.16,nodes.D[1]);board.scale.setScalar(1+.13*Math.sin(clock*5))
 const shot=mission.lastShot;ray.visible=mode!=='won'&&!!shot&&mission.tickNo-shot.tick<4
 if(ray.visible){const attr=ray.geometry.attributes.position;attr.setXYZ(0,shot.from.x,shot.from.y+.53,shot.from.z);attr.setXYZ(1,shot.to.x,shot.to.y+.41,shot.to.z);attr.needsUpdate=true}
 // Own the scene-only state in the original visual update, not the game
 // attempt or checkpoint logic. Each frame hides the old craft, and a
 // new run id can only acquire its own certified plan.
 // Only a formal failed sea result may show the optional rescue. Keep the
 // same actual opponent and existing stern cargo: no proved transfer exists.
 rescue.visible=false;
 if(mode==='lost'&&!practice&&run&&p.kind===5&&e.kind===5&&mission.reason==='fuel'){
  const aspect=innerWidth/innerHeight;
  if(lossRescue?.id!==run.id){
   const plan=comfort.reduce?null:planLossRescue({player:me,rival:him,rescue,pilot:p.p,opponent:e.p,
    riders:chosen,cargo:crate,surface,terrain,aspect});
   lossRescue={id:run.id,plan,aspect,camera:plan?.camera??null,phase:null,lastElapsed:0,stoppedMotion:false};
  }
  // A deliberate reduced-motion change freezes the displayed scene in its
  // actual continuous position; never jump the rescue vessel to its finish.
  if(comfort.reduce)lossRescue.stoppedMotion=true;
  if(!lossRescue.stoppedMotion)lossRescue.lastElapsed=Math.max(0,clock-lostAt);
  if(lossRescue.plan&&lossRescue.aspect!==aspect){
   lossRescue.aspect=aspect;lossRescue.camera=lossRescueCamera(lossRescue.plan.view,aspect,surface);
  }
  const pose=lossRescuePose(lossRescue.plan,lossRescue.lastElapsed);
  if(pose){rescue.visible=true;rescue.position.fromArray(pose.position);rescue.rotation.set(0,pose.yaw,0);lossRescue.phase=pose.phase;}
 }else lossRescue=null;
 const rivalState=paintRivalStop(e,mode);
 renderAudit(chosen[0],sceneInfo);
 return {p,e,mode,people:chosen,sceneInfo,rivalState}
}
let dockApproachFrom=null;
function camera({p,e,mode,people,preview,sceneInfo},dt){
 if(mode!=='dock'||comfort.reduce)dockApproachFrom=null;
 else if(!dockApproachFrom&&did&&previousTruckView!=='rear-close')dockApproachFrom={...latchDockApproach(cam,look,p.p.y),cab:previousTruckView==='cab'};
 const cabinExit=!!(dockApproachFrom?.cab&&mode==='dock'&&mission.stageTick<=16);
 const truck=!!(!preview&&!sceneInfo&&isTruckTravel(mode));
 const ski=!!(!preview&&!sceneInfo&&isSkiTravel(mode));
 const bike=!!(!preview&&!sceneInfo&&isBikeTravel(mode));
 const airborne=!!(!preview&&!sceneInfo&&isAirTravel(mode));
 airView.sync(airborne);
 const flightView=airborne?airView.view:'chase',airSwitch=previousAirView!==flightView;
 // Capture controls only the relative look offset. Both keyboard-only
 // and captured flight must use the same actual aircraft pitch/heading;
 // releasing capture (including P/continue) must not re-aim either view.
 const flightMouse=airborne&&flightPointer?.held(),airObservation=airborne?(flightMouse?flightPointer.view():{yaw:0,pitch:0}):null;
 previousAirView=flightView;airViewAudit=null;airGlass.set(flightView==='cockpit');cam.up.set(0,1,0);
 bikeView.sync(bike);
 const ride=bike?bikeView.view:'chase',bikeSwitch=previousBikeView!==ride;
 previousBikeView=ride;bikeViewAudit=null;
 skiView.sync(ski);
 const marine= ski?skiView.view:'chase',marineSwitch=previousSkiView!==marine;
 if(heldSkiInspect&&(marine!=='bow'||heldSkiInspect!==skiInspectKey()||!skiInspectAllowed()))heldSkiInspect=null;
 previousSkiView=marine;skiViewAudit=null;
 truckView.sync({keep:truck,speed:p?.speed});
 const shot=truck?truckView.view():'chase', switched=previousTruckView!==shot;
 if(heldCabDown&&(shot!=='cab'||heldCabDown!==cabDownKey()||!pickupCabDownAllowed()))heldCabDown=null;
 previousTruckView=shot;truckGlass.set(shot==='cab'||cabinExit);
 truckViewAudit=null;
 // Apply the explicit preference only at re-entry, never as a speed effect or instantaneous mid-drive zoom.
 cam.fov=shot==='cab'?driverLensFov('truck',CAB_LENS.fov,driverLensChoice)
  :marine==='bow'?driverLensFov('ski',SKI_LENS.fov,driverLensChoice)
  :ride==='rider'?driverLensFov('bike',BIKE_LENS.fov,driverLensChoice)
  :flightView==='cockpit'?driverLensFov('air',AIR_LENS.fov,driverLensChoice):55;
 cluster.paint(shot==='cab'||cabinExit,p?.speed*readoutScale(mode),p?.hp);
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
 if(mode==='won'&&recoveryShot&&!recoveryShot.route&&recoveryShot.custodyView){
  const a=recoveryShot,aspect=innerWidth/innerHeight;
  if(a.custodyAspect!==aspect){a.custodyAspect=aspect;a.custodyCamera=lossRescueCamera(a.custodyView,aspect,surface);}
  if(a.custodyCamera){
   cam.position.fromArray(a.custodyCamera.eye);look.fromArray(a.custodyCamera.target);cam.near=.028;cam.fov=55;
   cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld();did=true;snapNext=false;return;
  }
 }
 if(mode==='won'&&recoveryShot){
  const a=recoveryShot,left=new V().fromArray(a.from),right=new V().fromArray(a.to);
  const lateral=left.clone().sub(right).setY(0);
  if(lateral.lengthSq()<.08)lateral.set(Math.cos(a.heading),0,-Math.sin(a.heading));
  lateral.normalize();
  const back=new V(-lateral.z,0,lateral.x),forward=new V(Math.sin(a.heading),0,Math.cos(a.heading));
  if(back.dot(forward)>0)back.negate();
  recoverLook.copy(left).lerp(right,.45);recoverLook.y=Math.max(left.y,right.y)+.21;
  recoverEye.copy(left).lerp(right,.60).addScaledVector(back,2.75).addScaledVector(lateral,.33);
  recoverEye.y=recoverLook.y+1.27;
  const t=a.stopped?(a.cameraT??0):comfort.reduce?1:ease((clock-a.at)/.42);a.cameraT=t;
  cam.position.copy(a.eye).lerp(recoverEye,t);look.copy(a.aim).lerp(recoverLook,t);
  cam.near=.028;cam.fov=52;cam.lookAt(look);
  const tall=innerWidth/innerHeight<1.20;
  cam.setViewOffset(innerWidth,innerHeight,tall?0:-innerWidth*.20*t,(tall?innerHeight*.17:0)*t,innerWidth,innerHeight);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();snapNext=false;return
 }
 if(marine==='bow'){
  const model=modelMaps[0][5],heave=skiView.advance(model.position.y-SKI_IDLE_WATERLINE,mission.stage==='paused'?0:dt,comfort.reduce);
  const mountedEye=!!(model.userData.tidemarkB03&&fleet.skiFootwell&&seatedTidemarkEyes(skiEye,skiAim,p,people[0]));
  if(!mountedEye)skiingEyes(skiEye,skiAim,p,heave,vehicleScale[5]);
  cam.position.copy(skiEye);
  // Deliberate low-speed view only. Use the same eye and model, never a control command.
  if(heldSkiInspect)skiAim.y=skiEye.y+SKI_LENS.lead*Math.tan(Math.atan(SKI_LENS.pitch)-SKI_INSPECT_DROP);
  look.copy(skiAim);cam.lookAt(look);cam.near=SKI_LENS.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  followHeading=p.heading;followMode=mode;snapNext=false;
  if(qa)skiViewAudit={view:'bow',fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
   mountedEye,absoluteHeave:mountedEye?skiEye.y-(SKI_IDLE_WATERLINE+SKI_EYE[1]*vehicleScale[5]):heave,
   hullY:model.position.y,roll:0,body:model.visible,rider:people[0]?.visible,key:truckKey()};
  return
 }
 if(flightView==='cockpit'){
  const model=modelMaps[0][0];
  model.localToWorld(airEye.fromArray(AIR_EYE));
  const stabilizedBank=airViewAim(airAim,cam.up,airEye,p,comfort.reduce,airObservation);
  cam.position.copy(airEye);look.copy(airAim);cam.lookAt(look);
  cam.near=AIR_LENS.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  followHeading=p.heading;followMode=mode;snapNext=false;
  if(qa)airViewAudit={view:flightView,fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),roll:stabilizedBank,
   glass:airGlass.count,lean:model.rotation.z,body:model.visible,rider:people[0]?.visible,key:truckKey()};
  return
 }
 if(ride==='rider'){
  const model=modelMaps[0][1];
  // Mechanical practice deliberately has no visible rider. Only the real
  // original seated actor owns the mounted eye during the formal ride.
  const mountedEye=!!(!practice&&run&&seatedBikeEyes(bikeEye,bikeAim,p,people[0]));
  if(!mountedEye)bikeEyes(bikeEye,bikeAim,p,vehicleScale[1]);
  cam.position.copy(bikeEye);look.copy(bikeAim);cam.lookAt(look);
  cam.near=BIKE_LENS.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  followHeading=p.heading;followMode=mode;snapNext=false;
  if(qa)bikeViewAudit={view:ride,fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),roll:0,
   lean:model.rotation.z,body:model.visible,rider:people[0]?.visible,key:truckKey()};
  return
 }
 if(shot==='cab'){
  const model=modelMaps[0][2];
  model.localToWorld(cabEye.fromArray(CAB_EYE));
  const load=cabBrakePose(cabBrake.load),sx=Math.sin(p.heading),sz=Math.cos(p.heading);
  cabEye.x+=sx*load.advance;cabEye.y-=load.drop;cabEye.z+=sz*load.advance;
  const roadPitch=CAB_LENS.pitch-load.pitch;
  // Deliberate held inspection: rotate about the same eye, never the vehicle.
  const pitch=heldCabDown?Math.tan(Math.atan(roadPitch)-.624):roadPitch;
  cabAim.set(cabEye.x+sx*CAB_LENS.lead,cabEye.y+CAB_LENS.lead*pitch,cabEye.z+sz*CAB_LENS.lead);
  cam.position.copy(cabEye);look.copy(cabAim);cam.lookAt(look);
  cam.near=CAB_LENS.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  followHeading=p.heading;followMode=mode;snapNext=false;
  if(qa)truckViewAudit={view:'cab',fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
   localEye:v3(model.worldToLocal(cabAim.copy(cam.position))),glass:truckGlass.count,body:model.visible,
   rider:people[0]?.visible,key:truckKey(),cluster:cluster.stats(),brakeLoad:cabBrake.load};
  return
 }

 if(shot==='rear-close'){
  placeRearCheck(cabEye,cabAim,p.p,p.heading,surface);
  cam.position.copy(cabEye);look.copy(cabAim);cam.lookAt(look);
  cam.fov=REAR_CHECK_LENS.fov;cam.near=REAR_CHECK_LENS.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  followHeading=p.heading;followMode=mode;snapNext=false;
  if(qa)truckViewAudit={view:shot,fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
   body:modelMaps[0][2].visible,rider:people[0]?.visible,key:rearCheckKey()};
  return
 }

 const landed=mode==='landing'&&mission.stageTick>=615
 if(followMode!==mode||followHeading===null){followHeading=p.heading;followMode=mode}
 const dYaw=Math.atan2(Math.sin(p.heading-followHeading),Math.cos(p.heading-followHeading))
 followHeading=comfort.reduce?(bike&&mission.worldBike
  ?reducedBikeFollowYaw(followHeading,p.heading,dt)
  :followHeading+clamp(dYaw,-.88*dt,.88*dt)):p.heading
 let h=shot==='rear'?p.heading+Math.PI:followHeading,flying=['ready','air','landing'].includes(mode),d=flying?12.3:p.kind===2?3.76:p.kind===5?3.30:3.05;
 let y=flying?5.2:p.kind===2?1.69:p.kind===5?1.57:1.63;
 // In moving chase view only, keep the road in frame while showing the
 // lane the pickup is actually moving into. Eye/pivot, roll and physics stay put.
 const targetHeading=h+(truck&&shot==='chase'&&mission.stage==='land'&&!hasWorldPickup()?truckTravelLook:0);
 const target=new V(p.p.x+Math.sin(targetHeading)*(flying?17:4.5),p.p.y+(flying?-2.25:-.2),p.p.z+Math.cos(targetHeading)*(flying?17:4.5))
 const eye=new V(p.p.x-Math.sin(h)*d,p.p.y+y,p.p.z-Math.cos(h)*d)
 if(airObservation){target.y+=17*Math.tan(p.pitch||0);observeFlightChase(eye,target,p.p,h,airObservation,surface);}
 if(mode==='ready'){eye.x+=5;eye.y+=1;eye.z+=1;target.y-=1.45}
 if(airborne&&modernAir())alignFlightChase(eye,target,p.p,h,p.pitch||0,{distance:12.3,height:5.2,lead:17,aimHeight:-2.25},airObservation,surface);
 if(landed){
  const t=clamp((mission.stageTick-615)/45,0,1);
  const side=new V(Math.cos(h),0,-Math.sin(h)),ahead=new V(Math.sin(h),0,Math.cos(h))
  const subject=people[0]?.visible&&mission.stageTick>=660?people[0].position:p.p.clone().addScaledVector(ahead,1.8);
  const face=subject.clone().add(new V(0,.57,0))
  eye.lerp(face.clone().addScaledVector(side,4.45).addScaledVector(ahead,3.32).add(new V(0,1.27,0)),t)
  target.lerp(face.clone().addScaledVector(side,-.31),t)
 }
 if(originalPhysicalActive()&&mode==='sea'&&marine!=='bow'&&!comfort.reduce&&mission.originalSeaBridge?.impact){
  const impactView=mission.originalSeaBridge.readImpactVisual();
  frameWaterRecovery(eye,target,p.p,e.p,p.heading+Math.PI,impactView.ticks);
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
 if(truck&&shot==='rear'){
  const raw=p.heading;
  eye.set(p.p.x+Math.sin(raw)*3.45-Math.cos(raw)*.89,p.p.y+2.28,p.p.z+Math.cos(raw)*3.45+Math.sin(raw)*.89);
  target.set(p.p.x-Math.sin(raw)*3.1,p.p.y-.38,p.p.z-Math.cos(raw)*3.1);
 }
 if(mode==='land'&&mission.stage==='land'&&shot!=='rear'){
  const feel=driverFeedback.read(clock,comfort.reduce).motion;
  if(feel.eye||feel.pitch){
   eye.x+=Math.sin(h)*feel.eye;eye.z+=Math.cos(h)*feel.eye;eye.y-=feel.pitch;
   target.y-=feel.pitch*.35;
  }
 }
 if(mode==='lost'){
  if(lossRescue?.camera){eye.fromArray(lossRescue.camera.eye);target.fromArray(lossRescue.camera.target);}
  else{eye.copy(p.p).add(new V(-7,4.1,-7));target.copy(e.p).lerp(p.p,.29).add(new V(0,.62,0));}
 }
 let clearance=null;
 if(truck){
  truckPivot.set(p.p.x,p.p.y+1.14,p.p.z);
  clearance=trackClearance(eye,truckPivot,surface);
 }
 const bridge=dockApproachFrom&&sceneInfo?.kind==='ski'
  ?dockApproach(dockApproachFrom,mission.stageTick,eye,target):null;
 const t=1-Math.exp(-dt*(sceneInfo?8.5:comfort.reduce?7.5:airborne&&modernAir()?19:flying?9:23));
 const snapCamera=snapNext||switched||marineSwitch||bikeSwitch||airSwitch||clearance?.factor<1||(comfort.reduce&&sceneInfo?.kind==='apron')||!did||eye.distanceTo(cam.position)>46;
 const parkCamera=bike&&ride==='chase'&&mode==='land'&&mission.parkedAirframesPhysical;
 const priorParkEye=parkCamera&&!snapCamera?cam.position.clone():null;
 if(bridge?.active){
  cam.position.copy(eye);look.copy(target);cam.fov=bridge.fov;
 }else if(snapCamera){cam.position.copy(eye);look.copy(target)}else{cam.position.lerp(eye,t);look.lerp(target,t)}
 // Only the existing original A bike chase while its two parked models
 // remain. Follow the same heading, FOV and look; avoid actual parked skin
 // with a near-domain view position, never hide a plane or steer the bike.
 if(parkCamera){
  const pivot=new V(p.p.x,p.p.y+.9,p.p.z);
  if(parkCamera.cameraNear([pivot,eye,cam.position,target,look,...(priorParkEye?[priorParkEye]:[])])){
   const model=modelMaps[0][1];model.updateMatrixWorld(true);
   const seat=seatXform(model,assetAnchor(model,'seat_driver'),vehicleScale[1]).p;
   const center=new T.Box3().setFromObject(model).getCenter(new V());
   const view=parkedBikeChase({physical:parkCamera,nominal:eye,aim:target,eye:cam.position,look,previous:priorParkEye,anchors:[seat,center,pivot],heading:h,weight:t,aspect:cam.aspect,fov:cam.fov});
   if(view?.eye)cam.position.copy(view.eye);
  }
 }
 snapNext=false;
 cam.lookAt(look);if(airborne&&modernAir()&&tideFlightFeel()?.followRoll&&!comfort.reduce&&!airObservation?.observing)cam.rotateZ(-p.roll*.43);
 cam.near=flying?.12:.025;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 if(qa&&ski)skiViewAudit={view:'chase',fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
  body:modelMaps[0][5].visible,rider:people[0]?.visible,key:truckKey()};
 if(qa&&bike)bikeViewAudit={view:'chase',fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
  lean:modelMaps[0][1].rotation.z,body:modelMaps[0][1].visible,rider:people[0]?.visible,key:truckKey()};
 if(qa&&airborne)airViewAudit={view:'chase',fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
  lean:modelMaps[0][0].rotation.z,body:modelMaps[0][0].visible,rider:people[0]?.visible,key:truckKey()};
 if(qa&&truck)truckViewAudit={view:shot,fov:cam.fov,near:cam.near,eye:v3(cam.position),look:v3(look),
  glass:truckGlass.count,body:modelMaps[0][2].visible,rider:people[0]?.visible,key:truckKey(),clearance,cluster:cluster.stats(),travelLook:truckTravelLook};
 if(qa&&visualTransfer) {
  const head=people[0]?.getObjectByName('Head')?.getWorldPosition(new V());
  const subject=people[0]?.getObjectByName('Hips')?.getWorldPosition(new V());
  visualTransfer.camera={eye:v3(cam.position),look:v3(look),subject:subject&&v3(subject.project(cam)),head:head&&v3(head.project(cam))};
 }
 if(mode==='ready')did=true
}
function eventUI(events){
 const retry=events.some(e=>e.type==='retry');
 if(events.some(e=>e.type==='sea'||e.type==='retry'))seaNote=null;
 for(const raw of events){
  const e=feedbackEvent(raw);
  let text='',sound;
  // One dispatch chain: resolved supply/slowdown events must reach the
  // existing feedback handler, not fall into its unhandled-event branch.
  if(e.type==='marine-kit-pick'){text='拾到减速信标 ×'+e.charges+' · '+kb('jam')+' 使用';sound='confirm';}
  else if(e.type==='physical-recovery-contact'){seaNote=null;text=practice?.contactDrill?'已确认实碰 · 等待两艇滑停':'已确认实碰 · 两艇滑停后回收';sound='impact';}
  else if(e.type==='marine-kit-use'){text=e.uses>1?(originalPhysicalActive()?'第二次减速生效 · 让艇身实际接触':'第二次减速生效 · 减速靠近可回收'):'第一次减速生效 · 还需再用一次';sound='use';}
  else if(e.type==='marine-kit-refused'){
   const ready=readyToRecoverByItems(mission.seaKit,mission.seaTicks);
   const after=originalPhysicalActive()?'减速后实际接触艇身':'减速靠近可回收';
   text=({stopped:'目标已失力 · '+after,empty:ready?'两次减速已生效 · '+after:mission.seaKit.picked?'信标已用完 · 可让目标失去动力；随后'+after:'没有海上减速信标 · 离港时拾取',range:'目标太远 · 信标未消耗',cooldown:'信标准备中 · 未消耗'})[e.cause]||'';
  }
  else if(e.type==='sea-pulse-refused'){
   if(seaRivalActive()&&mission.stage==='sea'){const text=pulseRefusal(e.cause,originalPhysicalActive());if(text)seaNote={text,cause:e.cause,until:mission.seaTicks+108}}
   continue;
  }
  else if(e.type==='hit'&&seaRivalActive()&&mission.enemy.kind===5){
   seaNote=null;
   text=e.hp?'脉冲命中 · 目标耐久 '+e.hp+'%':'可按 '+kb('brake')+' 减速，避免冲过目标';
  }
  else if(e.type==='land'){text='换乘完成 · ' +(mission.player.kind===1?'摩托':'皮卡')+'已就绪 · '+(gasHeld()?'继续加速':'按 '+kb('gas')+' 加速');sound='swap'}
  else if(e.type==='sea'){text=retry?'已重试 · 可继续操控':'艇已就位 · 现在可操控';sound=retry?null:'swap'}
  else if(e.type==='lap'){text='敌机完成 '+e.circle+' / 3 圈';sound=null}
  else if(e.type==='hit')text=mission.stage==='land'&&mission.enemy.kind===2&&e.hp===25?warningText+' · 耐久 25%':
   e.hp?'脉冲命中 · 目标耐久 '+e.hp:mission.enemy.kind===2&&mission.landStops?stoppedText:'目标损毁'
  else if(e.type==='stopped')text=stoppedText+' · 靠近取回「'+targetName()+'」'
  else if(e.type==='enemy-at-dock')text='敌方到达唯一出海口 · 到场后按 '+kb('interact')+' 换艇'
  else if(e.type==='fuel-warning'||e.type==='rescue-warning')text=practice?.contactDrill?(e.type==='fuel-warning'?'练习剩 30 秒':'练习剩 10 秒'):e.type==='fuel-warning'?'余油只剩 30 秒':'最后 10 秒 · 实物尚未追回'
  else if(e.type==='jam')text='目标受干扰 · 效果 6 秒'
  else if(e.type==='item-pick')text='已拾取 '+ITEM_NAMES[e.item]+' · '+kb('use')+' 使用'
  else if(e.type==='item-use'){
   text=e.item==='repair'?'当前载具恢复 +'+e.gain:e.item==='scan'?'路线扫描已开启 · 仅显示前方':'幻影刚刚分散追击目标 · 5.5 秒';
   // When use and damage share a display batch, +gain remains true in
   // the existing toast but the inferred before/after has no sound basis.
   const cue=!practice&&run&&mission.stage==='land'&&!events.some(x=>x.type==='hard-hit'||x.type==='soft-hit')?
    realRepairCue(e.item,e.gain,mission.player.hp):null;
   if(cue)itemRepair={...cue,at:clock,id:run.id};
   if(e.item==='repair'&&run&&!practice&&mission.stage==='land'&&mission.player.kind===2)
    pickupRepair.use(run.id,mission.tickNo,e.gain);
  }
  else if(e.type==='item-refused')text=({empty:'当前没有可使用的道具',full:'当前载具满状态，维修包未消耗','no-ahead':'前方近段没有布置的障碍，扫描器未消耗',stopped:'目标已停车，信标未消耗',occupied:'一槽已满：路上的道具保留'})[e.cause]
  else if(e.type==='soft-hit')text='轻擦 '+e.label+' · 减速 / 耐久 −12'
  else if(e.type==='hard-hit')text=(mission.worldPickup?pickupRecoveryCopy(e.contact,kb).prefix:'正撞')+' '+e.label+' · 已熄火'
  else if(e.type==='restarted')text=mission.worldPickup?pickupRecoveryCopy(e.contact,kb).badge:mission.worldBike?bikeRestartCopy(kb):'已重启 · 按住 '+kb('brake')+' 倒车并切换车道'
  else if(e.type==='recovered')text='退回已通过的安全点 · 耐久不恢复'
  else if(e.type==='recovery-refused')text='没有位于对手后方的同段安全点 · 按 '+kb('interact')+' 重启，倒车或掉头'
  else if(e.type==='pickup-turn-refused')text=e.cause==='release-gas'?'先松 '+kb('gas')+'，再按 '+kb('reverse')+' 掉头':
   '松 '+kb('gas')+'、'+kb('brake')+' 减速，停稳后再按 '+kb('reverse');
  else if(e.type==='pickup-turned')text='皮卡已掉头 · '+kb('gas')+' 加速';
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
const berthPoint=new V(FREE_PARK.x,3.12,FREE_PARK.z),berthView=new V(),berthScreen=new V();
function paintPracticeBerth(p,visible){
 const el=$('practice-berth-cue');
 if(!visible){if(!el.hidden)el.hidden=true;return;}
 berthView.copy(berthPoint).applyMatrix4(cam.matrixWorldInverse);
 berthScreen.copy(berthPoint).project(cam);
 const cue=practiceBerthCue(berthView,berthScreen,Math.hypot(p.p.x-berthPoint.x,p.p.z-berthPoint.z));
 if(!cue){el.hidden=true;return;}
 if(el.dataset.kind!==cue.kind)el.dataset.kind=cue.kind;
 writeText(el,cue.text);
 el.style.left=cue.left+'%';el.style.top=cue.top+'%';
 if(el.hidden)el.hidden=false;
}
function card(tag,title,description,primaryText,restart=false,back=false){
 $('eyebrow').textContent=tag;$('headline').textContent=title;$('summary').textContent=description;
 $('resultAction').textContent=primaryText;$('restart').textContent=practice?.controlLesson||liveMap?.definition.skiControlLesson||liveMap?.definition.atvGateLesson?'再练一次 · 回到起点':'另开一局 · 换目标';$('restart').hidden=!restart;$('resultBack').hidden=!back;$('ridge-runway-retry').hidden=true;
 $('resultBack').textContent=practice||liveMap?.definition.practiceMode?'退出练习':'返回备战'
}
function originalLossSummary(){
 const phase=lossRescue?.phase;
 const rescueText=rescue.visible&&!lossRescue?.stoppedMotion?(phase==='stopped'?'援艇已在附近停稳。':phase==='waiting'?'援艇准备接近。':'援艇正在接近。'):'';
 return '燃油耗尽，未追回「'+targetName()+'」。'+rescueText+'实物仍在对方艇上，重试沿用同一件实物，本局未入藏。';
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
function practiceCard(st){
 if(practice.physicalBikeDrill){
  const title='真实物理摩托 · 码头练习',policy='机械训练，不展示骑手；不计分、不入藏，不改变正式进度。';
  if(st==='paused')card(title,'练习已暂停','继续或退出备战。'+policy,'继续练习',false,true);
  else if(practice.physicsOutcome==='bridge-exit')card(title,'已驶过练习边界','你从桥上驶出练习区。没有实体堵住去路。'+policy,'再练一次',false,true);
  else card(title,'摩托已失去支撑','两轮失去支撑或车辆倾倒。可退出或在原起点再练一次。'+policy,'再练一次',false,true);
 }else if(practice.contactDrill){
  const tag='外湾实碰练习',policy='不计分、不入藏，不改变正式进度。';
  if(st==='paused')card(tag,'练习已暂停','继续尝试让两艇真正接触，或退出。'+policy,'继续练习',false,true);
  else if(st==='won')card(tag,'实碰完成 · 两艇已停稳','接触和停稳均已完成。'+policy,'再练一次',false,true);
  else card(tag,'时间到了 · 未完成实碰','先用两次有效减速或使训练艇失力，再贴到真实艇身。'+policy,'再练一次',false,true);
 }else if(practice.manualLandingDrill){
  const tag=practice.parkingPractice?'白塔岛 · 定点停机练习':'白塔岛 · 手动降落练习',policy='不计分，不换乘，不改变正式进度。';
  if(st==='paused')card(tag,'练习已暂停','继续手动飞行或退出备战。'+policy,'继续练习',false,true);
  else if(st==='won')card(tag,practice.parkingPractice?'已在标记框内停稳':'已在跑道刹停',(practice.parkingPractice?'三轮在同一停车框内并已静止。':'三轮仍在铺装跑道内。')+policy,'再练一次',false,true);
  else {
   const why=practice.report().why;
   const message=why==='body-contact'?'原机身先触及真实跑道，练习终止。':why==='runway-edge'?'飞机滑出了铺装跑道。':why==='off-strip'?'飞机接触了跑道以外的地面。':'撞击过重或机体倾斜；接近跑道时放缓下降、保持机翼水平。';
   card(tag,'未能停在跑道上',message+policy,'再练一次',false,true);
  }
 }else if(practice.controlLesson){
  const tag='原三岛 · 飞行操控入门',policy='不计正式成绩或奖励，不入藏。';
  if(st==='paused')card(tag,'入门已暂停','可继续自主操控，或回原起点再练。'+policy,'继续练习',true,true);
  else card(tag,'三个入门步骤已完成','自主左右转向、双视角切换、原加力消退均已实际达标。此练习不含降落。'+policy,'再练一次',false,true);
 }else if(practice.airDrill){
  if(st==='paused')card('原三岛 · 飞行练习','飞行练习已暂停','继续飞行，或退出练习返回备战。练习不写入正式进度。','继续练习',false,true);
  else card('原三岛 · 飞行练习','已在机坪停稳','按同一机坪规则完成降落。不计正式成绩、奖励或收藏。','再练一次',false,true);
 }else if(st==='paused'&&practice.skiDrill){
  card('摩托艇自由练习','练习已暂停','可继续在水域自由驾驶，或退出回到备战，不会改变正式进度。','继续练习',false,true);
 }else if(st==='paused'){
  card('码头换乘练习','练习已暂停','计时和驾驶已暂停。可继续，也可退出练习回到备战。','继续练习',false,true);
 }else{
  const t=practice.seaTicks;
  if(st==='won')practiceBest=Math.min(practiceBest,t);
  const done=st==='won';
  card('码头换乘练习',done?'通过方旗浮标门':'还没通过浮标门',
   (done?'水上 '+(t/60).toFixed(1)+' 秒，本次打开最快 '+(practiceBest/60).toFixed(1)+' 秒。':PRACTICE_SECONDS+' 秒已到。请从两面方旗之间驶过。')+' 不计正式成绩或奖励。','再练一次',false,true);
 }
 $('resultStats').hidden=true;$('resultCollection').hidden=true;$('trophy').hidden=true;
 if(!assist.open())ensureFocus($('resultAction'))
}
function refresh({p,e,mode,rivalState}){
 const a=mission.snapshot(),st=a.stage,confirmedHullContact=mode==='sea'&&originalHullContact();
 const cabLook=st==='land'&&truckView.view()==='cab'&&pickupCabDownAllowed()?cabDownKey():null;
 $('truck-inspect-hint').hidden=!cabLook;
 if(cabLook)writeText($('truck-inspect-key'),formatCode(cabLook));
 const contact=st==='sea'&&mode==='sea'&&seaRivalActive()?seaContact(p,e,mission.cooldown):null;
 const seaHud=contact?seaCopy(contact,{action:kb('action'),brake:kb('brake'),left:kb('left'),right:kb('right')},originalPhysicalActive()):null;
 const ringDistance=contact?.state==='recovery'?seaDistance(a.gap):null;
 const seaInput=$('sea-input-note');
 // A corrected angle/range (or a recharged pulse) must not leave an
 // earlier rejection contradicting the current live permission.
 if(seaNote&&(!contact||contact.state!==seaNote.cause||mission.seaTicks>=seaNote.until))seaNote=null;
 const shoreline=st==='sea'?shoreCopy(a.shore,{gas:kb('gas'),left:kb('left'),right:kb('right')}):'';
 const kitHeading=kitDirection(p,a.seaKit,{active:!!contact,guide:comfort.guide,healthy:e.hp>0});
 const supplyNotice=kitGuideCopy(kitHeading,kb);
 const skiStart=st==='sea'&&mode==='sea'&&comfort.guide
  ?skiStartPrompt({speed:p.speed,shore:a.shore,braking:vk('brake'),gas:kb('gas'),brake:kb('brake')}):'';
 const steeringAtRest=skiStart&&!!vk('left')!==!!vk('right')?skiStart:'';
 // The stopped-turn response only occupies this line while the matching
 // direction is held. Shore exit and existing pulse feedback stay first.
 const notice=shoreline||seaNote?.text||steeringAtRest||supplyNotice;
 if(seaInput.hidden!==!notice)seaInput.hidden=!notice;writeText(seaInput,notice);
 if(qa)window.relaySeaContact=()=>seaHud?{state:contact.state,flat:contact.flat,landed:a.player.kind===5,
  bearing:contact.bearing,visibleMarker:!$('target').hidden,marker:$('target').textContent,
  display:seaHud.message,detail:seaHud.detail,notice:notice,supply:kitHeading,remaining:a.left,points:settled?.points??null}:null;
 if(prev!==st){
  if(st!=='won')clearCollectorDesk(true);
  putAway();document.body.dataset.stage=st;
  const trophy=$('trophy');trophy.hidden=!!practice||st!=='won';trophy.replaceChildren();
  if(!practice&&st==='won')trophy.append(glyph(settled?.targetId),el('b',targetName()),el('small',settled?.discovery==='first'?'首次入藏':settled?.discovery==='repeat'?'已更新':'已追回'));
  const over=st==='won'||st==='lost';
  $('cover').hidden=!['paused','lost','won'].includes(st);
  $('hud').hidden=st==='ready'||st==='paused'||over;
  $('resultStats').hidden=!over;
  $('resultCollection').hidden=st!=='won'||!settled?.ok;$('resultIssue').hidden=true;
  $('pause').hidden=st==='ready'||over;$('pause').textContent=st==='paused'?'继续':'暂停';
  if(practice&&(over||st==='paused'))practiceCard(st);
  else if(st==='paused'){
   card('任务已暂停','暂停追缉','倒计时停止。刷新或关闭不会保存这局的途中位置。继续后重新按住加速。','继续追缉',true,true)
   if(!assist.open())ensureFocus($('resultAction'))
  }
  if(focusReturn&&st!=='paused'){focusReturn=false;ensureFocus(resumeFocus?.matches('button')?resumeFocus:$('view'));resumeFocus=null}
  assist.sync()

  if(!practice&&st==='won'){
   const land=a.reason==='land-recovery',r=a.player.road;
   const endpoints=r&&(a.player.reverse?[r[1],r[0]]:[r[0],r[1]]);
   const at=land&&endpoints?endpoints.map(n=>labels[n]||n).join(' → '):'南部码头以外 · 外湾';
   card('目标回收成功',land?'陆地截停':'外湾追回','回收地点　'+(lobby.progress.locationLabel(settled?.locationId)||at)+(land&&mission.landStops&&a.enemy.kind===2&&a.enemy.hp<=0?' · 实物仍在对方货位，已取得控制，待回港收纳。':''),'返回备战　→')
   resultMetrics();ensureFocus($('resultAction'))
  }
  if(!practice&&st==='lost'){
   card('外湾 · 燃油耗尽','追缉失败',originalLossSummary(),'从码头重试',true,true)
   resultMetrics();ensureFocus($('resultAction'))
  }
  prev=st;
 }
 if(!practice&&st==='lost')writeText($('summary'),originalLossSummary()+(settled&&!settled.persistent?' 当前进度未确认写入。回备战后可导出。':''));
 if(!practice&&st==='won'&&mission.reason==='sea-recovery'&&recoveryShot){
  writeText($('summary'),'回收地点　'+(lobby.progress.locationLabel(settled?.locationId)||'南部码头以外 · 外湾')+'。任务已取得控制，'+
   (settled?.ok?'收藏已登记。':'收藏进度尚未确认。')+actualSeaCargoCopy(recoveryShot.lastFrame)+
   (settled&&!settled.persistent?' 当前进度未确认写入。回备战后可导出。':''));
 }
 if(st==='won')collectorButton.hidden=!collectorDeskEligible();
 flightPointer?.sync();
 if($('hud').hidden){bikeCockpit?.clearMechanical?.();truckInstruments.paint({possible:false});skiInstruments.paint({possible:false});airInstruments.paint({possible:false});return}
 const mechanicalBike=practice?.physicalBikeDrill&&mode==='land'?mechanicalBikeReadout(practice.bikePose,readoutScale(mode)):null;
 const stopBadge=$('rival-stop-state');
 stopBadge.hidden=!rivalState?.text;
 stopBadge.dataset.phase=rivalState?.state||'none';writeText(stopBadge,rivalState?.text||'');
 writeText($('enemyCargo'),practice?.contactDrill||practice?.manualLandingDrill?'无积分 · 不入藏':'携带 · '+targetName());
 $('phase').textContent=practice?.physicalBikeDrill?'真实物理摩托 · 机械练习':practice?.contactDrill?'外湾实碰练习':practice?.controlLesson?'飞行操控入门':practice?.parkingPractice?'白塔岛 · 定点停机':practice?.manualLandingDrill?'白塔岛 · 手动降落':practice?.airDrill?(mode==='air'?'飞机自由练习':'练习降落'):practice?.skiDrill?'摩托艇自由练习':practice?({land:practice.bikeDrill?'摩托自由驾驶':'皮卡驶向码头',dock:'上艇',sea:'驶过方旗浮标门'})[mode]||'练习':phaseNames[st];$('vehicle').textContent=cars[transfer.land?.pick||p.kind][0];
 $('hpbar').style.width=e.hp+'%';$('hpbar').style.visibility=confirmedHullContact?'hidden':'';
 writeText($('hp'),confirmedHullContact?'动力已断':e.hp+'%');
 writeText($('metres'),ringDistance??(a.gap<12?a.gap.toFixed(1):String(Math.round(a.gap))));
 writeText($('driver-condition-label'),mechanicalBike?'接地轮数':'载具耐久');
 $('driverHealth').textContent=mechanicalBike?mechanicalBike.label:a.player.hp+'%';$('driverBar').style.width=(mechanicalBike?mechanicalBike.fill:a.player.hp)+'%';
 $('slot').hidden=mode!=='land'&&mode!=='sea';
 $('slot').dataset.item=a.inventory||'none';
 $('slot-name').textContent=a.inventory?ITEM_NAMES[a.inventory]:'道具槽';
 $('slot-key').textContent=a.inventory?kb('use')+' 使用':mode==='sea'?'空':'驶过拾取';
 const effects=[];
 if(a.scanTicks)effects.push('扫描 '+Math.ceil(a.scanTicks/60)+'s');
 const scanMeter=$('scan-response');scanMeter.hidden=!(mode==='land'&&a.scanTicks>0);
 if(!scanMeter.hidden)scanMeter.style.setProperty('--scan-left',(a.scanTicks/540*100)+'%');
 if(a.phantomTicks)effects.push('幻影 '+Math.ceil(a.phantomTicks/60)+'s');
 if(mode==='sea'&&!confirmedHullContact&&a.seaKit?.charges)effects.push('减速信标 ×'+a.seaKit.charges+' · '+kb('jam'));
 if(mode==='sea'&&!confirmedHullContact&&a.seaKit?.active)effects.push('目标减速 '+Math.ceil((a.seaKit.slowUntil-a.seaTicks)/60)+'s');
 if(!confirmedHullContact&&practice?.contactDrill&&a.seaKit?.uses===1&&a.seaKit?.charges&&a.enemy.hp>0){
  const until=Math.max(0,a.seaKit.next-a.seaTicks);
  effects.push(until?'二次信标冷却 '+(until/60).toFixed(1)+' s':'二次信标就绪 · '+kb('jam'));
 }
 if(confirmedHullContact)effects.push('已实碰 · 等停稳');
 $('slot-effect').textContent=effects.join(' · ');
 const indicator=$('repair-response');indicator.hidden=!itemRepair;
 if(itemRepair){
  const r=itemRepair,at=comfort.reduce?1:ease((clock-r.at)/.61);
  indicator.style.setProperty('--before',r.from+'%');indicator.style.setProperty('--repair',(r.to-r.from)*at+'%');
  writeText($('repair-gain'),'维修包 · +'+r.gain+' 耐久');writeText($('repair-values'),r.from+'% → '+r.to+'%');
 }
 const pickupRecovery=mission.worldPickup&&mode==='land'?pickupRecoveryCopy(a.freePickup?.contact,kb):null;
 const feedback=driverFeedback.read(clock,comfort.reduce),badge=engineBadge(mode,p,{stalled:a.stalled,restart:feedback.restart,handoff:feedback.handoff,interactLabel:kb('interact')});
 $('engineState').hidden=!badge;document.body.classList.toggle('halted',!!a.stalled);
 if(badge){$('engineState').dataset.tone=badge.tone;writeText($('engineIcon'),badge.icon);writeText($('engineText'),badge.id==='restart'?(pickupRecovery?.badge??(mission.worldBike?bikeRestartCopy(kb):'已重启 · '+kb('brake')+' 倒车')):badge.id==='handoff'?(mode==='sea'?'上艇就绪':'换乘就绪')+' · '+kb('gas')+' 加速':badge.name)}
 $('impact').style.opacity=String(feedback.motion.border);
 const freeFly=mode==='air'?a.freeAir:null,approachPad=freeFly?.gate;
 const velocity=mechanicalBike?mechanicalBike.speedKmH:mode==='landing'&&mission.stageTick>=660?0:Math.round(Math.abs(freeFly?.pilot?.displayedNoseSpeed??p.speed)*readoutScale(mode));
 writeText($('velocity'),velocity===null?'—':String(velocity));
 writeText($('unit'),' km/h'+(p.speed<-.04?(mission.worldBike?' · 挪车':' · 倒车'):'')+(mode==='land'&&hasWorldPickup()?PARK_SPEED_SUFFIX:''));
 $('tach-fill').style.width=((mechanicalBike&&Number.isFinite(practice.bikePose.groundSpeed)?Math.min(1,practice.bikePose.groundSpeed/NOMINAL[1]):signal.speed)*100).toFixed(1)+'%';
 writeText($('leg'),practice?(mode==='land'?'01':mode==='dock'?'02':'03'):mode==='air'?'01':mode==='landing'||mode==='land'?'02':'03');
 document.body.classList.toggle('boarding',mode==='landing'||mode==='dock'||!!(mode==='land'&&a.enemyAtDock&&a.dockReady&&a.enemy.hp>0));
 const brakeStopCue=st==='land'&&mode==='land'&&p.kind===2&&!a.stalled&&!a.restartBlocked
  &&mission.pickupControl.holdStop&&vk('brake')&&Math.abs(p.speed)<=PICKUP_REST_EPS
  ?'保持停车 · 松开 '+kb('brake')+' 再按住才会倒车':'';
 // One map-north convention for the chase HUD and in-cockpit repeater.
 // The simulation's world yaw is not the displayed clockwise bearing.
 const mapHeading=mode==='air'?flightHeading(p.heading):null;
 const block=freeFly?.pilot?.boundary;
 const quiet=feedback.cue?.message||brakeStopCue||(block==='edge'?'到飞行区边缘 · 转向回岛':block==='ground'?'地势挡住航迹 · 抬升或转向':block==='ceiling'?'已达飞行区上沿':'');
 $('quiet').hidden=!quiet;writeText($('quiet'),quiet);
 $('lap').textContent=mode==='sea'?'余油 '+a.left.toFixed(1)+' s':mode==='air'&&freeFly?'高度 '+Math.round(freeFly.pilot.y)+' u · 航向 '+(mapHeading==null?'—':String(Math.round(mapHeading)%360).padStart(3,'0')+'°'):mode==='air'?'敌机 '+a.circle+' / 3 圈':mode==='landing'?a.island+' · '+ISLANDS[a.island]:mode==='land'?(a.section?a.section.name:'路段 '+a.player.road+' · 码头 D'):'码头 D'
 if(practice?.controlLesson){$('practice-strip').dataset.step=String(Math.min(3,practice.lesson.read().step+1));}
 else if(practice?.airDrill){$('practice-strip').dataset.step=mode==='air'?'1':'2';}
 else if(practice?.contactDrill){
  const strip=$('practice-strip');if(strip)delete strip.dataset.step;
  writeText($('lap'),'实碰练习 · 剩余 '+Math.max(0,a.left).toFixed(1)+' s');
 }else if(practice?.physicalBikeDrill){
  const strip=$('practice-strip');if(strip)delete strip.dataset.step;
  const o=practice.bikePose;
  writeText($('lap'),'车头 '+String(drillRead(o).bearing).padStart(3,'0')+'° · 支撑 '+mechanicalBike.label+' · 倾角 '+Math.round(o.lean*180/Math.PI)+'°');
 }else if(practice?.skiDrill){
  const strip=$('practice-strip');if(strip)delete strip.dataset.step;
  writeText($('lap'),'自由水域 · 不限时');
 }else if(practice){
  const step=mode==='sea'?3:mode==='dock'?2:1;
  const strip=$('practice-strip');if(strip)strip.dataset.step=String(step);
  const read=mode==='land'?(practice.worldDrill?drillRead(practice.carControl.read(),practice.driveStart):practice.bikeDrill?drillRead(practice.bikePose):null):null;
  writeText($('lap'),read?'车头 '+String(read.bearing).padStart(3,'0')+'° · 离起点 '+read.fromStart.toFixed(1)+' m':
   mode==='sea'?'剩余 '+practice.report().left.toFixed(1)+' s':mode==='dock'?'上艇后才计时':practice.free?'皮卡 · 码头自由练习':'在码头停车线停稳');
 }
 if(mode!=='air'||practice?.manualLandingDrill)paintFlightEnergy(null,false);
 if(mode==='air'&&mission.readAirBoost&&!practice?.manualLandingDrill){
  const energy=mission.readAirBoost();paintFlightEnergy(energy,eligibleFlightSeat());
  const status=airBoostText(energy,kb('boost'));
  if(kb('boost'))writeText($('lap'),$('lap').textContent+' · '+(status||'短时加速：返航段可用'));
 }
 const seconds=practice?.report().left??a.left;
 $('lap').classList.toggle('warning',mode==='sea'&&!practice?.skiDrill&&seconds<=(practice?5:30));
 $('lap').dataset.fuel=mode==='sea'&&!practice?.skiDrill&&seconds<=5?'critical':'';
 let info='',detail='',swap='',waitAction='',actionHint='',nextRoad='',truckFork=''
 if(mode==='air'){
  info=comfort.guide&&mission.stageTick<660?(mouseAir()?'滚轮向上提速，靠近目标后按 '+kb('action'):'按住 '+kb('gas')+' 靠近目标，再按 '+kb('action')):'压近敌机，按 '+kb('action')+' 释放脉冲';
  detail=[kb('gas')+'/'+kb('brake')+' 控速',kb('left')+'/'+kb('right')+' 转向',kb('up')+'/'+kb('down')+' 升降'].join('  ·  ');
  if(freeFly&&!approachPad)info='空中追缉 · 对手已绕 '+a.circle+' / 3 圈 · 自由转向，不沿航线锁定';
  if(approachPad){
   info='机坪 · '+ISLANDS[freeFly.ret]+' · 距 '+Math.round(approachPad.space)+' u';
   if(approachPad.ready){info='机坪方向与高度合适 · '+kb('interact')+' 开始辅助降落'; swap='开始辅助降落 →';}
   else if(approachPad.near)detail='沿跑道纵向飞 · 高度 13–26 u · '+kb('brake')+' 减速后 '+kb('interact')+' 开始辅助降落';
   else detail='从跑道的一端外侧对准中线，再减速下降。'+detail;
  }
 }
 if(mode==='landing'){
  info=(a.mode==='disabled'?'敌机受损迫降':'敌机完成三圈')+'，前往最近岛 '+ISLANDS[a.island];
  detail='当前首选：'+cars[a.landPick][0];
  actionHint='1 选摩托 · 2 选皮卡';
  if(transfer.land){
   const truck=transfer.land.pick===2;
   info=truck?'从机坪到左侧车门，再坐进驾驶席':'从机坪绕开机翼后跨上摩托';
   detail='上车后接回陆路追缉';waitAction=truck?'正在登上皮卡':'正在跨骑摩托';
   actionHint=gasHeld()?'保持 '+kb('gas')+'，就绪后加速':'过场期间不走任务时间';
  }else if(mission.stageTick>=660&&!transfer.exit?.ready){info='停稳后打开座舱盖，脚沿踏点下到机坪';detail='可以先按 1 / 2 选陆地载具';waitAction='正在离开座舱';actionHint='按 '+kb('skip')+' 可跳过'}
  else if(mission.stageTick>=660){swap='已停稳 · 驾驶'+cars[a.landPick][0];info='1 选摩托、2 选皮卡，按 '+kb('interact')+' 确认'}
  else if(mission.stageTick>=420){waitAction='准备停稳换乘';actionHint+='　·　停稳后按 '+kb('interact')}
 }

 if(practice?.controlLesson&&mode==='air'){
  const viewKey=truckKey(),copy=flightControlLessonCopy(practice.lesson.read(),mission.readAirBoost(),{left:kb('left'),right:kb('right'),boost:kb('boost'),pause:kb('pause'),view:viewKey?formatCode(viewKey):''},modernAir(),mouseAir());
  info=copy.info;detail=copy.detail;swap='';waitAction='';actionHint='';
 }else if(practice?.manualLandingDrill&&mode==='air'){
  const gear=freeFly?.manual,slow=kb('brake'),lower=kb('down'),rise=kb('up'),ok=kb('interact');
  const park=gear?.parking;
  if(gear?.parked){info=park?'三轮在标记框内 · 已停稳':'三轮在跑道内 · 已停稳';detail='按 '+ok+' 确认完成，不换乘。';swap='确认停稳 →';}
  else if(practice.manualGrounded){
   swap='';
   if(!park){info='已触地 · 仍在滑行';detail=mouseAir()?'横移鼠标保持在跑道内，滚轮向下减速停稳。':'用 '+kb('left')+' / '+kb('right')+' 保持在跑道内，按 '+slow+' 刹停。';}
   else if(park.overshot){info='已越过停车框';detail='飞机不倒车；可暂停返回备战或重新练习。';}
   else if(park.inBox&&!park.headingOk){
    const delta=p.heading-WHITE_TOWER_PARK.heading,forward=Math.cos(delta)>0,turn=kb(Math.sin(delta)>0?'right':'left');
    info='三轮已在框内 · 机头未对准箭头';
    detail=!forward?'机头朝向箭头反向。先按 '+slow+' 停稳；重新练习时沿箭头方向进框。':
      (park.zero?'有余量时轻按 '+kb('gas')+' 滑行并按 '+turn+' 修正。':'低速按 '+turn+' 对准箭头。')+' 接近框线先按 '+slow+' 停稳，必要时重新练习。';
   }
   else if(park.zero){info='已停稳，尚未停入标记框';detail='用 '+kb('gas')+' 缓慢向标记框滑行，三轮进框后按 '+slow+' 刹停。';}
   else {info=park.inBox?'三轮已进标记框 · 刹停':'已触地 · 朝标记框滑行';detail='机头沿箭头，按 '+slow+' 减速。三轮都要在框内。';}
  }
  else {
   const height=Math.max(0,p.p.y-2.81),aligned=(gear?.headingMiss??9)<=.27&&Math.abs(gear?.offset??99)<.82;
   info=aligned?'对准白塔岛跑道 · 距跑道面 '+height.toFixed(1)+' u':'白塔岛跑道 · 先对准中线和纵向';
   detail=mouseAir()?'纵移鼠标调整实际机头；反向微调恢复平视，滚轮减速。':height>2.2?'用 '+lower+' 或鼠标降低高度。放平机翼，靠近时轻控下降。':'轻点 '+lower+' 继续下降；进场不稳可按 '+rise+' 拉起重试。';
   swap='';
  }
  actionHint='手动练习 · 不计分、不加力 · '+kb('pause')+' 暂停可退出';
 }else if(practice?.airDrill){
  const stop=kb('pause')||'Esc';
  if(mode==='air'){
   const tip=[kb('gas')+'/'+kb('brake')+' 控速',kb('left')+'/'+kb('right')+' 转向',kb('up')+'/'+kb('down')+' 升降',stop+' 暂停 / 退出', '锁鼠时 Esc 释放鼠标'].join(' · ');
   if(approachPad?.ready){info='练习机坪 · '+ISLANDS[freeFly.ret]+' · '+kb('interact')+' 开始辅助降落';swap='开始辅助降落 →';}
   else info='自由飞行练习 · '+(approachPad?'白塔岛机坪 '+Math.round(approachPad.space)+' u':'自由选择航向');
   detail='沿跑道纵向进场、保持 13–26 u、减到允许速度后启动辅助。'+tip;
   actionHint='这里只练操控与降落，不计分；'+stop+' 暂停可退出。';
  }else if(mode==='landing'){
   info='正在白塔岛机坪降落';detail='已启动辅助。由游戏完成触地和停稳，不更换载具。要自己着地，请从备战选择手动练习。';swap='';waitAction='等待停稳';actionHint=stop+' 暂停可退出。';
  }
 }
 if(mode==='land'){
  const node=p.road[p.reverse?0:1],ed=a.fork[a.junction],next=ed&&ed.replace(node,'')
  info=a.enemy.hp===0?stoppedText+'，靠近回收「'+targetName()+'」':a.enemyAtDock?'敌方已在码头，抵达后按 '+kb('interact')+' 换艇':a.dockReady?'你已先到码头，敌方还未过停车线':a.enemy.hp===25?warningText+' · 耐久 25%':'追上皮卡，按 '+kb('action')+' 拦截'
  nextRoad=next?labels[next]:'终点';truckFork=truckForkName(a.fork,a.junction,node,labels);
  detail=kb('select')+' 选岔路：'+nextRoad+'　 ·　 '+kb('reverse')+' 掉头　 ·　 '+kb('jam')+' 干扰'+(a.signal?'（已用）':'（一次）')
  if(a.section)detail='靠青边避障，橙边可拾取道具。'+kb('select')+' 选岔路，'+kb('reverse')+' 掉头。';
  if(mission.worldBike){
   truckFork='';detail=kb('left')+'/'+kb('right')+' 转动车头 · '+kb('brake')+' 刹车；停稳后 '+kb('reverse')+'+'+kb('brake')+' 缓慢挪车。';
   if(a.enemyAtDock&&!a.stalled)detail='在码头青框内停稳再换艇。'+detail;
   if(a.stalled){swap='重启载具';info='摩托被实物挡住 · 已停';detail=kb('interact')+' 重启后，朝空处移开；没有自动转身。';}
  }
  if(mission.worldPickup){
   truckFork='';detail=kb('left')+'/'+kb('right')+' 转向 · '+kb('brake')+' 刹停后松开，再按住倒车。';
   if(a.enemyAtDock)detail='到码头青框内停稳再换艇。'+detail;
   if(!a.stalled&&['no-wheel-support','grade-break'].includes(a.freePickup?.chassis?.blocked))info='坡缘无法承重 · 倒车或换方向，不会自动回正';
  }
  if(a.movingPass&&!a.ahead.length&&a.enemy.hp>25)info='两车过近 · '+kb('brake')+' 减速，有空再绕过';
  if(a.ahead.length){const b=a.ahead[0];info='扫描：'+b.label+' '+Math.round(b.delta*20)+' m · '+b.bypass+'侧可绕行'}
  if(a.enemyAtDock&&a.dockReady&&a.enemy.hp>0){swap='换上单人水上摩托 →';actionHint='换艇完成后才开始 120 秒计时'};
  if(a.restartBlocked)info='同一障碍仍挡路 · '+(a.restartBlocked==='brake'?kb('brake')+' 倒车':kb('gas')+' 向前退离')+'，再从侧面绕行';
  if(a.stalled&&!mission.worldBike){
   swap='重启载具';
   if(pickupRecovery){info=pickupRecovery.stalled;actionHint=pickupRecovery.action;detail=pickupRecovery.detail;}
   else{actionHint='重启后按住 '+kb('brake')+' 倒车';info='正撞停机 · 重启后按住 '+kb('brake')+' 倒车，'+kb('left')+'/'+kb('right')+' 绕过';
    detail=a.hold?'安全恢复 '+Math.round(Math.min(a.hold/72,1)*100)+'%':'若仍被卡，按住 '+kb('resetHold')+' 退回已通过的安全点';}
  }

 }
 if(mode==='dock'){info='「'+targetName()+'」正转移到敌艇';detail='上艇后开始 120 秒计时，转向请等接管后再按';waitAction='正在换艇';
  actionHint=dockThrottleHint()}

 if(seaHud){
  info=seaHud.message;detail=seaHud.detail+' '+kb('gas')+' 加速、'+kb('brake')+' 减速。';
  if(contact.state==='recovery')info+=' · '+seaHud.direction;
  if(a.seaKit?.ready&&a.enemy.hp>0){
   info='第二次减速生效 · 驶近 8 米自动回收';
   detail='目标仍在减速，请实际驶近；不需要让它的耐久归零。';
  }else if(a.enemy.hp>0&&a.seaKit?.charges){
   detail+=' 按 '+kb('jam')+' 使用减速信标，两次生效即可驶近回收。';
  }else if(a.enemy.hp>0&&a.seaKit&&!a.seaKit.picked){
   detail+=' 离港可拾两个信标，或用现有脉冲使目标失去动力。';
  }
  if(originalPhysicalActive()){
   if(mission.originalSeaBridge?.impact){
    info='已实碰 · 目标艇失效';detail=practice?.contactDrill?'两艇还在滑行；停稳后完成练习。':'等待艇身真实滑行停稳，再按原流程回收。';
   }else if(a.enemy.hp===0||a.seaKit?.ready){
    info=(a.enemy.hp===0?'目标艇失力':'第二次减速生效')+' · 让两艇艇身实际接触';
    detail='用 '+kb('gas')+' 和 '+kb('brake')+' 控制接近速度；只擦肩不算回收。';
   }else if(practice?.contactDrill){
    info=!a.seaKit.picked&&a.enemy.hp>0?'先驶向双杠补给浮标':info;
    detail=!a.seaKit.picked?'出港水面可拾取两个信标；练习不计分、不入藏。':
     a.seaKit.charges&&a.seaKit.uses?'第一次已用，准备好后按 '+kb('jam')+' 再减速一次；也可使训练艇失力。':
     a.seaKit.charges?'按 '+kb('jam')+' 使信标生效两次，或使训练艇失力。':
     '双缓速已过期或道具用完；仍可让训练艇失力，或退出重练。';
   }else detail+=' 本局外湾启用实碰回收。';
  }
 }
 if($('info').dataset.sea!==(seaHud?.mode||''))$('info').dataset.sea=seaHud?.mode||'';
 if(practice){
  if(mode==='land'&&practice.physicalBikeDrill){
   const f=practice.bikePose,c=practice.lastBikeContact;
   info=f.failure?'失去有效支撑 · 练习即将结束':c&&mission.tickNo-c.at<125?'已接触实体 · 松开油门，选择离开方向':'码头机械练习 · 桥上黄线为练习出口';
   detail=kb('gas')+' 加速 · '+kb('left')+' / '+kb('right')+' 转向 · '+kb('brake')+' 刹车；停稳后按住 '+kb('brake')+' + '+kb('reverse')+' 挪车。'+(truckKey()?' '+formatCode(truckKey())+' 切视角。':'')+' '+kb('pause')+' 暂停或退出。';
  }else if(mode==='land'&&practice.bikeDrill){
   const f=practice.bikePose;
   if(a.stalled){swap='重启载具';info='实物挡住车轮 · 已停';detail=kb('interact')+' 重启后，自行转出或停稳后 '+kb('reverse')+'+'+kb('brake')+' 缓慢挪车。';}
   else{
    info=a.dockReady?'已在框内停稳 · '+kb('interact')+' 换艇':f.blocked?'轮胎已到物理边界，换一条路线':'摩托自由驾驶 · 转动车头后再选路线';
    detail=kb('gas')+' 加速 · '+kb('left')+'/'+kb('right')+' 转向 · '+kb('brake')+' 刹车，停车后可 '+kb('reverse')+'+'+kb('brake')+' 缓慢挪车。';
   }
  }else if(mode==='land'&&practice.free){
   const f=practice.carControl.read();truckFork='';
   if(a.stalled){swap='重启载具';info=pickupRecovery.stalled;detail=pickupRecovery.detail;actionHint=pickupRecovery.action;}
   else{
    info=a.dockReady?'已在停车位停稳 · '+kb('interact')+' 换艇':f.blocked==='deck-edge'?'已到码头边缘 · 换个方向':f.blocked?'实物仍挡路 · 换个方向':practice.transferDrill?'练习换乘 · 自行转向青色停车框':'自由驾驶 · 你决定往哪儿开';
    detail=kb('gas')+' 加速 · '+kb('left')+'/'+kb('right')+' 转动方向盘。'+kb('brake')+' 先刹停，松开再长按倒车；要掉头请自己打方向。';
    if(practice.rainyQuay){
     if(!a.dockReady&&!f.blocked)info='雨天练习 · 湿混凝土上提前刹车';
     detail+=' 湿混凝土刹停更远，高速转弯留余地。';
    }
    actionHint=a.dockReady?'上艇后才开始 '+PRACTICE_SECONDS+' 秒；不计成绩或奖励':'到青色框内停稳，可选换艇。';
   }
  }else if(mode==='dock'){
   info='从码头走上单人摩托艇';
   detail=kb('skip')+' 可跳过动作，转向请等接管后再按';
   actionHint=dockThrottleHint(true);
  }else if(mode==='sea'&&practice.contactDrill){
   if(shoreline)info=shoreline;detail+=' '+kb('gas')+' 加速、'+kb('brake')+' 减速，'+kb('left')+' / '+kb('right')+' 转舵。';
  }else if(mode==='sea'&&practice.skiDrill){
   info=shoreline||'水上自由练习 · 自行选择航向';
   const inspectKey=skiView.view==='bow'&&modelMaps[0][5].userData.tidemarkB03?skiInspectKey():null;
   detail=kb('gas')+' 加速 / '+kb('brake')+' 减速到停 · '+kb('left')+'/'+kb('right')+' 转舵 · '+(truckKey()?formatCode(truckKey())+' 切视角':'用视角按钮切换')+' · '+kb('pause')+' 暂停或退出';
   if(inspectKey)detail+=' · 低速按住 '+formatCode(inspectKey)+' 看握把和仪表，松手回正';
  }else if(mode==='sea'){
   const gateStatus=practice.gateFeedback;
   info=gateStatus==='miss-outside'?'驶过方旗外侧 · 回到码头一侧再进门':
    gateStatus==='return-through'?'逆向穿过不计 · 朝外湾从旗门中间再过一次':
    gateStatus==='return-outside'?'已回到码头一侧 · 朝外湾重新穿过旗门':'从两面方旗浮标中间通过';
   detail='从码头一侧朝外湾穿门才计入。'+kb('gas')+' 加速 / '+kb('brake')+' 减速  ·  '+kb('left')+'/'+kb('right')+' 转向';
  }
 }
 if(skiStart)detail+='　'+skiStart;
 writeText($('info'),info);writeText($('guide'),detail);
 $('stallHint').hidden=!a.stalled;if(a.stalled)writeText($('stallHint'),detail);
 const critical=!!(swap||waitAction);
 if(critical&&!$('guide').hidden)putAway();
 if(!swap||a.stalled)dockTap.clear();
 if(!swap||!a.stalled)clearRestartTap();
 if(!approachPad?.ready||!swap)clearFlightTap();
 if(!swap||mode!=='landing'||!atApron(mission)||!transfer.exit?.ready||transfer.land)clearApronTap();
 $('skipTransfer').hidden=!(transfer.active||mode==='dock');
 $('nextAction').hidden=!critical;$('nextKey').hidden=!swap;$('nextWait').hidden=!waitAction;
 $('nextWait').textContent=waitAction;$('nextDetail').textContent=actionHint;
 $('swap').hidden=!swap;$('swap').textContent=swap;
 if(swap){writeText($('nextKey'),kb('interact'));$('swap').setAttribute('aria-label','按 '+kb('interact')+' 或空格：'+swap)}
 if(transfer.active||mode==='dock')writeText($('skipTransfer'),'跳过 '+kb('skip'));
 document.body.classList.toggle('critical',critical)
 const possible=isTruckTravel(st)&&!transfer.active;
 const cameraKey=possible?truckKey():null;
 const rearKey=possible&&rearCheckAvailable(p.speed)?rearCheckKey():null;
 truckInstruments.paint({possible,view:truckView.view()==='cab'?'cab':'chase',baseView:truckView.mode,key:cameraKey?formatCode(cameraKey):'',
  rearPossible:possible&&rearCheckAvailable(p.speed),rearCheck:truckView.rearCheck,rearKey:rearKey?formatCode(rearKey):'',
  speedKmH:velocity,speed:p.speed,hp:a.player.hp,enemyHp:e.hp,metres:a.gap,
  target:targetName(),critical,stalled:!!a.stalled,reversing:p.speed<-.04,rear:truckView.rear,nextRoad:truckFork,
  bearing:possible?bearingFromRight(p.heading,e.p.x-p.p.x,e.p.z-p.p.z,truckView.rear||truckView.rearCheck):null});
 const skiPossible=isSkiTravel(st)&&!transfer.active;
 const skiKey=skiPossible?truckKey():null;
 tidemarkDash.paint(skiPossible&&skiView.view==='bow',velocity);
 skiInstruments.paint({possible:skiPossible,view:skiView.view,key:skiKey?formatCode(skiKey):'',
  speedKmH:velocity,enemyHp:e.hp,metres:a.gap,distanceLabel:ringDistance==null?null:ringDistance+' m',target:targetName(),secondsLeft:practice?.skiDrill?null:a.left,braking:vk('brake')&&p.speed>.04,
  bearing:skiPossible?bearingFromRight(p.heading,e.p.x-p.p.x,e.p.z-p.p.z):null});
 const bikePossible=isBikeTravel(st)&&!transfer.active;
 bikeCockpit?.sync(bikePossible,velocity,p.hp,mechanicalBike);
 const bikeKey=bikePossible?truckKey():null;
 bikeInstruments.paint({possible:bikePossible,view:bikeView.view,key:bikeKey?formatCode(bikeKey):'',
  speedKmH:velocity,hp:p.hp,mechanical:mechanicalBike,enemyHp:e.hp,metres:a.gap,target:targetName(),critical,stalled:!!a.stalled,
  reversing:p.speed<-.04,braking:vk('brake')&&p.speed>.04,nextRoad:mission.worldBike?'':truckFork,
  bearing:bikePossible?bearingFromRight(p.heading,e.p.x-p.p.x,e.p.z-p.p.z):null});
 const airPossible=isAirTravel(st)&&!transfer.active;
 const airKey=airPossible?truckKey():null;
 const climb=airPossible&&(freeFly?(freeFly.pilot.verticalActual??0)>.10:vk('up')&&!vk('down')&&p.alt<31),descend=airPossible&&(freeFly?(freeFly.pilot.verticalActual??0)<-.10:vk('down')&&!vk('up')&&p.alt>-24);
 airInstruments.paint({possible:airPossible,view:airView.view,key:airKey?formatCode(airKey):'',
  speedKmH:velocity,height:p.p.y,heading:mapHeading,phase:climb?'climb':descend?'descend':'',braking:airPossible&&vk('brake')});
 paintPracticeBerth(p,!!practice&&!practice.physicalBikeDrill&&(practice.worldDrill||practice.bikeDrill)&&st==='land'&&!a.stalled&&!a.dockReady&&comfort.guide);
 const markerBoat=seaHud?modelMaps[1][5]:null;
 const target=(practice?.parkingPractice?new V((WHITE_TOWER_PARK.x0+WHITE_TOWER_PARK.x1)/2,2.95,(WHITE_TOWER_PARK.z0+WHITE_TOWER_PARK.z1)/2):approachPad?new V(approachPad.x,5.2,approachPad.z):(markerBoat?.visible?markerBoat.position:e.p).clone().add(new V(0,markerBoat?1.00:e.kind===0?3.5:1.56,0))), proj=target.clone().project(cam)
 const dot=target.sub(cam.position).dot(cam.getWorldDirection(new V()))
 const cx=dot>0?clamp((1+proj.x)*50,8,92):(Math.sin((approachPad?.course??e.heading)-p.heading)>0?91:9);
 const tx=cx,baseY=clamp((1-proj.y)*50,16,69);
 // Reserve the upper-left one-slot HUD. In particular, the rear target marker must not hide item status.
 const itemHUD=!$('slot').hidden;
 $('target').style.left=tx+'%';$('target').style.top=(itemHUD&&tx<24&&baseY<38?43:baseY)+'%';
 const worldTag=$('target');if(worldTag.dataset.sea!==(seaHud?.mode||''))worldTag.dataset.sea=seaHud?.mode||'';
 worldTag.hidden=seaHud?!(markerBoat?.visible&&dot>0&&Math.abs(proj.x)<.92&&proj.y>-.81&&proj.y<.87):
  (!!practice&&(!practice.airDrill||practice.controlLesson))||mode==='dock'||landedLabel(mode)||((skiPossible&&skiView.view==='bow'||bikePossible&&bikeView.view==='rider')&&dot<=0);
 writeText(worldTag,seaHud?seaHud.tag:approachPad?'◇　机坪 · '+ISLANDS[freeFly.ret]:dot>0?'◆　'+targetName():'◀　目标在后');
}
function landedLabel(mode){return mode==='landing'}
function canLoadCab(){
 return !comfort.reduce&&isTruckTravel(mission.stage)&&truckView.view()==='cab'&&!transfer.active&&
  !mission.stalled&&!assist.open()&&!document.hidden&&document.hasFocus();
}
function canLookIntoTravel(){
 return !comfort.reduce&&isTruckTravel(mission.stage)&&truckView.view()==='chase'&&!transfer.active&&
  !mission.stalled&&!assist.open()&&!document.hidden&&document.hasFocus();
}
function frame(now){
 const dt=clamp((now-last)*.001,0,.1);last=now;if(contextLost||renderer.getContext().isContextLost())return;clock+=dt;
 if(liveMap){cabBrake.load=0;truckTravelLook=0;scenarioFrame(dt);return}
 assetDt=dt;
 const loadStart=canLoadCab()?{tick:mission.tickNo,speed:mission.player.speed,road:mission.player.road,reverse:mission.player.reverse}:null;
 const braking=!!loadStart&&vk('brake'),own=mission.player;
 const travelStart=canLookIntoTravel()?{tick:mission.tickNo,x:own.p.x,z:own.p.z,h:own.heading,lat:own.lateral,
  speed:own.speed,road:own.road,reverse:own.reverse}:null;
 if(!suspendMouseAircraft())simulate(dt);mission.parking?.advanceAfterResult(mission,dt);audioSync();
 const events=mission.drain();
 const loadEnd=loadStart&&canLoadCab()&&mission.player.road===loadStart.road&&mission.player.reverse===loadStart.reverse&&
  !mission.dockReady&&!events.some(e=>['hard-hit','soft-hit','recovered','restarted'].includes(e.type));
 cabBrake.load=loadEnd?updateCabBrake(cabBrake.load,loadStart.speed,mission.player.speed,mission.tickNo-loadStart.tick,braking):0;
 const after=mission.player;
 const travelEnd=travelStart&&canLookIntoTravel()&&own===after&&after.road===travelStart.road&&after.reverse===travelStart.reverse&&
  !mission.dockReady&&!events.some(e=>['hard-hit','soft-hit','recovered','restarted'].includes(e.type));
 truckTravelLook=travelEnd?truckTravelAim(truckTravelLook,travelStart,after,mission.tickNo-travelStart.tick):0;
 eventUI(events);settle();course.update(mission.snapshot(),clock,comfort.reduce,!practice||!!practice.contactDrill,originalHullContact())
 syncVehicleInputs();
 const data=syncModels();camera(data,Math.max(dt,.003));refresh(data)
 if(qa&&window.__skipRelayRaster===true)return
 renderScene();
 if(!stageTimes['first-frame-submit'])mark('first-frame-submit');
 if(mission.stage==='air'&&!stageTimes['first-air-frame-submit'])mark('first-air-frame-submit');
}
function scenarioFrame(dt,input=null,options={}){
 $('rival-stop-state').hidden=true;$('scan-response').hidden=true;
 if(!liveMap||contextLost)return;
 if(mapTransferTap.active()&&!mapTransferContext().allowed)clearMapTransferTap();
 if(mapMarineTap.active()&&!mapMarineContext().allowed)mapMarineTap.clear();
 if(input!==null||!suspendMouseAircraft())liveMap.update(dt,input||controls(),mapTransferTap.active()&&input===null?consumeMapTransferTap:null,
  mapMarineTap.active()&&input===null?consumeMapMarineTap:null,
  input===null&&liveMap.flightPointerSeat?.()?flightPointer.readTick:null,input===null?controls:null);
 syncVehicleInputs();
 const a=liveMap.modelState(),st=a.view;
 if(heldATVInspect&&(heldATVInspect.owner!==liveMap||heldATVInspect.code!==atvInspectKey()||!atvInspectAllowed()))releaseATVInspect();
 for(const e of liveMap.drain()){
  const cue=({impact:'collision',restart:'restart',apron:'swap',dock:'swap',signal:'confirm','atv-slot':'confirm',miss:'warning','intercept-warning':'warning','intercept-hit':'use','fleet-brake':'use','fleet-immobile':'stopped','physical-recovery-contact':'collision'})[e.id];
  if(cue&&audioForeground())audio.play(cue)
 }
 const receipt=liveMap.result();
 if(receipt&&run&&!settled){
  recordSettlement({id:run.id,targetId:run.targetId,...receipt});
  if(audioForeground())audio.play(st==='won'?'success':'failed');
 }
 audioSync();
 if(st!==mapStage){
  const over=st==='won'||st==='lost',meta=liveMap.definition,tag=meta.number+'　'+meta.label+(run?.tidalAssisted?' · 新手 '+TIDAL_ASSISTED_LIMIT+' 秒':'')+(run?.physicalFinish?' · 实碰回收':'')+(run?.formalRapierPickup?' · 真实物理皮卡':'')+(run?.formalATVConnected?' · ATV 连通硬地':'')+(run?.formalRapierSki?' · 真实物理艇':'')+(run?.tidalManualDock?' · 手动换艇':'');mapStage=st;mapDrawDirty=true;putAway();
  document.body.dataset.stage=st==='run'?a.phase:st;
  const failedPractice=liveMap.practiceRetryReady?.()===true;
  $('cover').hidden=st==='run';$('hud').hidden=st!=='run';$('pause').hidden=over||failedPractice;
  $('pause').textContent=st==='paused'?'继续':'暂停';$('resultIssue').hidden=true;
  $('resultCollection').hidden=st!=='won'||!settled?.ok;$('resultStats').hidden=!over;
  const trophy=$('trophy');trophy.hidden=st!=='won';trophy.replaceChildren();
  if(st==='won')trophy.append(glyph(run.targetId),el('b',targetName()),el('small',settled?.discovery==='first'?'首次入藏':'已追回'));
  if(st==='paused'&&a.practice){
   if(a.atvLesson){
    if(failedPractice){
     clearHeld();
     const success=a.atvLesson.outcome==='complete';
     card(tag,success?'ATV 窄门与停车训练完成':a.atvLesson.outcome==='collision'?'车辆已实际碰到障碍':'无法确认原车体形状',success?'已自主在标线前停稳，完整低速通过窄门，并将全车停入原 B2 青框。本次不计积分、不入藏。':'可从同一真实港区入口再练，不扣积分、不消耗道具。','再练一次 · 回到起点',false,true);
    }else card(tag,'ATV 窄门与停车训练已暂停','已完成 '+a.atvLesson.step+'/3 项；可继续驾驶，从原入口再练或退出。','继续练习',true,true);
   }else if(a.skiLesson){
    if(failedPractice){
     clearHeld();
     const success=a.skiLesson.outcome==='complete';
     card(tag,success?'五项操艇训练完成':a.skiLesson.outcome==='collision'?'艇已实际接触障碍':'艇已持续离水',success?'已自主完成起步、刹停、倒艇、转向和最后停稳。此次不计积分、不入藏。':'可在原码头重新练习，不扣积分、不消耗道具。','再练一次 · 回到起点',false,true);
    }else card(tag,'真艇操控入门训练已暂停','已完成 '+a.skiLesson.step+'/5 项。可继续当前动作、从原码头再练一次，或退出。','继续练习',true,true);
   }else if(failedPractice){
    clearHeld();
    card(tag,'车辆已驶离受支撑路面','当前车体已跌出可驾驶路面，无法继续驾驶。可在原起点再练一次，或退出返回备战。不记录成绩、不消耗道具。','再练一次 · 回到起点',false,true);
   }else card(tag,a.practice==='physical-ski'?'真实物理摩托艇练习已暂停':a.practice==='physical-pickup'?'真实物理皮卡练习已暂停':'ATV 练习已暂停','可继续练习，或退出返回备战。不记录成绩、不消耗道具。','继续练习',false,true);
   if(!assist.open())ensureFocus($('resultAction'))
  }
  else if(st==='paused'){
   const runwayRetry=canRetryRidgeRunway(a);
   card(tag,'暂停追缉',runwayRetry?'飞机已停在青框外，青框在机尾方向。重试同一目标将从云脊入口重新出发；也可继续当前追缉。':'本局计时已停止。可继续、返回备战换地图，或以新目标再开一局。','继续追缉',true,true);
   $('ridge-runway-retry').hidden=!runwayRetry;
   if(!assist.open())ensureFocus($('resultAction'))
  }
  if(st==='won'){
   const at='回收地点　'+lobby.progress.locationLabel(settled?.locationId);
   const secured=scenarioCargoSecured(a),stowed=collectorDeskAvailable(run?.targetId);
   const automaticTidal=liveMap.id==='tidal-port'&&run?.mapId==='tidal-port'&&run.physicalFinish!==true&&!run.intercept&&settled?.outcome==='won'&&settled.reason==='sea-recovery';
   const automaticReef=liveMap.id==='white-reef-lagoon'&&run?.mapId==='white-reef-lagoon'&&run.physicalFinish!==true&&settled?.ok&&settled.outcome==='won'&&settled.reason==='sea-recovery';
   const automaticRidge=liveMap.id==='ridge-reservoir'&&run?.mapId==='ridge-reservoir'&&run?.physicalFinish!==true&&settled?.ok&&settled.outcome==='won'&&settled.reason==='sea-recovery';
   const automaticPolar=liveMap.id==='polar-lantern-bay'&&run?.mapId==='polar-lantern-bay'&&run?.physicalFinish!==true&&a.confirmed===true&&settled?.ok&&settled.outcome==='won'&&settled.reason==='sea-recovery';
   const detail=secured?at+'。目标艇已停稳，实物仍在对方货位；'+(stowed?'可观看后续回港交接。':'等待回港收纳（暂无交接动作）。'):(automaticTidal||automaticReef||automaticRidge||automaticPolar)?at+'。收藏已登记；传统自动拦截未演出海上实际搬运。':at;
   card(tag,secured?'成功控制目标艇':'成功拦截',detail,'返回备战　→');resultMetrics();ensureFocus($('resultAction'))
  }
  if(st==='lost'){
   const missed=receipt?.reason===liveMap.definition.missed;
   const escaped=a.pursuit?.escaped&&a.confirmed!==false&&receipt?.reason!=='polar-decoy';
   card(tag,'追缉失败',((escaped?'目标已驶出航区。连续用缓速道具，或先让目标艇失去动力；重试仍是同一件实物。':meta.failureText?.(receipt,a))||((missed?'从运送者旁驶过但没能截住。':a.limit+' 秒行动时间已用完。')+'重试仍是同一件实物。')),'从'+meta.label+'入口重试',true,true);
   resultMetrics();ensureFocus($('resultAction'))
  }
  assist.sync();
 }
 if(st!=='run')$('map-route-info').hidden=true;
 collectorButton.hidden=st!=='won'||!collectorDeskEligible();
 const rear=a.rearCheck;paintScenarioRear(rear?.available===true,rear?.active===true,a.driverEye==='rider');
 const viewPossible=a.driverViewAvailable===true,cameraKey=viewPossible?truckKey():null;
 const seat=viewPossible?liveMap.inputVehicle():null;
 // The shared HUD says 地速. Use the mounted boat's actual world travel,
 // including the water current, where the scenario publishes that value.
 const waterGround=seat==='boat'?(liveMap.id==='polar-lantern-bay'||liveMap.id==='white-reef-lagoon'?a.craft?.ground:liveMap.id==='ridge-reservoir'?a.waterSteering?.groundSpeed:liveMap.id==='tidal-port'&&(a.craft?.recoveryCoast===true||a.craft?.ordinaryMeasured===true)?a.craft.ground:undefined):undefined;
 // Magnitude and direction are different on the real truck: side slip
 // counts toward ground travel but can't turn a tiny longitudinal
 // rebound into a false reverse indication.
 const pickupGround=(seat==='pickup'||seat==='atv')&&Number.isFinite(a.physicalGroundSpeed)?a.physicalGroundSpeed:null;
 const shownV=a.practiceSki?a.v*Math.sign(a.practiceSki.signed||1):Number.isFinite(waterGround)?waterGround:a.v;
 // Formal Tide Port's real hull provides separate planar magnitude and
 // bow-relative motion, including backward coasting with no reverse thrust.
 const formalSki=liveMap.id==='tidal-port'&&seat==='boat'&&a.phase==='sea'&&a.formalRapierSki===true&&
  Number.isFinite(a.physicalSki?.speed)&&a.physicalSki.speed>=0&&Number.isFinite(a.physicalSki.signed)?a.physicalSki:null;
 atvInstruments.paint({possible:viewPossible&&seat!=='flight',kind:seat==='pickup'?'pickup':seat==='boat'?'boat':'atv',view:a.driverEye,key:cameraKey?formatCode(cameraKey):'',
  speedKmH:(pickupGround??formalSki?.speed??Math.abs(shownV))*3.6,signedSpeed:formalSki?.signed??shownV,
  inspectKey:a.atvInspection?.available&&atvInspectKey()?formatCode(atvInspectKey()):'',inspecting:a.atvInspection?.active===true,
  impactCoast:seat==='boat'&&(liveMap.id==='ridge-reservoir'&&a.waterSteering?.drift==='impact'||liveMap.id==='tidal-port'&&a.craft?.ordinaryMeasured===true&&a.craft?.impactCoast===true),blocked:!!a.hit&&(liveMap.id!=='white-reef-lagoon'||seat!=='boat'||Math.abs(shownV)<.05),reversing:!!a.reversing,braking:viewPossible&&!a.craft?.recoveryCoast&&vk('brake')&&a.v>.05,passedSlot:!!a.passedSlot});
 if(st==='run'){
  document.body.dataset.stage=a.phase;
  if(focusReturn){focusReturn=false;ensureFocus(resumeFocus?.matches('button')?resumeFocus:$('view'));resumeFocus=null}
  // Use the same effective wheel state as controls(), not a stale
  // saved notch from a different seat or an aircraft without ownership.
  const mousePark=a.phase==='air'&&mouseAir('flight')&&pointerFlightSeat();
  const flightControl=mousePark?{mouse:true,speedLevel:flightPointer?.held()?flightPointer.speedLevel():0}:null;
  renderScenarioHud(a,{target:targetName(),key:kb,guide:comfort.guide,describe:liveMap.definition.describe,flightControl})
 }
 paintScenarioAir(a);
 paintFlightEnergy(a.flight?.boost,st==='run'&&eligibleFlightSeat());
 flightPointer.sync();
 const size=$('view').width+'×'+$('view').height;
 if(options.render!==false&&(!qa||window.__skipRelayRaster!==true||options.force)&&(st!=='paused'||mapDrawDirty||mapDimensions!==size)){
  if(!drawActiveCollectorDesk()){
   liveMap.draw(innerWidth/innerHeight,comfort.reduce,comfort.quality,liveMap.flightPointerSeat?.()?{...flightPointer.view(),noseFollow:modernAir()}:null,modernAir()&&tideFlightFeel()?.followRoll===true);renderCalls++;
  }
  mapDrawDirty=false;mapDimensions=size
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
 if(drawActiveCollectorDesk())return;
 if(vault.active()){
  const at=trace?performance.now():0;
  renderer.render(vault.scene,vault.camera);renderCalls++;
  if(trace){const submitted=performance.now();renderer.getContext().finish();return {shadow:null,scene:counts(),shadowMs:0,submitMs:+(submitted-at).toFixed(3),frameMs:+(performance.now()-at).toFixed(3)}}
  return
 }
 islandsCinema?.update(comfort.quality,cam);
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
 const valve=valleyAirWeight(mission.player,mission.stage,weatherIndex,roads.AS.len);sky.valleyAir(valve);
 islandsAir.update(cam,{enabled:weatherIndex===2&&mission.stage==='land',quality:comfort.quality,reduce:comfort.reduce,clock,
  intensity:(comfort.reduce?.81:1)*(1-valve)});
 const t1=trace?performance.now():0;
 land.coastalDistrict.setWorkshopQuality(comfort.quality);
 sky.seaOptics?.(renderer,cam,mission,comfort.quality);
 sky.seaSpray?.(cam,mission,comfort.quality,comfort.reduce,comfort.classicSea);
 truckMirrors?.refresh(renderer,scene,cam,{on:mission.stage==='land'&&mission.player.kind===2&&truckView.view()==='cab'&&!transfer.active,
   tick:mission.tickNo,quality:comfort.quality,forest:land.forest.pass});
 renderer.shadowMap.enabled=renderer.isWebGLRenderer;
 if(!sky.renderLiveSea?.(renderer,cam,weatherIndex))renderer.render(scene,cam);renderCalls++;
 if(trace) {
  const submit=performance.now();
  renderer.getContext().finish();
  const done=performance.now();
  return {shadow,scene:counts(),shadowMs:+(t1-t0).toFixed(3),submitMs:+(submit-t0).toFixed(3),
   frameMs:+(done-t0).toFixed(3)};
 }
}
if(qa){
 window.relayASAudit=()=>{
  const stations=[];let worst=-1e9,minCover=1e9,shoulderBuried=0;
  for(let s=365.5;s<=480.5;s+=.25){
   const row={s,width:asDeck('AS',s),left:asPave('AS',s,-1),right:asPave('AS',s,1),groundMax:-1e9,centerTerrain:null};
   const c=asPoint('AS',s).p;row.centerTerrain=terrain(c.x,c.z);
   for(const side of [-1,1]){
    const edge=asPave('AS',s,side);
    for(let j=0;j<=12;j++){
     const loc=asPoint('AS',s,side*edge*j/12).p,base=surface(loc.x,loc.z);
     if(!Number.isFinite(base))throw Error('AS ground absent');
     row.groundMax=Math.max(row.groundMax,base);
    }
    const toe=asPoint('AS',s,side*(edge+.26)).p,g=surface(toe.x,toe.z);
    if(g>2.946)shoulderBuried++;
   }
   minCover=Math.min(minCover,3-row.groundMax);worst=Math.max(worst,row.groundMax);stations.push(row);
  }
  return {stations,worst,minCover,shoulderBuried};
 };
 window.relayASPair=(s=339,each=1.10,reverse=false)=>{
  mission.reset();transfer.reset();landPlans.clear();last=performance.now();clock=33;followMode='';followHeading=null;dockAudit=null;prev='';clearHeld();
  mission.island='A';mission.landPick=2;mission.enterLand();
  const [a,b]=[mission.player,mission.enemy];a.cursor=s;a.lateral=-each;b.reverse=!!reverse;b.cursor=reverse?roads.AS.len-s:s;b.lateral=reverse?-each:each;
  mission.roadPose(a);mission.roadPose(b);for(let i=0;i<45;i++)camera(syncModels(),1/60);refresh(syncModels());
  return {p:mission.snapshot().player,e:mission.snapshot().enemy,width:asDeck('AS',s),pLimits:asLimits(a,s),eLimits:asLimits(b,s),gap:mission.parking.clearance(a,b)};
 };
 window.relayTruckReady=()=>cluster.prepare();
 window.relayHarborReady=()=>comfort.harborPhoto&&sky.preparePort?.(true);
 window.relayDeparture=on=>sky.departure?.(!!on);
 window.relaySkiSpray=on=>sky.toggleSpray?.(!!on);
 window.relaySkiContact=on=>sky.contactWake?.(!!on);
 window.relaySkiSeed=(x,z,h=0)=>{
  mission.reset();mission.initSea(x+14,z+5,h,x,z,h);
  if(!mission.water(x,z))throw Error('Preview points must be navigable');
  transfer.reset();clearHeld();clock=33;prev='';syncModels();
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
if(qa)window.relaySlopeContact40=()=>land.slopeContact40;
if(qa)window.relayHeadlands39=()=>{const s=islandsRelief?.snapshot();return {far:s?.far,topography:s?.horizon};};
if(qa)window.relayNearStreet=()=>land.nearStreet?.stats();
if(qa)window.relayPortCranes=()=>land.quay.rig.stats();
if(qa)window.relayPortApproach38=()=>land.quay.approach;
if(qa)window.relayCoastalDistrict=()=>({...land.coastalDistrict.stats(),aprons:land.apronStats});
if(qa)window.relayPerfPose=(id,weatherValue=0,seed=null)=>{
 mission.reset();transfer.reset();landPlans.clear();last=performance.now();clock=33;followMode='';followHeading=null;dockAudit=null;prev='';clearHeld();did=false;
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
const islandsCinema=installCinematicWorld(scene,{id:'islands',renderer});
if(!(await land.forest.images))throw new Error('部分山谷贴图未能解码，建议重新解压或重新打开。');
await sky.land.userData.pavement45Ready; // Keep the original paved surface as a real fallback.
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
