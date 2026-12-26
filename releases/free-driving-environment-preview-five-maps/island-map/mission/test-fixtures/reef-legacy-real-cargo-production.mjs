import A from 'node:assert/strict';import * as T from 'three';import {readFileSync} from 'node:fs';import {createHash}from 'node:crypto';import {reef as map} from './island-map/mission/reef/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
import {reefGates,REEF_STRIP} from './island-map/mission/reef/reef-world-flight.mjs'
import {axis,point,DT,V,keel} from './island-map/mission/reef/routes.mjs'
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
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),near=(x,lo,hi)=>clamp((x-lo)/(hi-lo),0,1),angler=x=>Math.atan2(Math.sin(x),Math.cos(x));
const control=(tar,yaw,rate=0,dead=.027)=>{const e=angler(tar-yaw)-rate;return {left:e>dead,right:e<-dead}};
const heading=(x,target,dist)=>Math.atan2(x-target,Math.max(2.2,dist));
function air(r,c){
 const p=r.reefPlane; const s=-p.z,groups=reefGates[r.preferAir];
 if(p.parked)return {interact:true};
 if(p.onDeck){
  const gap=p.z-12.7,cap=clamp(Math.sqrt(Math.max(0,gap-.29)*21),.115,10.6),y=heading(p.x,0,Math.max(3.8,p.v*.71));
  return {...control(y,p.yaw,-.16*p.turn,.018),gas:gap>-.05&&p.v<cap-.10,brake:p.v>cap+.07};
 }
 const n=p.witness.findIndex((k,i)=>k===null&&p.z>groups[i].z-2);
 const g=groups[n];
 let x=0,z=Math.max(0,p.z-20),h=V+.045;
 if(g){x=g.x;z=g.z;h=g.y;}
 else{
  const q=near(p.z,52,96);h=V-.35+(q*q)*(15.5-V);
 }
 let dy=p.dy,d=h-p.y;
 const wanted=clamp(d*1.56,-8.8,6.95);
 const candidate=control(heading(p.x,x,p.z-z),p.yaw,-.17*p.turn,.014);
 let cap=g?27: p.z>114?23:p.z>64?19.7:(c.keyboard?14.8:16.4);
 return {...candidate,gas:p.v<cap-.19,brake:p.v>cap+.19,descend:dy>wanted+.22,climb:dy<wanted-.22};
}
function land(r,branch){
 const p=r.location,v=r.v,s=r.s,z=s+clamp(v*.59+2.6,2.6,8.1);const goal=axis(branch,Math.min(z,214.2));
 const remain=213.65-s, cap=clamp(Math.sqrt(Math.max(0,remain-.28)*21),.123,branch==='sand'?9.2:13.9);
 const go=control(heading(p.x,goal,z-s),p.yaw,0,.024);
 return {...go,gas:remain>-.12&&v<cap-.13,brake:v>cap+.09,interact:s>=211.83&&s<214.72&&Math.abs(v)<=.138};
}
const goAxis=[226,240,251,267,284,310,355,386,410,427,446,475];
function lerp(x,coords,ys){
 for(let j=1;j<coords.length;j++)if(x<=coords[j]){let q=near(x,coords[j-1],coords[j]);return (1-q)*ys[j-1]+q*ys[j];}
 return ys.at(-1);
}
function testShoal(r){
 const p=r.location,s=r.s;
 if(r.hit)return {brake:true};
 const goal=s<252?10.7:s<265?10.9:12.2;
 return {...control(heading(p.x,goal,6),p.yaw,0,.024),gas:r.v<8.8,brake:r.v>9};
}
function freeRockCheck(r,c,mem){
 const p=r.location, s=r.s, x=p.x, v=r.v;
 const wet=keel(x,s,p.yaw);
 const aimS=c.hard?352.4:349.7;
 if(!mem.mode)mem.mode='standard';
 if(mem.mode==='standard'&&s>=326)mem.mode='staging';
 if(mem.mode==='staging'&&s>=aimS-.82)mem.mode='cross';
 if(mem.mode==='cross'&&c.early&&x>=73.2)mem.mode='stop';
 if(r.hit?.id==='reef-352'&&!mem.hit){mem.hit={x,s,yaw:p.yaw,wet,v};mem.t=r.t;}
 if(r.hit)return {brake:true};
 if(mem.mode==='standard')return water(r,c);
 if(mem.mode==='stop')return {brake:true};
 const goal=mem.mode==='staging'?[70.2,aimS-.25]:[85.0,aimS];
 const heading=Math.atan2(x-goal[0],goal[1]-s),cap=mem.mode==='cross'?5.00:8.6;
 return {...control(heading,p.yaw,0,.026),gas:v<cap-.12,brake:v>cap+.12};
}
function water(r,c){
 const p=r.location,v=r.v,s=r.s,z=s+clamp(4.6+.5*v,4.6,14.0),who=r.rival(),rx=who.x;
 let goal=lerp(z,goAxis,[0,0,1.3,10.9,31,53,61,55,37,22,7,3]),gas=true,brake=false;
 const sense=r.pursuitRead();
 if(c.sea==='reef'){
  goal=axis('reef',z);
  if(z>273&&z<432){
    const align=[[278,3],[316,3],[321,0],[328,-2.45],[363,-2.45],[372,0],[382,2.45],[424,2.45],[433,0]];
    const k=lerp(z,align.map(a=>a[0]),align.map(a=>a[1]));
    goal+=k;
  }
 }
 let off=c.choice==='gap'&&sense?.ready?3.7:0;
 if(s>438)goal=(1-near(s,438,471))*goal+near(s,438,471)*(rx+off);
 if(c.recoverFromBeach&&s>283&&s<304&&r.groundings===0)goal=axis('reef',z)-2.7;
 if(c.recoverFromBeach&&r.hit&&r.hit.type==='shoal'){gas=false;return {gas,brake};}
 const d=heading(p.x,goal,z-s);
 const aligned=sense&&Math.abs(sense.side)<=sense.sideLimit&&sense.gap<30.1;
 const jam=aligned&&!r.pursuit?.heldJ&&sense?.next<=0&&sense.charges> (c.choice==='zero'||c.choice==='disable'?2:c.choice==='one'?1:0);
 const action=c.choice==='disable'&&aligned;
 if(c.choice==='gap'&&sense?.ready&&who.s-s<17&&Math.abs(p.x-rx)<3.1){gas=false;brake=true;}
 return {...control(d,p.yaw,0,.030),gas,brake,jam,action};
}
import {createProgress} from './island-map/mission/hub/progress.js';

