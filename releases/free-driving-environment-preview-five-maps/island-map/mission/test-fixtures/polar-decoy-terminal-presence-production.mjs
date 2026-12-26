import A from 'node:assert/strict';import * as T from 'three';import {readFileSync} from 'node:fs';import {createHash}from 'node:crypto';import {polar as map} from './island-map/mission/polar/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
import {airGates,POLAR_STRIP as STRIP} from './island-map/mission/polar/polar-world-flight.mjs';import {DT,V,course,point,advisory}from './island-map/mission/polar/routes.mjs';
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
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ang=x=>Math.atan2(Math.sin(x),Math.cos(x));
const ctrl=(r,t,de=.030,s=0)=>{const e=ang(t-r)-s;return {left:e>de,right:e<-de}};
const head=(x,z,X,Z)=>(Math.atan2(x-X,z-Z));
function flight(r,c){
 const f=r.polarPlane;
 if(f.park)return {interact:true};
 if(f.onDeck){
  const cap=clamp(Math.sqrt(Math.max(0,f.z-11.86)*21),.096,8.0);
  return {...ctrl(f.yaw,head(f.x,f.z,0,f.z-4.5),.016,-f.turn*.12),gas:f.z>12.1&&f.v<cap-.07,brake:f.v>cap+.045};
 }
 const n=f.marks.findIndex(k=>k===null),g=n<0?null:airGates[n][(c.fakeGate===n||c.fakeAll)?'fake':'real'];
 const x=g?.x??0,z=g?.z??(f.z-clamp(f.z-12,10,25)), alt=g?g.y-.81:(STRIP.y-.36)+clamp((f.z-43)/86,0,1)**1.34*24.0;
 const dy=clamp((alt-f.y)*1.36, -9.45,8.35);
 const speed=g?23.2:f.z>94?18.7:f.z>59?17.8:15.3;
 const need=head(f.x,f.z,x,z);
 return {...ctrl(f.yaw,need,.013,-f.turn*.16),gas:f.v<speed-.19,brake:f.v>speed+.15,climb:f.dy<dy-.25,descend:f.dy>dy+.25};
}
const landTable={};
for(const id of ['scenic','switchback'])landTable[id]=Array.from({length:Math.ceil(course[id][1]*3)+1},(_,j)=>point(id,Math.min(j/3,course[id][1])));
function land(r,c,d){
 const id=c.land==='switchback'?'switchback':'scenic',p=r.location,t=landTable[id];
 const w=Math.floor(d.q*3),a=Math.max(0,w-7),b=Math.min(t.length-1,w+50);
 let sel=w,best=1e9;
 for(let i=a;i<=b;i++){const o=t[i],test=(o.x-p.x)**2+(o.z-p.z)**2+(o.y-p.y)**2;if(test<best){best=test;sel=i;}}
 d.q=sel/3;
 const s=-p.z,remain=137.0-s, look=clamp(Math.abs(r.v)*.42+1.65,2.7,7.6);
 const destination=point(id,Math.min(course[id][1],d.q+look,course[id][1]-(139-137)));
 const th=head(p.x,p.z,destination.x,destination.z);
 const cap=clamp(Math.sqrt(Math.max(0,remain-.25)*23),.144,(d.q<40||remain<8)?7.0:id==='scenic'?12.7:Math.min(14.9,advisory(id,d.q+1.9)));
 return {...ctrl(p.yaw,th,.020,-.14*(r.polarTruck?.steer??0)),gas:remain>.17&&r.v<cap-.16,brake:r.v>cap+.10,
  interact:s>=135.85&&s<138.17&&Math.abs(p.x)<1.25&&Math.abs(p.y-V)<.20&&Math.abs(r.v)<.12};
}
function water(r,c){
 const p=r.location,s=r.s,z=-s,v=r.v,f=c.choice==='fakeBoat'?r.illusion():r.rival(),read=r.pursuitRead();
 let x=s<354?0:f.x;
 if(c.choice==='bank')x=s<177?0:-57;
 if(c.choice==='gap'&&read?.ready&&s>365)x=f.x+(r.token===0?7:-7);
 const near=clamp(v*.46+5,5,13);
 const th=head(p.x,p.z,x,z-near);
 const ok=read&&Math.abs(read.side)<=read.sideLimit&&read.gap<=30.1;
 const jam=ok&&!r.pursuit?.heldJ&&read.next<=0&&read.charges>(c.choice==='zero'||c.choice==='disable'?2:c.choice==='one'?1:0);
 const action=c.choice==='disable'&&ok;
 if(c.secondary&&!r.confirmed&&s>=348)return {...ctrl(p.yaw,th,.028),gas:v<6.1,brake:v>6.8};
 return {...ctrl(p.yaw,th,.028),gas:true,brake:false,jam,action};
}





