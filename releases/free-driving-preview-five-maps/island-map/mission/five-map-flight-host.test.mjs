import {test} from 'node:test';
import {strict as A} from 'node:assert';
import {readFileSync} from 'node:fs';
import {bindFlightPointer,createFlightPointerRoute,hasScenarioFlightPointer} from './game-flight-pointer.mjs';
import {IslandsFreeAirMission,islandAirGate} from './islands-free-air-mission.mjs';
import {createWorldAirControl,signedAngle} from './islands-free-air-controls.mjs';
import {createDrivableGroundRegistry} from './drivable-ground-registry.mjs';
import {nearestIsland} from './rules.mjs';
import {nodes,roads} from '../routes.js';
import {TICK,atApron,transferClock} from './transfer.mjs';
const src=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const land=readFileSync(new URL('../land.js',import.meta.url),'utf8');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);A.ok(i>=0&&j>i,a);return s.slice(i,j);};
const terrain=Function('nodes','roads',slice(land,'const {sin,cos,abs,hypot,max,min,floor,PI}=Math','const gray=').replace(/^export /gm,'')+'\nreturn terrain')(nodes,roads);
const start=()=>{const roadWorld=createDrivableGroundRegistry({terrainAt:terrain});roadWorld.seal();
 const m=new IslandsFreeAirMission({terrain,roadWorld});m.go();return m;};
const point=nearestIsland({x:470,z:462}),[x,z]=nodes[point];
const near={x:x+.28,y:19,z:z+36,h:Math.PI,speed:5.6};

