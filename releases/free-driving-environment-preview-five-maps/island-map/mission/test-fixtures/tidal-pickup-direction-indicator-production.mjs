import * as T from 'three';
import A from 'node:assert/strict';
import {tidal as map} from './island-map/mission/tidal/map.mjs';
import {makeScenario} from './island-map/mission/maps/session.mjs';
import {flightAdvice} from './island-map/mission/tidal/flight-world.mjs';
import {DT,V,axis,width} from './island-map/mission/tidal/routes.mjs';
import {ATV_DOCK} from './island-map/mission/tidal/atv-dock-feedback.mjs';
import {trialSolids,SLOT_X,SLOT_WIDTH,GATE_S,ATV,PICKUP} from './island-map/mission/tidal/atv-course.mjs';
import {createHash} from 'node:crypto';
globalThis.self=globalThis;
globalThis.ProgressEvent??=class ProgressEvent extends Event {};
const elem=()=>({children:[],hidden:false,dataset:{},style:{setProperty(){}},attrs:{},
 hasAttribute(k){return Object.hasOwn(this.attrs,k)},removeAttribute(k){delete this.attrs[k]},setAttribute(k,v){this.attrs[k]=String(v);},
 getAttribute(k){return this.attrs[k]},append(...x){this.children.push(...x);},appendChild(x){this.children.push(x);return x;},
 addEventListener(){},classList:{toggle(){}},replaceChildren(...x){this.children=x;}});
const El=new Map(),realElements=new Map();
const keep=(m,id)=>m.get(id)??(m.set(id,elem()),m.get(id));
const canvas={createElement(tag){
 A.equal(tag,'canvas');const c={};c.getContext=()=>new Proxy({},{
 get(o,k){return o[k]??((...args)=>{if(k==='clearRect')c.actualTexts=[];if(k==='fillText'){c.actualTexts??=[];c.actualTexts.push({text:String(args[0]),x:args[1],y:args[2],font:o.font??null,color:o.fillStyle??null});}if(k==='createLinearGradient'||k==='createRadialGradient')return {addColorStop(){}};if(k==='measureText')return {width:24}})},
 set(o,k,v){o[k]=v;return true}
 });return c;
}};
globalThis.document={...canvas,getElementById(id){return keep(realElements,id)}};
T.ImageLoader.prototype.load=function(url,onLoad){const image={width:1,height:1};queueMicrotask(()=>onLoad?.(image));return image};
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
/* Test-only player keyboard plan for the real normal game; no game changes,
   no clock manipulation, teleport, new checkpoint, score or target writes. */
