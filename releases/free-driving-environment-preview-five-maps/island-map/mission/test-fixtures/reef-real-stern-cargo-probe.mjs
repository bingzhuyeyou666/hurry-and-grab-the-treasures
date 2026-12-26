// CPU Three/production scenario regression: canonical game inputs only; no GPU or native browser claims.
import A from 'node:assert/strict';import * as T from 'three';import {createHash}from 'node:crypto';import {reef as map} from './island-map/mission/reef/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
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
const variants=JSON.parse(process.env.CARGO_CASES||'[]');
const key=id=>({gas:'W',brake:'S',left:'A',right:'D',jam:'J',action:'F',interact:'E',boost:'Space'}[id]??id),out={};
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.scene=scene;out.camera=camera},renderLists:{dispose(){}}};
let r;class Actual extends map.Race{constructor(...x){super(...x);r=this}};
const game=await makeScenario(renderer,{...map,Race:Actual});
const v=()=>new T.Vector3();

const meshList=o=>{const u=[];o.traverseVisible(x=>{if(x.isMesh)u.push(x)});return u};
function boxLocal(o,inv){
 const b=new T.Box3();for(const mesh of meshList(o)){mesh.skeleton?.update();const a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++)b.expandByPoint(mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv));}return b;
}
const ray=new T.Raycaster();
function actualCapture(tag){
 game.draw(16/9,false,'low');out.scene.updateMatrixWorld(true);out.camera.updateMatrixWorld(true);
 const boats=[],prizes=[],people=[];
 for(const o of out.scene.children){
  if(!o.visible)continue;
  if(o.getObjectByName('cargo_anchor')&&o.getObjectByName('seat_driver'))boats.push(o);
  if(o.getObjectByName('display_anchor')&&!o.getObjectByName('seat_driver'))prizes.push(o);
  if(o.getObjectByName('Hero_D'))people.push(o);
 }
 const f=r.collisionRecoveryRead()??r.rival();
 function find(boatData){return [...boats].sort((a,b)=>Math.hypot(a.position.x-boatData.x,a.position.z+boatData.s)-Math.hypot(b.position.x-boatData.x,b.position.z+boatData.s))[0]}
 const boat=find(f);A(boat);
 const carrier=boat.getObjectByName('Stock stern / actual supported cargo tray');
 const cargo=prizes[0];A.equal(prizes.length,1,tag);
 const anchor=boat.getObjectByName('cargo_anchor').getWorldPosition(v()),inv=boat.matrixWorld.clone().invert(),all=[];out.scene.traverseVisible(m=>{if(m.isMesh)all.push(m)});
 const seat=boat.getObjectByName('seat_driver').getWorldPosition(v()),nearest=people.sort((a,b)=>a.position.distanceTo(seat)-b.position.distanceTo(seat))[0];A(nearest,people.map(p=>p.name).join(','));
 const riderBounds=boxLocal(nearest,inv);
 const boatMeshes=meshList(boat).filter(o=>!o.name.includes('actual supported cargo tray'));
 function visibility(ms,limit){
  const ntris=ms.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),stride=Math.max(1,Math.ceil(ntris/limit));let index=0,full=0,projected=0,visible=0;
  const origin=out.camera.position;
  for(const m of ms){const g=m.geometry,a=g.attributes.position,ix=g.index,n=ix?.count??a.count;for(let i=0;i+2<n;i+=3){if(index++%stride)continue;full++;const p=v();for(let j=0;j<3;j++)p.add(m.getVertexPosition(ix?ix.getX(i+j):i+j,v()));p.multiplyScalar(1/3).applyMatrix4(m.matrixWorld);
   const ndc=p.clone().project(out.camera);if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1)continue;projected++;
   const dir=p.clone().sub(origin);ray.set(origin,dir.clone().normalize());ray.near=out.camera.near;ray.far=dir.length()-.0002;
   const h=ray.intersectObjects(all,false).find(h=>{const ma=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return ma?.opacity>.5||!ma?.transparent});if(!h)visible++;
  }}
  return {full,projected,visible};
 }
 const state=game.modelState(), hullVisibility=visibility(boatMeshes,84);
 const proof={tag,t:r.t,s:r.s,passes:r.passes,truthBoat:boat.position.toArray(),truthBoatQ:boat.quaternion.toArray(),carrierVisible:!!carrier?.visible,cargoVisible:!!cargo,rider:nearest.name,riderBounds,hullVisibility,HUD:map.describe(state,key),camera:out.camera.position.toArray(),cameraDir:out.camera.getWorldDirection(v()).toArray()};
 if(cargo){
  const cargoBounds=boxLocal(cargo,inv),points=[];
  for(const m of meshList(cargo)){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(m.getVertexPosition(i,v()).applyMatrix4(m.matrixWorld).applyMatrix4(inv));}
  const low=Math.min(...points.map(q=>q.y)),bottom=points.filter(q=>q.y<=low+.024),down=vv(0,-1,0).applyQuaternion(boat.quaternion),gaps=[];
  for(const p of bottom){const o=vv(p.x,3,p.z).applyMatrix4(boat.matrixWorld);ray.set(o,down);ray.near=0;ray.far=5;
   const h=ray.intersectObjects(meshList(boat),false)[0];if(h)gaps.push((p.y-h.point.clone().applyMatrix4(inv).y)*boat.scale.x);}
  proof.cargo={world:cargo.position.toArray(),local:boat.worldToLocal(cargo.position.clone()).toArray(),anchor:anchor.toArray(),scale:cargo.scale.toArray(),riderClearance:(cargoBounds.min.z-riderBounds.max.z)*boat.scale.x,disjointFromRider:!cargoBounds.intersectsBox(riderBounds),gapMin:gaps.length?Math.min(...gaps):null,gapMax:gaps.length?Math.max(...gaps):null,visibility:visibility(meshList(cargo),160),paintVisibility:visibility(meshList(cargo).filter(m=>m.material?.name==='bridge_plaque | paint'),100)};
  if(carrier?.visible){const trayBounds=boxLocal(carrier,inv);proof.tray={bounds:trayBounds,disjointFromRider:!trayBounds.intersectsBox(riderBounds),riderClearance:(trayBounds.min.z-riderBounds.max.z)*boat.scale.x};}
 }
 return proof;
}
function vv(...a){return new T.Vector3(...a)}

