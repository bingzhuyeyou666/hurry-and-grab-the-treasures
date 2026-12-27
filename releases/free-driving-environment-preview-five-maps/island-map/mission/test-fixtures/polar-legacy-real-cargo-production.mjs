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






import {createProgress} from './island-map/mission/hub/progress.js';
import {polarCanDock} from './island-map/mission/polar/polar-free-pickup.mjs';
import {polarWaterGlyphs} from './island-map/mission/polar/visual-water-glyphs.mjs';
const configs=JSON.parse(process.env.CARGO_CASES||'[]');
const out={};const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},getRenderTarget(){return null},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const v=(...a)=>new T.Vector3(...a),ray=new T.Raycaster();
function actualVis(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true}
function listMeshes(o,includeHidden=false){const a=[];o.traverse(m=>{if(m.isMesh&&(includeHidden||actualVis(m)))a.push(m)});return a;}
function boundsLocal(o,owner){const b=new T.Box3(),inv=owner.matrixWorld.clone().invert();for(const m of listMeshes(o,true)){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++)b.expandByPoint(m.getVertexPosition(i,v()).applyMatrix4(m.matrixWorld).applyMatrix4(inv));}return b;}
function visibleTriangles(o,all,aspect){
 const m=listMeshes(o),ntris=m.reduce((n,x)=>n+(x.geometry.index?.count??x.geometry.attributes.position.count)/3,0);if(!ntris)return {samples:0,projected:0,unoccluded:0};
 const stride=Math.max(1,Math.ceil(ntris/100));let k=0,samples=0,projected=0,unoccluded=0;
 for(const x of m){const g=x.geometry,a=g.attributes.position,ix=g.index,n=ix?.count??a.count;for(let i=0;i+2<n;i+=3){if(k++%stride)continue;samples++;const p=v();for(let j=0;j<3;j++)p.add(x.getVertexPosition(ix?ix.getX(i+j):i+j,v()));p.multiplyScalar(1/3).applyMatrix4(x.matrixWorld);
  const ndc=p.clone().project(out.camera);if([ndc.x,ndc.y,ndc.z].some(t=>Math.abs(t)>1))continue;projected++;const dir=p.clone().sub(out.camera.position);ray.set(out.camera.position,dir.clone().normalize());ray.near=out.camera.near;ray.far=dir.length()-.0002;
  const h=ray.intersectObjects(all,false).find(hit=>{const material=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;return material&&!material.transparent||material?.opacity>.5});if(!h)unoccluded++;
 }}
 return {samples,projected,unoccluded};
}