const configs=JSON.parse(process.env.CARGO_CASES||'[]');
const out={};const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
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
  if(o.getObjectByName('cargo_anchor')&&o.getObjectByName('seat_driver'))boats.push(o);
  if(o.visible&&o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver'))prizes.push(o);
  if(o.getObjectByName('Hero_D'))people.push(o);
 }
 const f=r.collisionRecoveryRead()??r.rival();A.equal(prizes.length,1);
 const actualFoes=boats.filter(x=>x.getObjectByName('Stock stern / actual supported cargo tray'));A.equal(actualFoes.length,1,JSON.stringify(boats.map(x=>[x.name,x.visible,x.position.toArray()])));
 const foe=actualFoes[0],jet=boats.filter(x=>x!==foe).sort((a,b)=>Math.hypot(a.position.x-r.location.x,a.position.z-r.location.z)-Math.hypot(b.position.x-r.location.x,b.position.z-r.location.z))[0],cargo=prizes[0];A(jet&&jet.visible&&Math.hypot(jet.position.x-r.location.x,jet.position.z-r.location.z)<1e-6);
 const delta=Math.hypot(foe.position.x-f.x,foe.position.z+f.s);A(delta<1e-6,tag);
 const seat=foe.getObjectByName('seat_driver').getWorldPosition(v()),guard=people.sort((a,b)=>a.position.distanceTo(seat)-b.position.distanceTo(seat))[0];
 A(guard);const anchor=foe.getObjectByName('cargo_anchor').getWorldPosition(v()),carrier=foe.getObjectByName('Stock stern / actual supported cargo tray');
 const state=game.modelState(),data={tag,t:r.t,phase:r.stage,view:state.view,actualFoeDelta:delta,foe:foe.position.toArray(),foeQ:foe.quaternion.toArray(),foeVisible:foe.visible,jet:jet.position.toArray(),guard:guard.position.toArray(),guardVisible:guard.visible,guardSeatGap:guard.position.distanceTo(seat),cargo:cargo.position.toArray(),cargoQ:cargo.quaternion.toArray(),cargoUUID:cargo.uuid,cargoScale:cargo.scale.toArray(),cargoLoc:foe.worldToLocal(cargo.position.clone()).toArray(),anchor:anchor.toArray(),carrier:!!carrier?.visible,where:game.debug().cargo,cam:out.camera.position.toArray(),fov:out.camera.fov,aspect,reduce};
 if(geometry){
  const inv=foe.matrixWorld.clone().invert(),points=[];
  for(const q of listMeshes(cargo,true)){const a=q.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(q.getVertexPosition(i,v()).applyMatrix4(q.matrixWorld).applyMatrix4(inv));}
  const minY=Math.min(...points.map(p=>p.y)),bottom=points.filter(p=>p.y<=minY+.024),gaps=[];
  const dir=v(0,-1,0).applyQuaternion(foe.quaternion),hull=[];foe.traverse(m=>{if(m.isMesh&&(m===carrier?carrier.visible:m.visible))hull.push(m)});
  for(const q of bottom){const at=v(q.x,3,q.z).applyMatrix4(foe.matrixWorld);ray.set(at,dir);ray.near=0;ray.far=5;const hit=ray.intersectObjects(hull,false)[0];if(hit)gaps.push((q.y-hit.point.clone().applyMatrix4(inv).y)*foe.scale.x);}
  const cargoB=boundsLocal(cargo,foe),riderB=boundsLocal(guard,foe),all=[];out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
  Object.assign(data,{gapMin:gaps.length?Math.min(...gaps):null,gapMax:gaps.length?Math.max(...gaps):null,bottomSamples:bottom.length,supportedSamples:gaps.length,cargoRiderDisjoint:!cargoB.intersectsBox(riderB),cargoRiderClear:(cargoB.min.z-riderB.max.z)*foe.scale.x,cargoVis:visibleTriangles(cargo,all,aspect),foeVis:visibleTriangles(foe,all,aspect),jetVis:visibleTriangles(jet,all,aspect)});
 }
 return data;
}
for(const c of configs){
 const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(progress,c.target);const hunt=progress.beginHunt({id:c.name});A(hunt.ok);
 game.start(hunt.targetId,{},()=>null,{physicalFinish:c.physical===true,airControlMode:'keyboard'});
 const samples=[],path=[],h=createHash('sha256');let previous='',last={},beforeWin=null,lastBefore=null,entrySeen=false,nearSeen=false,contactSeen=false;
 for(let i=0;i<120*91&&game.modelState().view==='run';i++){
  const ph=r.stage;if(ph!==previous){path.push([ph,r.t,r.s]);if(ph==='apron')game.choose(2);if(ph==='dock')game.choose(c.sea==='reef'?1:2);previous=ph;}
  const u=ph==='air'?air(r,c):ph==='land'?land(r,c.land??'bridge'):ph==='sea'?water(r,c):{};
  if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');const input=r.collisionRecoveryRead()?.contact?{gas:true}:u;
  if(ph==='sea'){
   if(!entrySeen){entrySeen=true;samples.push(capture('first real sea'));}
   if(r.pursuitRead()?.gap<9&&!nearSeen){nearSeen=true;samples.push(capture('near before capture'));if(game.canDriverView()){game.switchDriverView('normal');samples.push(capture('near actual bow'));game.switchDriverView('normal');}}
   if(r.collisionRecoveryRead()?.contact&&!contactSeen){contactSeen=true;samples.push(capture('real contact'))}
   const p=r.pursuitRead();if(!c.physical&&p?.ready&&p.gap<4.2&&Math.abs(p.side)<3.1)lastBefore=capture('actual last before automatic result',{geometry:false});
  }
  game.update(DT,{...input,airControlMode:'keyboard'});last=input;
  h.update(JSON.stringify([r.t,r.location,r.v,r.rival(),r.collisionRecoveryRead()])+String.fromCharCode(10));
 }
 const result=game.result();A(result);const receipt=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result}),repeat=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result});A(receipt.ok);
 if(result.outcome==='won'){
   if(!c.physical){A(lastBefore);beforeWin=lastBefore;samples.push(lastBefore);}
   const final=capture('actual result wide'),narrow=capture('actual result narrow',{aspect:.96,reduce:true});samples.push(final,narrow);
 }else if(r.sea)samples.push(capture('actual failed result'));
 console.log(JSON.stringify({case:c.name,config:c,result,path,hash:h.digest('hex'),events:r.events,reward:receipt.reward,repeat:repeat.reward,balance:progress.getState().balance,collection:progress.getCollection().discovered,samples,beforeWin}));
}
game.dispose();