for(const c of variants){
 const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===c.target);A(progress);const hunt=progress.beginHunt({id:c.name});A(hunt.ok);
 game.start(hunt.targetId,{},()=>null,{physicalFinish:c.physical,airControlMode:'keyboard'});
 const path=[],h=createHash('sha256'),mem={q:0},samples=[],seen=new Set(),actions=[];let prev='',last={};
 for(let i=0;i<120*91&&game.modelState().view==='run';i++){
  const ph=r.stage;if(ph!==prev){path.push([ph,r.t,r.s]);if(ph==='apron')game.choose(2);if(ph==='dock')game.choose(2);prev=ph;}
  const u=ph==='air'?air(r,c):ph==='land'?land(r,c.land??'bridge'):ph==='sea'?water(r,c):{};
  if(last.interact&&!u.interact)game.releaseControl('interact');if(last.brake&&!u.brake)game.releaseControl('brake');
  const actual=r.collisionRecoveryRead()?.contact?{gas:true}:u;
  game.update(DT,{...actual,airControlMode:'keyboard'});last=actual;
  if(r.stage==='sea'){
   const tags=[];if(!seen.has('entry'))tags.push('entry');
   if(r.pursuitRead()?.gap<8&&!seen.has('near'))tags.push('near');
   if(r.collisionRecoveryRead()?.contact&&!seen.has('contact'))tags.push('contact');
   for(const t of tags){seen.add(t);samples.push(actualCapture(t));if((t==='near'||t==='contact')&&game.canDriverView()){A(game.switchDriverView('normal'));samples.push(actualCapture(t+' bow'));A(game.switchDriverView('normal'));}}
  }
  h.update(JSON.stringify([r.t,r.location,r.v,r.rival(),r.collisionRecoveryRead()])+'\n');
 }
 const result=game.result();A(result,c.name);if(r.done&&r.collisionRecoveryRead()?.contact)samples.push(actualCapture('settled'));
 const receipt=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result}),repeat=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result});
 console.log(JSON.stringify({case:c.name,config:c,result,path,hash:h.digest('hex'),events:r.events,reward:receipt.reward,repeat:repeat.reward,balance:progress.getState().balance,collection:progress.getCollection(),samples}));
}
game.dispose();
