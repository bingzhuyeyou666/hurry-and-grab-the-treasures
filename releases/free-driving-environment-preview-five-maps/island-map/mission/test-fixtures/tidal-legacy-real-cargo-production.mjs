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
 get(o,k){return o[k]??((...args)=>{if(k==='fillText')c.drawnText=String(args[0]);if(k==='createLinearGradient'||k==='createRadialGradient')return {addColorStop(){}};if(k==='measureText')return {width:24}})},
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

const out={};const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
let r,configCurrent,stageLife=[];
class Actual extends map.Race{constructor(...a){super(...a);r=this;}}
const game=await makeScenario(renderer,{...map,Race:Actual});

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
function goal(s,case0){
 if(case0.bank)return axis('bank',s);
 // Test-only physical route choice: use actual road center, actual cargo
 // obstruction, actual narrow opening and separately marked pickup bypass.
 let off=-1.21*arch(s,65,85,case0.bypass?109:131,case0.bypass?120:141);
 off+=1.17*arch(s,case0.bypass?111:130,case0.bypass?121:144,162,178);
 return axis('yard',s)+off;
}
const sNear=s=>s>80&&s<133;
function landInput(a,case0){
 const look=(case0.bank?c(3.2+Math.abs(a.v)*.50,3.2,9.6):case0.atv&&sNear(a.s)?c(2.7+Math.abs(a.v)*.17,2.7,4.0):c(2.05+Math.abs(a.v)*.41,2.1,7.4)),s=a.s,at=s+look;
 const target=goal(at,case0),desired=Math.atan2(a.location.x-target,look),err=angle(desired-a.location.yaw);
 const steady=(s>117&&s<132);
 const aligned=Math.abs(a.location.x-SLOT_X)<.054&&Math.abs(a.location.yaw)<.030;
 const pace=case0.bank?(s>95&&s<140?10.1:s>28&&s<88?11.0:s>160&&s<222?11.0:12.45):s<39?12.5:s<76?10.65:s<111?12.45:s<117?9.5:s<132?(aligned?10.1:6.35):s<143?10.35:12.45;
 const remaining=ATV_DOCK.first-s-.45,cap=remaining>2?Math.min(pace,Math.sqrt(2**2+17*remaining)):1.96;
 const steer=err-.26*(r.atv?.turn??r.truck?.steer??0);
 return {gas:a.v<cap-.13,brake:a.v>cap+.14,left:steer>(steady?.005:.014),right:steer<-(steady?.005:.014)};
}