import {renderScenarioHud} from './island-map/mission/maps/overlay.mjs';
import {polarWaterGlyphs} from './island-map/mission/polar/visual-water-glyphs.mjs';
import {createProgress} from './island-map/mission/hub/progress.js';
import {createDockTap} from './island-map/mission/dock-tap-rc4.mjs';
import {pursuitCandidate} from './island-map/mission/maps/sea-pursuit.mjs';
const queued=process.env.EDGE_MODE==='queue',tap=createDockTap(),focus={};
function realStep(game,r,u,itemSamples){
 const edge=Boolean(u.jam&&r.stage==='sea');
 const before=edge?{t:r.t,charges:r.pursuit.charges,candidate:pursuitCandidate(r.pursuit,r.location.x)===r.pursuit.real?'real':'alternate',identity:r.confirmed??null,realChain:r.pursuit.real.chain,alternateChain:r.pursuit.alternate?.chain??null}:null;
 if(edge&&r.confirmed===false){const s=game.modelState();A.equal(s.pursuitIdentity,null);A.equal(s.objectiveDistance,null);A.equal(s.pursuit.hp,null);}
 if(queued&&edge){
  const current=()=>({owner:game.marineItemAttempt(),focus,code:'KeyJ',allowed:!!game.marineItemAttempt()});
  A.equal(tap.offer({...current(),trusted:true,repeat:false,held:false}),true);
  game.update(DT,{...u,jam:false,airControlMode:'keyboard',airTurnScale:1.35},null,()=>tap.take({...current(),steps:true}));
  A.equal(tap.active(),false);
 }else game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});
 if(edge){const after={charges:r.pursuit.charges,identity:r.confirmed??null,realChain:r.pursuit.real.chain,alternateChain:r.pursuit.alternate?.chain??null};itemSamples.push({before,after});
  if(r.confirmed===false&&r.stage==='sea'){const st=game.modelState();A.equal(st.pursuitIdentity,null);A.equal(st.objectiveDistance,null);A.equal(st.pursuit.hp,null);}
 }
}

import {polarCanDock} from './island-map/mission/polar/polar-free-pickup.mjs';
const key=id=>({gas:'W',brake:'S',left:'A',right:'D',jam:'J',action:'F',interact:'E',boost:'Space'}[id]??id), out={};
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.camera=camera;out.scene=scene},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}};
const game=await makeScenario(renderer,{...map,Race:Actual});
const v=()=>new T.Vector3();
const cases=[{name:'true-disabled',choice:'disable',target:'star_chart',physical:true},{name:'legacy',choice:'two',target:'bridge_plaque',physical:false},{name:'zero',choice:'zero',target:'star_chart',physical:true},{name:'one',choice:'one',target:'star_chart',physical:true},{name:'graze',choice:'gap',target:'bridge_plaque',physical:true},{name:'true',choice:'two',target:'bridge_plaque',physical:true},{name:'alternate',choice:'fakeBoat',target:'bridge_plaque',physical:true},{name:'alternate-other-token',choice:'fakeBoat',target:'star_chart',physical:true},{name:'not-identified',choice:'zero',target:'bridge_plaque',physical:true,fakeAll:true},{name:'legacy-zero',choice:'zero',target:'star_chart',physical:false},{name:'legacy-one',choice:'one',target:'star_chart',physical:false},{name:'legacy-graze',choice:'gap',target:'bridge_plaque',physical:false},{name:'legacy-alternate',choice:'fakeBoat',target:'bridge_plaque',physical:false},{name:'unidentified-two',choice:'two',target:'bridge_plaque',physical:false,fakeAll:true},{name:'secondary',choice:'two',target:'bridge_plaque',physical:true,fakeAll:true,secondary:true},{name:'legacy-secondary',choice:'two',target:'bridge_plaque',physical:false,fakeAll:true,secondary:true}];

