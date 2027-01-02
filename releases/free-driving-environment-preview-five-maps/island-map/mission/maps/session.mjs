import {installCinematicWorld} from '../../render/cinematic.mjs';
import {scenarioFlightPointerSeat} from '../game-flight-pointer.mjs'
import * as T from 'three'
import {rearCheckAvailable} from '../truck-view.mjs'
import {createHandoffSteering,handoffChangesSeat} from './handoff-steering.mjs'
// A scenario owns one physics world, one local scene and camera; the host owns input, RAF, audio, renderer and profile.
function release(scene){
 const geometries=new Set,materials=new Set,textures=new Set,shadows=new Set,skeletons=new Set,instances=new Set;
 const texture=t=>{if(t?.isTexture)textures.add(t)};
 scene.traverse(o=>{
  if(o.geometry)geometries.add(o.geometry);
  if(o.skeleton)skeletons.add(o.skeleton);
  if(o.isInstancedMesh)instances.add(o);
  if(o.shadow)shadows.add(o.shadow);
  for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){
   materials.add(m);
   for(const a of Object.values(m))texture(a);
   for(const a of Object.values(m.uniforms||{}))texture(a.value);
  }
 });
 texture(scene.background);texture(scene.environment);
 for(const set of [instances,skeletons,shadows,geometries,textures,materials])for(const v of set)v.dispose?.();
 scene.clear()
}