const c=(u,a,b)=>Math.max(a,Math.min(b,u)),smooth=x=>{const t=c(x,0,1);return t*t*(3-2*t);};
const arch=(s,a,b,c,d)=>smooth((s-a)/(b-a))*smooth((d-s)/(d-c));
const bank=s=>38*arch(s,30,88,162,219)+8*arch(s,97,121,130,155);
const ocean=s=>54*arch(s,281,345,391,461)+6*arch(s,348,365,370,390);
const lock=s=>-10*arch(s,281,320,417,461);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const approach=(want,yaw,db)=>{const delta=angle(want-yaw);return {left:delta>db,right:delta<-db};};
export function makePlayerPlan(){
 let oceanChoice, served1=false, served2=false, boosted=false;
 return (a)=>{
  if(a.stage==='air'){
   const {x,y,z,yaw}=a.location, f=a.flight, v=a.v;
   if(f?.park)return {interact:true};
   if(f?.ground){
    const remain=z-11.25,stop=v*v/41;
    const forward=remain>Math.max(0.78,stop+0.50),limit=remain>11.0?11:remain>4?5.4:2.1;
    const turn=approach(Math.atan2(x,Math.max(8,remain)),yaw,.023);
    return {...turn,gas:forward&&v<limit,brake:!forward&&v>.02};
   }
   const ideal=z>123?15+.43*(z-123): z>82? 4+.268*(z-82): z>59? 1.83+.094*(z-59):1.22;
   const turn=approach(Math.atan2(x,Math.max(18,z>102?z-87:17)),yaw,.018);
   const aimSpeed=z>96?29:z>83?21.5:15.2;
   const down=y>ideal+(y<4.7?.15:.42)&&
    (y<4.9?f.vertical>-4.05:y-Math.max(0,-f.vertical)**2/60>ideal+.08);
   const boost=!boosted&&z>230&&z<263&&v>21&&f?.boost?.phase!=='cooldown';
   if(boost)boosted=true;
   return {...turn,gas:v<aimSpeed-.2,brake:z<96&&v>aimSpeed+1.6,down,boost};
  }
  if(a.stage==='apron'||a.stage==='dock')return {};
  if(a.stage==='land'){
   const z=a.s,cap=z>231?Math.max(1.4,Math.min(11.8,(238.2-z)*.93)):11.85, x=a.location.x;
   const st=Math.min(239,z+Math.max(3.9,a.v*1.16));
   const turn=approach(Math.atan2(x-bank(st),Math.max(.8,st-z)),a.location.yaw,.032);
   return {...turn,gas:a.v<cap,brake:a.v>cap+.45};
  }
  if(a.stage==='sea'){
   const s=a.s,x=a.location.x,p=a.pursuit;
   if(oceanChoice===undefined)oceanChoice=!(a.permit||a.t<37.1);
   if(a.sea)oceanChoice=a.sea==='ocean';
   const st=Math.min(499,s+Math.max(5,a.v*.95));
   let goal=oceanChoice?ocean(st):lock(st);
   if(!oceanChoice&&st>345&&st<406)goal-=3.5*smooth((st-345)/13)*smooth((407-st)/16);
   if(s>430&&p)goal=s>447?x+p.side:goal+(x+p.side-goal)*smooth((s-430)/17);
   const turn=approach(Math.atan2(x-goal,Math.max(4,st-s)),a.location.yaw,.031);
   const jam=!!(p&&p.charges>0&&p.gap<=29.8&&Math.abs(p.side)<=8.7&&p.next<=0&&
    (p.charges===2&&!served1||p.charges===1&&!served2));
   if(jam){if(p.charges===2)served1=true;else served2=true;}
   const cap=p&&p.ready&&p.gap<6.6?10.5:(!oceanChoice&&s>339&&s<408?14.5:oceanChoice&&s>286&&s<332?15:19);
   return {...turn,gas:a.v<cap,brake:a.v>cap+1.4,jam};
  }
  return {};
 };
}

import {airBeacons} from './island-map/mission/tidal/flight-world.mjs';
import {createProgress} from './island-map/mission/hub/progress.js';
const route=(s,id)=>axis(id,s);
const ease=smooth;
function flightInput(a,u,permission){
 if(!permission||a.location.z<88||a.flight.ground)return u;
 const q=airBeacons[a.flight.index];if(!q)return u;
 const {x,y,z,yaw}=a.location,gap=z-q.z;
 const e=angle(-Math.atan2(q.x-x,Math.max(11,gap))-yaw),aim=q.y-.63;
 return {...u,left:e>.021,right:e<-.021,down:y>aim+.30&&(a.flight.vertical>-11||y-Math.max(0,-a.flight.vertical)**2/60>aim+.12),up:y<aim-.48&&(a.flight.vertical<6||y+Math.max(0,a.flight.vertical)**2/60<aim-.2)};
}

import {tideWingMayContact,RUNWAY} from './island-map/mission/tidal/flight-world.mjs';
const out={},renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
let r,scene,models;class Actual extends map.Race{constructor(...args){super(...args);r=this;}}
let game=await makeScenario(renderer,{...map,Race:Actual,assemble:async(s,opt)=>{scene=s;models=await map.assemble(s,opt);return models;}});