const selected=JSON.parse(process.env.DECOY_CASES||'["alternate","alternate-other-token","legacy-alternate","not-identified"]');
const V3=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
const visibly=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
function visibleMeshSamples(o){
 const ms=[];o.traverse(m=>{if(m.isMesh&&visibly(m))ms.push(m)});
 const ntris=ms.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);if(!ntris)return {total:0,projected:0,unoccluded:0};
 const step=Math.max(1,Math.ceil(ntris/90));let k=0,total=0,projected=0,unoccluded=0;const all=[];out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
 for(const m of ms){const g=m.geometry,a=g.attributes.position,ix=g.index,n=ix?.count??a.count;
  for(let i=0;i+2<n;i+=3){if(k++%step)continue;total++;const p=v();for(let j=0;j<3;j++)p.add(m.getVertexPosition(ix?ix.getX(i+j):i+j,v()));p.multiplyScalar(1/3).applyMatrix4(m.matrixWorld);const q=p.clone().project(out.camera);
   if([q.x,q.y,q.z].some(x=>Math.abs(x)>1))continue;projected++;const dir=p.clone().sub(out.camera.position);ray.set(out.camera.position,dir.clone().normalize());ray.near=out.camera.near;ray.far=dir.length()-.0002;
   if(!ray.intersectObjects(all,false).some(h=>{const mat=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return mat?.opacity>.5||!mat?.transparent;}))unoccluded++;
  }
 }return {total,projected,unoccluded};
}
function capture(tag,aspect=16/9,reduce=false){
 game.draw(aspect,reduce,'low');out.scene.updateMatrixWorld(true);out.camera.updateMatrixWorld(true);
 const boats=out.scene.children.filter(o=>o.getObjectByName('seat_driver')&&o.getObjectByName('cargo_anchor'));
 const f=r.rival(),bad=r.illusion(),real=boats.find(o=>o.getObjectByName('Stock stern / actual supported cargo tray'));
 const fake=boats.filter(o=>o!==real).sort((a,b)=>Math.hypot(a.position.x-bad.x,a.position.z+bad.s)-Math.hypot(b.position.x-bad.x,b.position.z+bad.s))[0];
 A(fake&&real&&fake!==real);const err=Math.hypot(fake.position.x-bad.x,fake.position.z+bad.s);
 const own=boats.filter(o=>o!==real&&o!==fake).sort((a,b)=>Math.hypot(a.position.x-r.location.x,a.position.z-r.location.z)-Math.hypot(b.position.x-r.location.x,b.position.z-r.location.z))[0];A(own);
 const prizes=out.scene.children.filter(o=>o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver')&&o.visible);
 const marker=polarWaterGlyphs(r,null),sprites=marker.markers.map(p=>{
 const pos=V3(p.x,p.y,-p.s),match=out.scene.children.filter(o=>o.isSprite&&Math.abs(o.scale.x-3.75)<1e-8&&o.position.distanceTo(pos)<1e-5);
 const z=pos.clone().project(out.camera),visible=match.some(a=>a.visible);
 const q=pos.clone(),right=new T.Vector3(1,0,0).applyQuaternion(out.camera.quaternion),up=new T.Vector3(0,1,0).applyQuaternion(out.camera.quaternion);
 const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,y])=>q.clone().addScaledVector(right,x*3.75*.5).addScaledVector(up,y*3.75*.27*.5).project(out.camera).toArray());
 return {token:p.token,visible,predicted:p.visible,positions:match.map(o=>o.position.toArray()),center:z.toArray(),corners,complete:corners.every(c=>c.every(v=>Math.abs(v)<1))};});
 const state=game.modelState(),meta={t:r.t,tag,phase:r.stage,view:state.view,confirmed:r.confirmed,decoySeen:r.decoySeen,reason:r.reason,actualPlayer:[r.location.x,r.location.y,r.location.z],p:r.location,
  actualDecoy:[bad.x,.04,-bad.s],actualReal:[f.x,.04,-f.s],fakeRoot:fake.uuid,decoyRendered:fake.position.toArray(),decoyVisible:fake.visible,decoyError:err,decoyBadge:sprites.find(m=>m.token===bad.token),realBadge:sprites.find(m=>m.token===f.token),realVisible:real.visible,realRoot:real.uuid,realRendered:real.position.toArray(),prizes:prizes.length,decoyVisibility:visibleMeshSamples(fake),playerVisibility:visibleMeshSamples(own),camera:out.camera.position.toArray(),fov:out.camera.fov,aspect,reduce};
 return meta;
}
for(const c of cases.filter(x=>selected.includes(x.name))){const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(progress);const hunt=progress.beginHunt({id:c.name});game.start(hunt.targetId,{},()=>null,{airControlMode:'keyboard',airTurnScale:1.35,physicalFinish:c.physical});game.choose(2);const mem={q:0},path=[],h=createHash('sha256'),itemSamples=[];tap.clear();let prev='',last={},lastNear=null,firstSeen=null,lastStage=null;for(let i=0;i<120*91&&game.modelState().view==='run';i++){
 const ph=r.stage;if(ph!==prev){path.push([ph,r.t,r.s]);if(ph==='dock')game.choose(1);prev=ph;}
 let u=ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):ph==='sea'?water(r,c):{};
 // Test driver explicitly stops at actual B2 before sending a new confirm.
 // Preserve all game rules; never use simultaneous throttle/confirmation.
 if(ph==='land')u=polarCanDock(r)&&r.v===0?{interact:true}:{...u,interact:false};
 for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!u[k])game.releaseControl(k);
 const control=r.collisionRecoveryRead()?.contact?{gas:true}:u;
 if(ph==='sea'){
  const bad=r.illusion(),gap=bad.s-r.s,side=Math.abs(bad.x-r.location.x);
  if(!firstSeen)firstSeen=capture('initial actual sea');
  if(gap<5.3&&gap>-5.3&&side<3.1)lastNear=capture('actual last near decoy before result');
  lastStage={t:r.t,phase:r.stage,actualDecoy:[bad.x,.04,-bad.s],own:r.location,confirmed:r.confirmed};
 }
 realStep(game,r,control,itemSamples);last=control;h.update(JSON.stringify([r.t,r.location,r.v,r.rival(),r.illusion(),r.confirmed,r.collisionRecoveryRead()])+'\n');
 }
 const result=game.result();A(result,c.name);const samples=[firstSeen,lastNear,lastStage,capture('actual result normal'),capture('actual result narrow reduced',.96,true)];if(c.choice==='fakeBoat')A(lastNear&&result.reason==='polar-decoy');const commit=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result}),repeat=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result});console.log(JSON.stringify({case:c.name,config:c,samples,result,path,hash:h.digest('hex'),events:r.events,itemSamples,reward:commit.reward,balance:progress.getState().balance,collection:progress.getCollection(),repeat:repeat.reward}));}
game.dispose();