test('Normal host has one pointer instance and each real phase declares its own eligible seat; menus, pause, practice and ground refuse',()=>{
 A.equal((src.match(/bindFlightPointer\(/g)||[]).length,1);
 const code=slice(src,'function islandsFlightSeat(){',"stageCanvas.addEventListener('pointerdown'");
 const current=start();
 const browser=Function('officialMission','bindFlightPointer','hasScenarioFlightPointer','transfer',`
  const mission=officialMission,win={addEventListener(){},setTimeout(){return 1},clearTimeout(){}},stageCanvas={addEventListener(){},focus(){document.activeElement=this}};
  const window=win;
  const SCENARIO_AIR_BOOT=Symbol('only trusted scenario boot');
  let mapLoading=false,scenarioFlightLaunchLease=null,flightPointer=null,liveMap=null,practice=null,run={},assistOpened=false;
  let inputReady=true,contextLost=false,exits=0,captures=0;
  const on=new Map;const document={hidden:false,hasFocus:()=>true,body:{dataset:{stage:'air'}},pointerLockElement:null,activeElement:stageCanvas,
   addEventListener(n,f){const a=on.get(n)||[];a.push(f);on.set(n,a)}};
  stageCanvas.requestPointerLock=()=>{captures++};
  document.exitPointerLock=()=>{exits++;document.pointerLockElement=null;fire('pointerlockchange')};
  const event=(n,props)=>{for(const f of on.get(n)||[])f(props)};
  const fire=(n,props={})=>event(n,props);
  const els=new Map(),$=id=>{if(!els.has(id))els.set(id,{hidden:id!=='hud',addEventListener(){}});return els.get(id)};
  const assist={open:()=>assistOpened};
  `+code+`
  return {flightPointer,doc:document,allow:eligibleFlightSeat,show:visibleFlightSeat,capture:()=>captures,exit:()=>exits,
   setStage(s){mission.stage=s;document.body.dataset.stage=s},menu(v){assistOpened=v;$('cover').hidden=!v},
   practice(v){practice=v},loading(v){mapLoading=v;scenarioFlightLaunchLease=v?SCENARIO_AIR_BOOT:null;},
   scenario(id,seat){liveMap=id?{flightPointerSeat:()=>seat}:null;document.body.dataset.activeMap=id;},
   markLock(){document.pointerLockElement=stageCanvas;fire('pointerlockchange',{timeStamp:10})},
   event,els};
 `)(current,bindFlightPointer,hasScenarioFlightPointer,transferClock());
 const api=browser.flightPointer;
 A.equal(browser.allow(),true);A.equal(browser.show(),true);
 A.equal(api.launch({isTrusted:true}),true);A.equal(browser.capture(),1);browser.markLock();
 A.equal(api.held(),true);
 browser.setStage('paused');api.sync();A.equal(browser.exit(),1);A.equal(api.held(),false);A.equal(browser.show(),false);
 browser.setStage('air');api.sync();A.equal(browser.capture(),1);A.equal(browser.show(),true);A.equal(api.held(),false);
 browser.practice({});api.sync();A.equal(api.launch({isTrusted:true}),false);browser.practice(null);
 browser.menu(true);api.sync();A.equal(api.launch({isTrusted:true}),false);browser.menu(false);
 browser.loading(true);A.equal(browser.show(),false);A.equal(api.launch({isTrusted:true}),true);browser.markLock();
 A.equal(api.held(),false);A.equal(api.readTick(),null);
 browser.scenario('white-reef-lagoon',true);browser.loading(false);api.sync();A.equal(api.held(),true);
 browser.scenario('white-reef-lagoon',false);api.sync();A.equal(browser.exit(),2);A.equal(api.readTick(),null);
 browser.scenario('tidal-port',true);api.sync();A.equal(browser.capture(),2);A.equal(api.held(),false);
 browser.scenario('tidal-port',false);
 for(const id of ['ridge-reservoir','polar-lantern-bay','tidal-port','white-reef-lagoon']){
  browser.scenario(id,true);A.equal(browser.show(),true,id);
  browser.scenario(id,false);A.equal(browser.show(),false,id);
 }
});

test('Original map uses its actual 60 Hz world right, not the other four maps negative-Z adapter',()=>{
 const a=start(),b=start(),c=start();
 for(const m of [a,b,c]){m.flightReturn={island:point,mode:'third-loop'};m.flight=createWorldAirControl({...near,y:32,speed:7.3},m.freeAirSpace);}
 const route=createFlightPointerRoute();route.setCapture(true);let reads=0;
 for(let i=0;i<27;i++){
  if(i<12)route.motion({dx:7,dy:-5,trusted:true});
  a.step(TICK,{gas:true,readFlightPointer:dt=>{A.equal(dt,TICK);reads++;return route.tick(dt);}});
  b.step(TICK,{gas:true});c.step(TICK,{gas:true,right:true});
 }
 const av=a.flight.read(),bv=b.flight.read(),cv=c.flight.read();
 A.equal(reads,27);A.ok(signedAngle(av.h,bv.h)<-.07);
 A.equal(Math.sign(signedAngle(av.h,bv.h)),Math.sign(signedAngle(cv.h,bv.h)));
 A.equal(Math.sign(av.x-bv.x),Math.sign(cv.x-bv.x));A.ok(av.y>bv.y+.4&&av.pitch>bv.pitch);
 A.equal(av.speed,bv.speed);A.equal(a.stage,'air');
 A.equal(a.player.p.x,av.x);A.equal(a.player.p.y,av.y);A.equal(a.player.heading,av.h);
});

test('Actual original runway handoff calls the same release immediately; invalid approaches still cannot trigger it',()=>{
 const extracted=slice(src,'function simulate(dt){',"addEventListener('keydown',e=>{");
 const pureSeat=slice(src,'function islandsFlightSeat(){','function eligibleFlightSeat()');
 const no={active:()=>false};
 for(const [diff,expected] of [[{},true],[{x:x+8.5},false],[{y:29},false],[{h:0},false],[{speed:9},false]]){
  const mission=start();mission.flightReturn={island:point,mode:'third-loop'};
  mission.flight=createWorldAirControl({...near,...diff},mission.freeAirSpace);
  A.equal(islandAirGate(mission.flight.read(),point).ready,expected);
  const route=createFlightPointerRoute();route.setCapture(true);route.motion({dx:7,dy:-6,trusted:true});
  let reads=0,releases=0,motion=true;
  const flightPointer={held:()=>motion,readTick:dt=>{reads++;return route.tick(dt)},
   release:()=>{releases++;motion=false;route.setCapture(false)}};
  const deps={mission,officialMission:mission,liveMap:null,mapLoading:false,practice:null,run:{},transfer:{active:false},TICK,
   controls:()=>({brake:true,interact:true}),flightPointer,flightTap:no,dockTap:no,restartTap:no,marineTap:no,interactHeld:false};
  const simulate=Function(...Object.keys(deps),pureSeat+extracted+'\nreturn simulate;')(...Object.values(deps));
  simulate(TICK);
  A.equal(reads,1);A.equal(releases,expected?1:0);A.equal(mission.stage,expected?'landing':'air');
  if(expected){
   A.deepEqual(route.tick(),{mouseSteer:0,mouseLift:0});A.deepEqual(route.view(),{yaw:0,pitch:0});
   for(let i=0;i<660;i++)mission.step(TICK,{});
   A.ok(atApron(mission));A.equal(mission.stage,'landing');A.equal(reads,1);
  }
 }
});