const actualCargo=[];
function surveyCargo(tag){
 game.draw(16/9,false,'low');out.scene.updateMatrixWorld(true);out.camera.updateMatrixWorld(true);
 const boats=[],prizes=[];for(const o of out.scene.children){if(!o.visible)continue;if(o.getObjectByName('cargo_anchor')&&o.getObjectByName('seat_driver'))boats.push(o);if(o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver'))prizes.push(o);}
 const p=r.collisionRecoveryRead()??r.rival();const boat=boats.sort((a,b)=>Math.hypot(a.position.x-p.x,a.position.z+p.s)-Math.hypot(b.position.x-p.x,b.position.z+p.s))[0],cargo=prizes[0];A(boat&&cargo&&prizes.length===1,JSON.stringify([boats.map(o=>o.name),prizes.map(o=>o.name)]));
 const delta=Math.hypot(boat.position.x-p.x,boat.position.z+p.s);A(delta<1e-6,'actual opponent hull is visible at the true world pose');
 const carrier=boat.getObjectByName('Stock stern / actual supported cargo tray');
 const anchor=boat.getObjectByName('cargo_anchor').getWorldPosition(new T.Vector3()),local=boat.worldToLocal(cargo.position.clone());
 const hull=[],cargoMeshes=[],all=[];boat.traverseVisible(m=>{if(m.isMesh)hull.push(m)});cargo.traverseVisible(m=>{if(m.isMesh)cargoMeshes.push(m)});out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
 const b=new T.Box3().setFromObject(cargo,true), ray=new T.Raycaster(),q=new T.Vector3();
 const inv=boat.matrixWorld.clone().invert(),points=[];
 for(const m of cargoMeshes){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){q.copy(m.getVertexPosition(i,new T.Vector3())).applyMatrix4(m.matrixWorld).applyMatrix4(inv);points.push(q.clone())}}
 const low=Math.min(...points.map(q=>q.y));const bottom=points.filter(q=>q.y<=low+.024);
 const RAY=new T.Vector3(0,-1,0).applyQuaternion(boat.quaternion),m=boat.matrixWorld;
 const gaps=[];for(const q of bottom){
  const o=new T.Vector3(q.x,3,q.z).applyMatrix4(m);ray.set(o,RAY);ray.near=0;ray.far=5;
  const h=ray.intersectObjects(hull,false)[0];if(h)gaps.push((q.y-h.point.clone().applyMatrix4(inv).y)*boat.scale.x);
 }
 const seen=[];let full=0,projected=0,visible=0;
 const o=out.camera.position;
 for(const mesh of cargoMeshes){const g=mesh.geometry,a=g.attributes.position,ix=g.index,n=ix?.count??a.count,step=Math.max(3,Math.ceil(n/120/3)*3);for(let k=0;k+2<n;k+=step){
  full++;const p=new T.Vector3();for(let j=0;j<3;j++)p.add(mesh.getVertexPosition(ix?ix.getX(k+j):k+j,new T.Vector3()));p.multiplyScalar(1/3).applyMatrix4(mesh.matrixWorld);
  const ndc=p.clone().project(out.camera);if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1)continue;projected++;
  const dir=p.clone().sub(o);ray.set(o,dir.clone().normalize());ray.near=out.camera.near;ray.far=dir.length()-.0002;
  const h=ray.intersectObjects(all,false).find(h=>{const ma=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return ma?.opacity>.5||!ma?.transparent});
  if(!h)visible++;
 }}
 actualCargo.push({tag,actualOpponentDelta:delta,carrierVisible:!!carrier?.visible,meshuuid:cargo.uuid,t:r.t,s:r.s,relativePosition:local.toArray(),parentScale:cargo.scale.toArray(),boat:boat.position.toArray(),cargo:cargo.position.toArray(),anchor:anchor.toArray(),boatQ:boat.quaternion.toArray(),gapMin:Math.min(...gaps),gapMax:Math.max(...gaps),bottomSamples:bottom.length,cam:out.camera.position.toArray(),visibility:{full,projected,visible}});
}
const CONFIGS=JSON.parse(process.env.VARIANTS||'[{}]');
for(const config of CONFIGS) {
 configCurrent=config;stageLife=[];actualCargo.length=0;let startedCargo=false,nearCargo=false,contactCargo=false;
 const store=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===config.target);A(store);const hunt=store.beginHunt({id:config.name||'route-test'});
 const permission=config.permission!==false,physicalFinish=config.physical!==false;
 game.start(hunt.targetId,{},()=>null,{landVehicle:config.atv?ATV:PICKUP,airControlMode:'keyboard',airTurnScale:1.35,physicalFinish,formalRapierPickup:!config.atv&&config.rigid!==false,formalRapierSki:config.rigidSki===true,tidalManualDock:config.manual===true,formalATVConnected:config.connected===true,tidalAssisted:config.assist===true});
 game.choose(config.bank?2:1);
 const plan=makePlayerPlan();let prev='',u={},last={},modeSelected=0,boostUntil=-1,waterStart=null,routeChanges=[],lastRoute='',samples=[],poses=[],phaseSteps=0,lastHit=null,recordedScene=false;
 let explorationPhase='release',explorationAt=0,exploration=[],landRead=[],landHits=[],landWasHit=null,minSupport=4,maxGap=0,minGap=1,offReference=0,dockRead=null;let lastStation=0;const hash=createHash('sha256');
 const get=()=>({stage:r.stage,s:r.s,v:r.v,location:r.location,permit:r.permit,sea:r.sea,t:r.t,flight:r.stage==='air'?r.flightRead():null,pursuit:r.pursuitRead()});
 const events=[];
 const key=x=>({gas:'W',brake:'S',left:'A',right:'D',interact:'Z',up:'↑',down:'↓',pause:'P',boost:'Space'}[x]??x);
 function sample(tag){
  const m=game.modelState();return {tag,t:r.t,s:r.s,x:r.location.x,yaw:r.location.yaw,v:r.v,active:r.activeWaterway,first:r.sea,waterNow:m.waterNow,permit:r.permit,gateOpen:r.open,hit:r.hit?.id??null,proof:r.waterwayProof?{...r.waterwayProof}:null,hud:map.describe(m,key).status,location:r.location};
 }
 for(let n=0;n<9000&&game.modelState().view==='run';n++){
  if(r.stage!==prev){stageLife.push({stage:r.stage,t:r.t,refs:r.refs.size,registered:Boolean(r.formalATVLand),probeLand:r.formalATVLand?.groundTriangles??null,marks:r.marks.slice(),passes:r.passes,slot:!!r.atv?.through,dockATV:r.dockATV});if(r.stage==='sea')waterStart=r.t;events.push(sample('stage-'+r.stage));prev=r.stage;modeSelected=n;u={};}
  const a=get();
  if(r.stage==='air'&&n%12===0){
   u=flightInput(a,plan(a),permission);if(u.boost)boostUntil=n+52;
  }else if(r.stage==='land'&&config.atv){
   u=landInput(a,{atv:true,bypass:false,bank:config.bank===true});
   if(config.manual&&r.s>=237.95){u=r.manualDockReady()?{interact:true}:{brake:true};}
   // Test-only legal keyboard choices, starting actual deployed car and parked plane.
   // No vehicle/world/clock/eligibility writes.
   if(config.straight)u={gas:true};
   if(config.apron){
    const mark=(tag)=>{const aa=r.atv,loc=r.location;exploration.push({tag,t:r.t,s:r.s,x:loc.x,z:loc.z,yaw:aa.yaw,planar:aa.planarSpeed,support:aa.support,contact:aa.clearance,hit:r.hit?.id??null,edge:aa.edge===true,passes:r.passes});};
    if(explorationPhase==='release'){
     u={};if(n-modeSelected>=30){explorationPhase='reverse';explorationAt=n;mark('actual-legal-pose-released');}
    }else if(explorationPhase==='reverse'){
      const e=angle(config.apron*1.12-r.atv.yaw); u={brake:true,right:e>.015,left:e<-.015};
      if(r.atv.edge||r.atv.clearance&&r.atv.planarSpeed<.03&&n-explorationAt>100||Math.abs(r.location.x)>21.55||n-explorationAt>1900){
       mark('actual-edge-or-static-contact');explorationPhase='neutral';explorationAt=n;
      }
    }else if(explorationPhase==='neutral'){
      u={};if(n-explorationAt>=60){explorationPhase='return';explorationAt=n;mark('fresh-forward');}
    }else if(explorationPhase==='return'){
      u={gas:Math.abs(r.v)<4.0};
      if(Math.abs(r.location.x)<9.75&&n-explorationAt>20||n-explorationAt>1000){mark('player-returned-or-blocked');explorationPhase='after';explorationAt=n;}
    }else {
      // Keep deliberate normal inputs and unchanged timer; no award from a failed attempt.
      u=landInput(a,{atv:true,bypass:false,bank:false});
    }
   }
  }else if(r.stage==='land'&&(n-modeSelected)%12===0){
   const {s,location:{x,yaw},v}=a,look=c(2.1+Math.max(0,v)*.56,2.2,9),ahead=s+look;
   const off=-1.16*arch(ahead,62,93,102,111)+1.08*arch(ahead,109,130,161,183);
   const desiredX=axis('yard',ahead)+off,err=angle(-Math.atan2(desiredX-x,look)-yaw);
   const pace=13.9,cap=s>81&&s<105?pace-.5:s>109&&s<131?pace-.45:pace;
   const dist=ATV_DOCK.first-s-.52,sp=dist>2?Math.min(cap,Math.sqrt(2.05**2+17*dist)):1.98;
   u={gas:v<sp-.12,brake:v>sp+.22,left:err>.029,right:err<-.029};
  }else if(r.stage==='sea'&&(n-modeSelected)%6===0){
   const p=a.pursuit,op=r.rival(),s=a.s,x=r.location.x;
   const active=(r.activeWaterway??r.sea),base=plan(a);
   const choice=config.choice||'dual';
   const signal=p.charges>(choice==='zero'||choice==='disable'?2:choice==='one'?1:0)&&p.next<=0&&p.gap<=30.92&&Math.abs(p.side)<8.7;
   u={...base,jam:signal&&(choice==='dual'||choice==='one'||choice==='miss'),action:choice==='disable'&&p.gap<31&&Math.abs(p.side)<8.7};
   if(config.cross&&s<349){
    // Test-only steering goals: go around the real divider's south end.
    // No state or poses are written; every command passes normal game input.
    // Reach the historical fork plane on its right, then actually choose the
    // left inlet with the whole hull before s=326 and retain the original gate.
    const cross=config.cross,look=config.look??6,at=s+look;
    const nodes=[ [250,0],[276,0],[290,13],[304,config.peak??24],[313,config.knee??19],[318,config.mid??12.8],[326,-4],[334,-10],[344,-12],[349,-12] ];
    let j=nodes.findIndex(v=>v[0]>=at);if(j<=0)j=1;if(j<0)j=nodes.length-1;
    const [s0,x0]=nodes[j-1],[s1,x1]=nodes[j],goal=x0+(x1-x0)*c((at-s0)/(s1-s0),0,1);
    const err=angle(Math.atan2(x-goal,look)-r.location.yaw);
    const cap=s<289?18:s<330?(config.cap??8.6):16;
    u={...u,left:err>.026,right:err<-.026,gas:r.v<cap,brake:r.v>cap+.4};
   }else if(config.cross&&config.cross!=='baseline'&&s>=349){
    const st=Math.min(499,s+Math.max(5,r.v*.95));
    let goal=lock(st);
    if(st>345&&st<406)goal-=3.5*smooth((st-345)/13)*smooth((407-st)/16);
    if(s>430&&p)goal=s>447?x+p.side:goal+(x+p.side-goal)*smooth((s-430)/17);
    const turn=approach(Math.atan2(x-goal,Math.max(4,st-s)),a.location.yaw,.031);
    const cap=p&&p.ready&&p.gap<6.6?10.5:(s>339&&s<408?14.5:19);
    u={...u,...turn,gas:r.v<cap,brake:r.v>cap+1.4};
   } 
   if(choice==='miss'&&p.ready){
    const steer=angle(Math.atan2(x-(op.x+3.5),7)-r.location.yaw);
    u.left=steer>.032;u.right=steer<-.032;
   }
  }else if(r.stage==='dock'||r.stage==='apron'){u={};}
  if(last.brake&&!u.brake)game.releaseControl('brake');
  if(last.interact&&!u.interact)game.releaseControl('interact');
  const control={...u,airControlMode:'keyboard',airTurnScale:1.35,airBoostHeld:n<boostUntil};
  game.update(DT,control);last={...u};
  hash.update(JSON.stringify([r.t,r.s,r.location,r.v,r.stage,r.sea,r.activeWaterway,r.rival(),r.passes,r.collisionRecoveryRead()])+'\n');
  if(r.stage==='land'&&r.atv){
 const aa=r.atv,gs=aa.support??[];minSupport=Math.min(minSupport,gs.filter(x=>Number.isFinite(x.ground)).length);
 for(const w of gs)if(w.gap!==null){maxGap=Math.max(maxGap,w.gap);minGap=Math.min(minGap,w.gap)}
 if(['bank','yard'].every(id=>Math.abs(r.location.x-axis(id,r.s))>width(id,r.s)))offReference++;
 if(r.hit?.id!==landWasHit){if(r.hit)landHits.push({t:r.t,hit:r.hit,s:r.s,x:r.location.x,clear:aa.clearance});landWasHit=r.hit?.id;}
 if(n%60===0)landRead.push([r.t,r.s,r.location.x,r.v,r.location.y,aa.through,aa.edge,aa.clearance?.id??null]);
}
if(r.stage==='dock'&&!dockRead)dockRead={t:r.t,pose:r.dockATV,registered:!!r.formalATVLand};
if(r.stage==='sea'){
   if(!startedCargo){surveyCargo('first actual sea');startedCargo=true;}
   if(r.pursuitRead()?.gap<9&&!nearCargo){surveyCargo('near actual boat');nearCargo=true;}
   if(r.collisionRecoveryRead()?.contact&&!contactCargo){surveyCargo('first real hull contact');contactCargo=true;}
   const current=r.sea+'/'+r.activeWaterway;
   if(current!==lastRoute){routeChanges.push(sample('route-change'));lastRoute=current;}
   if(r.hit?.id!==lastHit){if(r.hit)routeChanges.push(sample('actual-contact'));lastHit=r.hit?.id;}
   if(n%30===0&&r.s<=351)samples.push(sample('path'));
   if(r.activeWaterway&&!recordedScene){game.draw(16/9,false,'low');const d=game.debug();poses.push({actualScene:sample('actual-scene'),camera:out.camera.position.toArray(),visualWorld:out.scene.children.length,driverShot:d.driverShot});recordedScene=true;}
  }
 }
 const result=game.result(),commit=result?store.settleRun({id:hunt.id,targetId:hunt.targetId,...result}):null;
 const repeated=result?store.settleRun({id:hunt.id,targetId:hunt.targetId,...result}):null;
 const reloaded=createProgress({storage:null,requireHunt:true,random:()=>.34});
 A(reloaded.importSave(store.exportSave()).ok);
 A.deepEqual(reloaded.getCollection(),store.getCollection());
 A.equal(reloaded.getState().balance,commit?.reward??0);
 A.equal(repeated?.reward,0);

 if(r.done&&result?.outcome==='won')surveyCargo('settled');
 console.log(JSON.stringify({config,actualCargo,exploration,stageLife,landRead,landHits,offReference,minSupport,maxGap,minGap,dockRead,events,routeChanges,samples,poses,result,final:sample('final'),physicalRecovery:r.collisionRecoveryRead(),strikes:r.strikes,trace:hash.digest('hex'),reward:commit?.reward,repeat:repeated?.reward,collection:store.getCollection(),reopened:reloaded.getCollection(),balance:reloaded.getState().balance,allEvents:r.events.filter(x=>['signal','miss','impact','lock','ocean','physical-recovery-contact','fleet-brake','fleet-immobile','won','lost'].includes(x.id))}));
}
game.dispose();