export async function makeScenario(renderer,definition){
 const {id,initPhysics,assemble,buildWorld,Race,options,step:DT,limit:LIMIT,controls,project,timeout,missed,locate,pilot,prepare,failure,allowedLimit}=definition;
 const defaultNear=.065,scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,defaultNear,1850);
 const steering=createHandoffSteering();
 // A pair of short wave brackets lives on the actual affected boat position.
 // It uses the existing scene depth, no HUD overlay or additional view pass.
 const slip=new T.Group(),g=new T.TorusGeometry(.69,.039,6,30,1.62);
 const matte=new T.MeshBasicMaterial({color:0xf7cd82,transparent:true,opacity:.72,depthWrite:false});
 for(const side of [-1,1]){
  const line=new T.Mesh(g,matte);
  line.rotation.set(-Math.PI/2,0,side>0?.77:3.91);slip.add(line)
 }
 slip.visible=false;scene.add(slip);

 let race=null,models=null,world=null,version=null,view='idle',elapsed=0,bank=0,mist=false,targetId=null,lastImage=null,eventRead=0,dropped=0,disposed=false,driverEye='chase',driverLensChoice='normal',rearCheck=false,atvInspection=false,attemptToken=null,mouseFlightInput=false;
 // Wait for all builders even on failure; no late asset insertion after release.
 const builds=await Promise.allSettled([initPhysics(),assemble(scene,options),buildWorld(scene)]);
 const failedBuild=builds.find(a=>a.status==='rejected');
 if(failedBuild){if(builds[2].status==='fulfilled')builds[2].value?.disposeOcean?.();release(scene);throw failedBuild.reason}
 [version,models,world]=builds.map(a=>a.value);
 let cinema=null;
 const practice=id==='tidal-port'?definition.practiceMode:null;
 try{
  const Run=practice==='atv'?Race.atvPracticeClass():practice==='physical-pickup'?Race.physicalPickupPracticeClass():practice==='physical-ski'?Race.physicalSkiPracticeClass():Race;
  race=new Run(options);definition.bindSceneGeometry?.(race,models,world,scene);
  // Install reusable material hooks only after eligibility of the entire
  // scene is established. A failed load must leave no stale GPU resources.
  cinema=installCinematicWorld(scene,{id,renderer});
 }catch(e){race?.free?.();world?.disposeOcean?.();release(scene);cinema?.dispose();throw e}
 function start(id,equipped={},find=()=>null,settings={}){if(disposed)throw Error('Map runtime has been released');race.reset();steering.release();mouseFlightInput=settings.airMousePrimary===true;attemptToken=practice?null:{air:{},land:{},sea:{}};world.resetVisual?.();if(practice==='physical-ski')race.startPractice({geometry:models.practiceSkiHull(),...world.physicalPracticeShore(),lesson:definition.skiControlLesson===true});else if(practice==='atv')race.startPractice({lesson:definition.atvGateLesson===true,land:definition.atvGateLesson===true?null:world.physicalPracticeLand?.()});else if(practice==='physical-pickup')race.startPractice({land:world.physicalPracticeLand?.()});else if(practice)race.startPractice();else prepare?.(race,id,settings,definition.id==='tidal-port'?()=>({geometry:models.practiceSkiHull(),...world.physicalPracticeShore()}):definition.id==='white-reef-lagoon'?models.reefContactHull:definition.id==='polar-lantern-bay'?models.polarContactHull:definition.id==='ridge-reservoir'?models.ridgeContactHull:null,definition.id==='tidal-port'&&typeof world.physicalPracticeLand==='function'?()=>world.physicalPracticeLand():null);if(!practice&&settings.airControlMode==='keyboard')race.setKeyboardAir?.();models.paint(equipped,find);targetId=id;view='run';elapsed=bank=0;eventRead=0;dropped=0;driverEye='chase';driverLensChoice='normal';rearCheck=false;atvInspection=false;}
 function canDriverView(){return !disposed&&view==='run'&&Boolean(definition.driverView?.(race))}
 function switchDriverView(lensChoice='normal'){
  if(!canDriverView())return false;
  // Explicitly selecting a new forward view supersedes temporary rear
  // observation. Merely using the rear key still resumes the selected view.
  closeRearCheck();atvInspection=false;
  driverEye=driverEye==='chase'?'rider':'chase';
  if(driverEye==='rider')driverLensChoice=lensChoice;
  return true;
 }
 function canInspectATV(){return id==='tidal-port'&&canDriverView()&&inputVehicle()==='atv'&&driverEye==='rider';}
 function inspectATV(on){if(on!==true){atvInspection=false;return true;}if(!canInspectATV())return false;atvInspection=true;return true;}
 function rearHoldMode(){return definition.rearHold===true||!!definition.rearHoldFor?.(race);}
 function canRearCheck(){return !disposed&&view==='run'&&Boolean(definition.rearCheck?.(race))&&
  (definition.rearCheckSpeed?definition.rearCheckSpeed(race):rearCheckAvailable(race.v))}
 function toggleRearCheck(){if(rearHoldMode()||!canRearCheck())return false;rearCheck=!rearCheck;return true}
 function holdRearCheck(on){
  if(!rearHoldMode())return false;
  if(on!==true)return closeRearCheck();
  if(!canRearCheck())return false;rearCheck=true;return true;
 }
 function closeRearCheck(){const old=rearCheck;rearCheck=false;return old}
 function choose(i){
  if(!practice&&view==='run'&&(!definition.availableRouteChoice||definition.availableRouteChoice(race)))race.choose(i);
 }
 function releaseControl(action){if(!disposed){if(action===undefined){closeRearCheck();atvInspection=false;}steering.release(action);race?.releaseControl?.(action)}}
 function releaseHandoffSteering(action){
  // A distinct steering key, or its genuine release between fixed steps,
  // must also disarm Tide Port's own landing-direction latch. Only that
  // direction is released; pedals and the other direction stay untouched.
  if(!disposed&&(action==='left'||action==='right')){
   steering.release(action);
   if(id==='tidal-port'&&race?.stage==='land')race.releaseControl?.(action);
  }
 }
 function pause(){if(view==='run'){closeRearCheck();atvInspection=false;steering.release();race.clearAirBoostRequest?.();view='paused';world.rivalLens?.hide();bank=0;return true}return false}
 // A true unsupported practice fall already freezes the pickup. Expose
 // that unrecoverable state as a practice-only retry, not an official loss.
 function lessonTerminal(){return practice==='physical-ski'&&definition.skiControlLesson===true&&!!race?.skiLesson?.read().outcome||practice==='atv'&&definition.atvGateLesson===true&&!!race?.atvLesson?.read().outcome;}
 function practiceRetryReady(){return !disposed&&view==='paused'&&(practice==='physical-pickup'&&race.pickupFell===true||lessonTerminal())}
 function restartSkiControlPractice(equipped={},find=()=>null){
  if(disposed||view!=='paused'||practice!=='physical-ski'||definition.skiControlLesson!==true)return false;
  start(null,equipped,find);return true;
 }
 function restartATVGatePractice(equipped={},find=()=>null){
  if(disposed||view!=='paused'||practice!=='atv'||definition.atvGateLesson!==true)return false;
  start(null,equipped,find);return true;
 }
 function retryFailedPractice(equipped={},find=()=>null){
  if(!practiceRetryReady())return false;
  start(null,equipped,find);return true;
 }
 function resume(){if(view==='paused'&&!practiceRetryReady()){view='run';bank=0;return true}return false}
 function parkedTransferAttempt(){
  if(disposed||view!=='run'||!attemptToken)return null;
  const phase=race.stage;
  if(phase!=='air'&&phase!=='land')return null;
  const state=project(race);
  // Use precisely the real parked condition displayed by the map. Tide
  // Port's automatic land handoff does not expose a manual truck park.
  const ready=phase==='air'?state?.flight?.park:state?.truck?.park||state?.driving?.park||id==='tidal-port'&&state?.manualDock?.ready;
  return ready?attemptToken[phase]:null;
 }
 function marineItemAttempt(){
  // Each of these four maps has an independently proven real short-press
  // input. This only carries a physical key edge to the existing fixed step.
  if(!['tidal-port','white-reef-lagoon','ridge-reservoir','polar-lantern-bay'].includes(id)||
   disposed||view!=='run'||race.stage!=='sea'||!race.pursuit||!race.pursuit.charges||race.physicalRecovery?.contact)return null;
  // Polar has two genuine candidates. Never make its input latch depend
  // on the hidden real carrier's identity or HP. Its existing candidate,
  // identification, validity and outcome rules judge the same key press.
  if(id!=='polar-lantern-bay'&&race.pursuit.real.hp<=0)return null;
  return attemptToken?.sea??null;
 }
 function inputVehicle(){
  if(race?.stage==='air'||race?.stage==='apron')return 'flight';
  if(race?.stage==='land'||race?.stage==='dock')return id==='tidal-port'&&race.landVehicle==='trail_atv'?'atv':'pickup';
  if(race?.stage==='sea')return 'boat';
  return null;
 }
 function update(dt,input,takeParkedTransferTap,takeMarineTap,readFlightPointer,readLiveInput){
  if(view!=='run')return;
  const frame=Math.min(.12,Math.max(0,dt));dropped+=Math.max(0,dt-frame);elapsed+=frame;bank+=frame;
  const n=Math.min(15,Math.floor((bank+1e-9)/DT));bank=Math.max(0,bank-n*DT)
  const observe=world.observeVisual;
  // Exactly one real press at this attempt's physically parked vehicle.
  // Do not consume it on a render without a fixed step or keep it held
  // across multiple fixed steps packed into one slow render.
  const tap=Boolean(n&&takeParkedTransferTap&&parkedTransferAttempt()&&takeParkedTransferTap());
  if(tap){
   if(race.stage==='air')race.airInteract=false;
   else {
    if('landInteract' in race)race.landInteract=false;
    if('truckInteract' in race)race.truckInteract=false;
   }
  }
  const marine=Boolean(n&&takeMarineTap&&marineItemAttempt()&&takeMarineTap());
  if(marine)race.pursuit.heldJ=false; // New physical edge, not auto-repeat.
  let seat=inputVehicle();
  for(let i=0;i<n&&!race.done;i++){
   const now=inputVehicle();
   if(now!==seat){seat=now;if(readLiveInput)input=readLiveInput();}
   const first=i===0,m=marine&&first,b=tap&&first;
   const phase=race.stage,u=controls(m?{...input,jam:true}:b?{...input,interact:true}:input);
   // Only the map's actual airborne seat can sample input on each fixed step.
   if(flightPointerSeat()&&typeof readFlightPointer==='function')u.readFlightPointer=readFlightPointer;
   if(phase==='air'&&input.airControlMode==='keyboard')Object.assign(u,{airControlMode:'keyboard',
    airTurnScale:input.airTurnScale,airRollLeft:input.airRollLeft,airRollRight:input.airRollRight,airBoostHeld:input.airBoostHeld,airMousePrimary:input.airMousePrimary});
   race.step(steering.command(u));
   if(handoffChangesSeat(id,phase,race.stage))steering.arm(u);
   observe?.(race);
  }
  if(race.done)view=race.stage==='won'&&race.tagged===true?'won':'lost';
  else if(practice==='physical-pickup'&&race.pickupFell===true||lessonTerminal())pause();
  if(!canDriverView())driverEye='chase';
  if(!canInspectATV())atvInspection=false;
  if(rearCheck&&!canRearCheck())closeRearCheck();
 }
 function requestAirBoost(brake){
  return !disposed&&view==='run'&&race.stage==='air'&&race.queueAirBoost?.(brake)===true;
 }
 function flightPointerSeat(){return !disposed&&scenarioFlightPointerSeat(id,view,race,mouseFlightInput);}
 function airborneFlightSeat(){return !disposed&&scenarioFlightPointerSeat(id,view,race);}
 function draw(aspect,reduce=false,quality='standard',flightObservation=null,followRoll=false){
  if(disposed||view==='idle')return;
  cam.aspect=aspect;cam.near=defaultNear;const tick=reduce?0:elapsed;
  const viewArgs=[cam,race,view,tick,targetId,reduce,driverEye,driverLensChoice,rearCheck,flightPointerSeat()?flightObservation:null];
  // Only an active ATV glance adds a presentation argument. Other
  // scenario/flight renderer calls retain their existing signature.
  if(atvInspection&&canInspectATV())viewArgs.push(true);
  lastImage=models(...viewArgs);
  if(rearCheck&&definition.rearHoldFor?.(race)&&lastImage?.driverShot?.view!=='rear')closeRearCheck();
  // Add presentation roll only to the existing external camera; the cockpit
  // and the independent Shift view retain their own orientation.
  const airBody=race.fly??race.ridgePlane??race.reefPlane??race.polarPlane;
  if(followRoll&&!reduce&&driverEye==='chase'&&flightPointerSeat()&&airBody&&
     !flightObservation?.observing&&!flightObservation?.yaw&&!flightObservation?.pitch)cam.rotateZ(-airBody.bank*.43);
  world(cam,lastImage.player,race,tick,definition.sceneMode?.(mist,reduce)??mist,quality,reduce,lastImage);
  const p=race.pursuit;
  let f=p?.real;
  if(race.confirmed===false)f=null;
  else if(p?.alternate&&Math.abs(p.alternate.x-race.location.x)<Math.abs(p.real.x-race.location.x))f=p.alternate;
  slip.visible=Boolean(view==='run'&&race.stage==='sea'&&f&&p.tick<f.slowUntil&&!race.physicalRecovery?.contact);
  if(slip.visible){slip.position.set(f.x,.112,-f.s);slip.scale.setScalar(reduce?1:1+.04*Math.sin(p.tick*.08));}
  cinema?.update(quality,cam);
  const old=renderer.shadowMap.enabled;
  renderer.shadowMap.enabled=!!cinema||definition.shadows!==false&&renderer.domElement.width*renderer.domElement.height>485000;
  try{
   if(!world.drawOcean?.(renderer,cam,reduce))renderer.render(scene,cam);lastImage.mainDraws=renderer.info.render.calls;
   lastImage.rivalInset=world.rivalLens?.draw(renderer,{act:lastImage.rivalAct,allowed:!reduce&&view==='run'})??null;
  }finally{renderer.shadowMap.enabled=old}
 }
 function drain(){const all=race.events.slice(eventRead);eventRead=race.events.length;return all}
 function dispose(){if(disposed)return;disposed=true;race.free();race=null;lastImage=null;world.rivalLens?.hide();world.disposeOcean?.();release(scene);cinema?.dispose();renderer.renderLists.dispose();view='released'}
 function modelState(){
  if(disposed)return null;
  const limit=allowedLimit?.(race)??LIMIT;
  return {id,...(practice?{practice}:{}),view,t:race.t,left:Math.max(0,limit-race.t),limit,v:race.v,phase:race.stage,s:race.s,passes:race.passes,strikes:race.strikes,
   land:race.land,sea:race.sea,preferLand:race.preferLand,preferSea:race.preferSea,hit:race.hit?.id||null,location:race.location,dropped,
   ...project(race),handoffSteerHeld:view==='run'&&(race.stage==='land'||race.stage==='sea')?steering.read():0,...(definition.driverView?{driverEye,driverViewAvailable:canDriverView()}:null),
   ...(id==='tidal-port'&&inputVehicle()==='atv'?{atvInspection:{available:canInspectATV(),active:atvInspection&&canInspectATV()}}:null),
   ...(definition.rearCheck?{rearCheck:{active:rearCheck,available:canRearCheck()}}:null)}
 }
 function result(){
  if(practice||!race.done)return null;
  const won=race.stage==='won'&&race.tagged===true,limit=allowedLimit?.(race)??LIMIT;
  const reason=won?'sea-recovery':failure?.(race)??(race.t+1e-7>=limit?timeout:missed);
  return {outcome:won?'won':'lost',reason,timeMs:Math.round(race.t*1000),
   ...(won?{locationId:locate(race)}:{})}
 }
 return {id,start,choose,releaseControl,releaseHandoffSteering,flightPointerSeat,airborneFlightSeat,requestAirBoost,inputVehicle,pause,resume,practiceRetryReady,retryFailedPractice,restartSkiControlPractice,restartATVGatePractice,update,draw,drain,dispose,modelState,result,version,definition,parkedTransferAttempt,marineItemAttempt,canDriverView,switchDriverView,canInspectATV,inspectATV,canRearCheck,rearHoldMode,toggleRearCheck,holdRearCheck,closeRearCheck,toggleFog:()=>mist=!mist,setFog:on=>mist=on===true,fog:()=>mist,
  suggested:mode=>pilot(race,mode),
  debug:()=>({...race.snapshot(),...modelState(),dimensions:[renderer.domElement.width,renderer.domElement.height],engine:version,paint:models.paintState(),cargo:lastImage?.cargo??null,physicalRivalDraw:lastImage?.physicalRivalDraw??null,tidalWreckVisual:lastImage?.wreck??null,motion:lastImage?.motion??null,atvMount:lastImage?.atvMount??null,quad:lastImage?.quad??false,mounted:lastImage?.seat??false,...(definition.driverView?{driverShot:lastImage?.driverShot??null}:null),relief:world.relief?.(),cinematic:cinema?.stats()??null,ocean:world.oceanAudit?.()??null,interceptView:world.interceptView?.()??null,...(world.ridgeWake?{ridgeWake:world.ridgeWake()}:null),...(definition.rearCheck&&lastImage?{rearCamera:{eye:cam.position.toArray(),forward:cam.getWorldDirection(new T.Vector3()).toArray(),near:cam.near,fov:cam.fov}}:null),rivalTurn:lastImage?.rivalTurn??0,rivalAct:lastImage?.rivalAct??null,rivalInset:lastImage?.rivalInset??null,draws:lastImage?.mainDraws??renderer.info.render.calls})}
}