function capture(tag,{aspect=16/9,reduce=false,geometry=true}={}){
 game.draw(aspect,reduce,'low');out.scene.updateMatrixWorld(true);out.camera.updateMatrixWorld(true);
 const boats=[],prizes=[],people=[];for(const o of out.scene.children){
  if(o.getObjectByName('cargo_anchor')&&o.getObjectByName('seat_driver')&&o.getObjectByName('AR_water-ski'))boats.push(o);
  if(o.visible&&o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver'))prizes.push(o);
  if(o.getObjectByName('Hero_D'))people.push(o);
 }
 A.equal(boats.length,3);A(prizes.length<=1);
 const foe=boats.find(o=>o.getObjectByName('Stock stern / actual supported cargo tray')),f=r.collisionRecoveryRead()??r.rival(),bad=r.illusion();
 const jet=boats.filter(o=>o!==foe).sort((a,b)=>Math.hypot(a.position.x-r.location.x,a.position.z-r.location.z)-Math.hypot(b.position.x-r.location.x,b.position.z-r.location.z))[0],fake=boats.find(o=>o!==foe&&o!==jet);
 A(foe&&jet&&fake&&fake!==foe);A(!fake.getObjectByName('Stock stern / actual supported cargo tray'));
 const delta=Math.hypot(foe.position.x-f.x,foe.position.z+f.s),fakeDelta=Math.hypot(fake.position.x-bad.x,fake.position.z+bad.s);A(delta<1e-6&&fakeDelta<1e-6,tag);
 const seat=foe.getObjectByName('seat_driver').getWorldPosition(v()),near=people.filter(x=>x.position.distanceTo(seat)<.1).sort((a,b)=>Number(b.visible)-Number(a.visible)||a.position.distanceTo(seat)-b.position.distanceTo(seat)),guard=near[0],carrier=foe.getObjectByName('Stock stern / actual supported cargo tray'),cargo=prizes[0];
 const state=game.modelState(),marks=polarWaterGlyphs(r,null).markers,sprites=marks.map(m=>{const p=v(m.x,m.y,-m.s),os=out.scene.children.filter(o=>o.isSprite&&Math.abs(o.scale.x-3.75)<1e-8&&o.position.distanceTo(p)<1e-6);return {token:m.token,visible:os.some(o=>actualVis(o)),predicted:m.visible,center:p.clone().project(out.camera).toArray()};});
 const data={tag,t:r.t,phase:r.stage,view:state.view,confirmed:r.confirmed,decoySeen:r.decoySeen,pursuit:state.pursuit,realToken:f.token,actualFoeDelta:delta,foeUUID:foe.uuid,foe:foe.position.toArray(),foeQ:foe.quaternion.toArray(),foeVisible:foe.visible,fakeUUID:fake.uuid,fake:fake.position.toArray(),fakeVisible:fake.visible,fakeDelta,jet:jet.position.toArray(),jetVisible:jet.visible,actualPlayer:r.location,guardUUID:guard?.uuid??null,guardName:guard?.name??null,guard:guard?.position.toArray()??null,guardVisible:guard?.visible??false,guardScale:guard?.scale.toArray()??null,guardSeatGap:guard?.position.distanceTo(seat)??null,cargo:cargo?.position.toArray()??null,cargoQ:cargo?.quaternion.toArray()??null,cargoUUID:cargo?.uuid??null,cargoScale:cargo?.scale.toArray()??null,cargoLoc:cargo?foe.worldToLocal(cargo.position.clone()).toArray():null,carrier:!!carrier?.visible,where:game.debug().cargo,cam:out.camera.position.toArray(),fov:out.camera.fov,aspect,reduce,marks:sprites,prizes:prizes.length};
 if(geometry){
  const all=[];out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
  data.foeVis=visibleTriangles(foe,all,aspect);data.fakeVis=visibleTriangles(fake,all,aspect);data.jetVis=visibleTriangles(jet,all,aspect);data.guardVis=guard?visibleTriangles(guard,all,aspect):null;
  if(cargo){
   const inv=foe.matrixWorld.clone().invert(),points=[];
   for(const o of listMeshes(cargo,true)){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(o.getVertexPosition(i,v()).applyMatrix4(o.matrixWorld).applyMatrix4(inv));}
   const minY=Math.min(...points.map(p=>p.y)),bottom=points.filter(p=>p.y<=minY+.024),gaps=[],dir=v(0,-1,0).applyQuaternion(foe.quaternion),hull=listMeshes(foe);
   for(const p of bottom){const origin=v(p.x,3,p.z).applyMatrix4(foe.matrixWorld);ray.set(origin,dir);ray.near=0;ray.far=5;const hit=ray.intersectObjects(hull,false)[0];if(hit)gaps.push((p.y-hit.point.clone().applyMatrix4(inv).y)*foe.scale.x);}
   const cargoB=boundsLocal(cargo,foe),riderB=guard?boundsLocal(guard,foe):null;
   Object.assign(data,{gapMin:gaps.length?Math.min(...gaps):null,gapMax:gaps.length?Math.max(...gaps):null,bottomSamples:bottom.length,supportedSamples:gaps.length,cargoRiderDisjoint:riderB?!cargoB.intersectsBox(riderB):null,cargoRiderClear:riderB?(cargoB.min.z-riderB.max.z)*foe.scale.x:null,cargoVis:visibleTriangles(cargo,all,aspect)});
  }
 }
 return data;
}
for(const c of configs){
 const p=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(p);const hunt=p.beginHunt({id:c.name});A(hunt.ok);
 game.start(hunt.targetId,{},()=>null,{airControlMode:'keyboard',airTurnScale:1.35,physicalFinish:c.physical===true});game.choose(2);
 const mem={q:0},samples=[],path=[],h=createHash('sha256');let prev='',last={},lastBefore=null,entry=false,near=false,contact=false;
 for(let i=0;i<120*91&&game.modelState().view==='run';i++){
  const ph=r.stage;if(ph!==prev){path.push([ph,r.t,r.s]);if(ph==='dock')game.choose(1);prev=ph;}
  let u=ph==='air'?flight(r,c):ph==='land'?land(r,c,mem):ph==='sea'?water(r,c):{};
  if(ph==='land')u=polarCanDock(r)&&r.v===0?{interact:true}:{...u,interact:false};
  for(const k of ['gas','brake','interact','left','right'])if(last[k]&&!u[k])game.releaseControl(k);
  const input=r.collisionRecoveryRead()?.contact?{gas:true}:u;
  if(ph==='sea'){
   if(!entry){entry=true;samples.push(capture('first actual sea',{geometry:false}));}
   const q=r.pursuitRead();
   if(r.confirmed&&q?.gap<11&&!near){near=true;samples.push(capture('actual near chase'));if(game.canDriverView()){game.switchDriverView('normal');samples.push(capture('actual near bow'));game.switchDriverView('normal');}}
   if(r.collisionRecoveryRead()?.contact&&!contact){contact=true;samples.push(capture('actual physical contact',{geometry:false}));}
   if(r.confirmed&&q?.ready&&q.gap<5.5&&Math.abs(q.side)<3.1)lastBefore=capture('actual last near',{geometry:false});
  }
  game.update(DT,{...input,airControlMode:'keyboard',airTurnScale:1.35});last=input;
  h.update(JSON.stringify([r.t,r.location,r.v,r.rival(),r.illusion(),r.confirmed,r.collisionRecoveryRead()])+'\n');
 }
 const result=game.result();A(result,c.name);
 if(entry){if(lastBefore)samples.push(lastBefore);samples.push(capture('actual result wide'),capture('actual result narrow',{aspect:.96,reduce:true}));}
 const receipt=p.settleRun({id:hunt.id,targetId:hunt.targetId,...result}),repeat=p.settleRun({id:hunt.id,targetId:hunt.targetId,...result});A(receipt.ok);
 console.log(JSON.stringify({case:c.name,config:c,result,path,hash:h.digest('hex'),events:r.events,reward:receipt.reward,repeat:repeat.reward,balance:p.getState().balance,collection:p.getCollection(),samples,beforeWin:lastBefore}));
}
game.dispose();