import {createBindings} from './island-map/mission/hub/keybinds.mjs';
import {createVehicleBindings} from './island-map/mission/hub/vehicle-bindings.mjs';
const global=createBindings({storage:null});
const keys=createVehicleBindings(global,{storage:null}),physical=new Set();
function actionInput(seat){
 return Object.fromEntries(['gas','brake','left','right','up','down'].map(k=>[k,physical.has(keys.code(seat,k))]));
}
function setPhysical(seat,u){
 physical.clear();for(const k of ['gas','brake','left','right','up','down'])if(u[k])physical.add(keys.code(seat,k));
}
function actualStart(car,stale={},rebind=false,rigid=false){
 const prog=createProgress({storage:null,requireHunt:true,random:()=>.34}),hunt=prog.beginHunt({id:'actual-controls'});A(hunt.ok);
 keys.reset('atv');if(rebind){const v=keys.bind('atv','right',{code:'KeyO',key:'o'});A.equal(v.ok,true);}
 game.start(hunt.targetId,{},()=>null,{landVehicle:car,airControlMode:'keyboard',physicalFinish:false,formalRapierPickup:rigid});game.choose(1);
 const plan=makePlayerPlan(),trace=[];let u={},boostUntil=-1,n=0;
 const advance=input=>{const row=Object.fromEntries(['gas','brake','left','right','up','down','interact','airBoostHeld'].filter(k=>input[k]).map(k=>[k,true]));const last=trace.at(-1);if(last&&JSON.stringify(last.input)===JSON.stringify(row))last.steps++;else trace.push({input:row,steps:1});game.update(DT,input);};
 for(;n<2100&&r.stage==='air'&&!r.done;n++){
  if(n%12===0){const a={stage:r.stage,s:r.s,v:r.v,location:r.location,permit:r.permit,sea:r.sea,t:r.t,flight:r.flightRead(),pursuit:r.pursuitRead()};u=flightInput(a,plan(a),true);if(u.boost)boostUntil=n+52;}
  advance({...u,airControlMode:'keyboard',airBoostHeld:n<boostUntil,airTurnScale:1});
 }
 A.equal(r.stage,'apron');A.equal(r.fly.ground,true);A(r.parkedAir);
 // Physically held canonical keys through the actual landing animation.
 setPhysical('flight',stale);
 while(r.stage==='apron'&&!r.done)advance({...actionInput('flight'),airControlMode:'keyboard',airTurnScale:1});
 A.equal(r.stage,'land');A.equal(r.passes,3);
 const seat=game.inputVehicle();A.equal(seat,car===ATV?'atv':'pickup');
 const enter={t:r.t,landed:true,passes:r.passes,actualPark:r.parkedAir,seat,landingHeld:r.landingHeld,bindings:{right:keys.code(seat,'right'),left:keys.code(seat,'left')}};
 return {prog,seat,enter,hunt,trace};
}
function moment(){
 return {t:r.t,s:r.s,x:r.location.x,z:r.location.z,y:r.location.y,yaw:r.location.yaw,v:r.v,turn:r.atv?.turn??r.truck?.steer,
  drive:r.atv?.drive??null,reversing:r.atv?.reversing??r.truck?.reverse,edge:r.atv?.edge??r.truck?.edge,hit:r.hit?.id??null,strikes:r.strikes,planar:r.atv?.planarSpeed??null,support:r.atv?.support?.map(x=>x.ground)??null};
}


const cases=[];
const cfgState=()=>({signed:r.v,planar:r.pickupPose?.planar??Math.abs(r.truck?.v),hit:r.hit?.id??null,ground:r.pickupPose?.groundCount??null,loc:{...r.location},heading:r.truck?.yaw,steer:r.truck?.steer});
function probe(label,lens='normal'){
 game.draw(lens==='narrow'?.8:16/9,false,'low');const sc=out.scene,cam=out.camera;sc.updateMatrixWorld(true);
 const truck=sc.children.find(o=>o.getObjectByName('door_driver_hinge'));A(truck&&truck.visible);
 const parts=[];truck.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.material?.map?.isCanvasTexture&&o.position.distanceTo(new T.Vector3(-.342,1.501,-.967))<.000001)parts.push(o)});
 A.equal(parts.length,1);const display=parts[0],tex=display.material.map,mesh=[];A(display.visible);sc.traverseVisible(o=>{if(o.isMesh&&!o.material?.transparent||o===display)mesh.push(o)});
 // The old speed/units and chosen upper direction region on the exact
 // original display; actual scene visibility rays, not a virtual panel.
 function survey(xs,ys){
  let visible=0,screen=0;const points=[];
  for(const x of xs)for(const y of ys){
   const world=display.localToWorld(new T.Vector3(x,y,0)),ndc=world.clone().project(cam),inside=ndc.toArray().every(q=>Math.abs(q)<=1);if(inside)screen++;
   const delta=world.clone().sub(cam.position),dist=delta.length(),hit=inside?new T.Raycaster(cam.position,delta.normalize(),cam.near,dist+.00001).intersectObjects(mesh,false)[0]:null;
   const seen=hit?.object===display&&Math.abs(hit.distance-dist)<.00002;if(seen)visible++;
   points.push({local:[x,y],ndc:ndc.toArray(),seen});
  }return {screen,visible,points}
 }
 const shown=game.debug().driverShot,a=cfgState(),state=game.modelState();A.equal(shown.view,'cab');
 return {label,lens,...a,time:state.t,view:state.view,gameKmh:a.planar*3.6,round:Math.round(a.planar*3.6),hudReverse:state.reversing,
  cab:shown.cab,drawnText:tex.image.actualTexts.map(x=>({...x})),numberRegion:survey([-.036,0,.036],[-.034,0,.034]),upperRegion:survey([-.020,0,.020],[.040,.047,.054]),
  displayTransform:display.matrixWorld.toArray(),camera:{eye:cam.position.toArray(),dir:cam.getWorldDirection(new T.Vector3()).toArray(),fov:cam.fov,aspect:cam.aspect}};
}
function exercise({name,seat='pickup',entry,trace,rigid,rebound,progress}){
 A(game.switchDriverView('normal'));const samples=[],hash=createHash('sha256');let last={};
 function step(u){
  for(const k of ['gas','brake','left','right'])if(last[k]&&!u[k])game.releaseControl(k);
  setPhysical(seat,u);game.update(DT,actionInput(seat));last=u;A.equal(r.stage,'land');A.equal(game.modelState().view,'run');
  hash.update(JSON.stringify([r.t,r.location,r.v,r.truck,r.pickupPose,r.events,r.hit])+'\n');
 }
 function read(label,lens='normal'){samples.push(probe(label,lens))}
 function until(u,ok,limit=600){for(let i=0;i<limit;i++){step(u);if(ok(cfgState()))return;}throw Error('actual normal driving response not reached '+name+' '+JSON.stringify(cfgState()));}
 read('fresh-stopped');
 until({gas:true},a=>a.signed>.5&&Math.round(a.planar*3.6)===4);read('forward-4');
 until({gas:true},a=>a.signed>2.2);
 until({brake:true},a=>a.planar<.025);read('service-stopped');
 for(let i=0;i<5;i++)step({});read('neutral-stationary');
 until({brake:true},a=>a.signed<-.05&&a.planar>.05&&Math.round(a.planar*3.6)===0);read('real-reverse-rounded-zero');
 until({brake:true},a=>a.signed<-.5&&Math.round(a.planar*3.6)===4);read('reverse-4');
 A(game.switchDriverView('normal'));A(game.switchDriverView('wide'));read('reverse-wide','wide');read('reverse-narrow','narrow');
 for(let i=0;i<5;i++)step({});read('released-reverse-coast','wide');
 const freeze=cfgState(),time=r.t;game.releaseControl();last={};A(game.pause());read('paused-reverse','wide');
 game.update(.10,{gas:true});A.deepEqual(cfgState(),freeze);A.equal(r.t,time);A(game.resume());read('continued-reverse','wide');
 until({gas:true},a=>a.signed>=-.05&&Math.round(a.planar*3.6)===0);read('reverse-ended-rounded-zero','wide');
 until({gas:true},a=>a.signed>.5&&Math.round(a.planar*3.6)===4);read('forward-again-4','wide');
 until({brake:true},a=>a.planar<.025);for(let i=0;i<5;i++)step({});read('final-stopped','wide');
 for(let i=0;i<5;i++)step({});A.equal(game.result(),null);
 cases.push({name,rigid,rebound,entry,trace,samples,actualPhysicsHash:hash.digest('hex'),balance:progress?.getState().balance??0,nonterminal:game.result()===null});
}
for(const rigid of [false,true]){
 keys.reset('pickup');if(rigid)A(keys.bind('pickup','brake',{code:'KeyY',key:'y'}).ok);
 const q=actualStart(PICKUP,{},false,rigid);
 exercise({name:rigid?'actual-formal-rigid':'actual-formal-default',rigid,rebound:rigid,entry:q.enter,trace:q.trace,progress:q.prog});
}
game.dispose();const base=map.physicalPickupPractice();
class ActualPractice extends base.Race{static physicalPickupPracticeClass(){const C=super.physicalPickupPracticeClass();return class extends C{constructor(...args){super(...args);r=this}}}}
game=await makeScenario(renderer,{...base,Race:ActualPractice});keys.reset('pickup');game.start(null);
exercise({name:'actual-unscored-rigid-practice',rigid:true,rebound:false,entry:{actualPractice:true,phase:r.stage},trace:null,progress:null});
game.dispose();console.log(JSON.stringify(cases));
