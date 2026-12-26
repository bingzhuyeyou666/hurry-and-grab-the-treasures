import A from 'node:assert/strict';import * as T from 'three';import {createHash}from 'node:crypto';import {polar as map} from './island-map/mission/polar/map.mjs';import {makeScenario}from './island-map/mission/maps/session.mjs';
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

import {createProgress} from './island-map/mission/hub/progress.js';
const out={};
const renderer={domElement:{width:1280,height:720},shadowMap:{enabled:false},info:{render:{calls:0}},render(scene,camera){out.camera=camera;out.scene=scene},renderLists:{dispose(){}}};
let r;
class Actual extends map.Race{constructor(...x){super(...x);r=this}}
const game=await makeScenario(renderer,{...map,Race:Actual});
const cfg={target:'bridge_plaque',land:'scenic'};
const progress=Array.from({length:100},(_,i)=>createProgress({storage:null,requireHunt:true,random:()=>i/100})).find(p=>p.peekNextTarget().targetId===cfg.target);
A(progress);const hunt=progress.beginHunt({id:'polar-service-brake-evidence'});
const start=()=>game.start(cfg.target,{},()=>null,{airControlMode:'keyboard',airTurnScale:1.35});start();game.choose(2);
const samples=[],route=[],hash=createHash('sha256');let last={},oldPhase='';
const meshOn=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true};
function sample(label,drawAspect=16/9,reduce=false){
 game.draw(drawAspect,reduce,'low');
 const sc=out.scene,cam=out.camera;A(sc&&cam);sc.updateMatrixWorld(true);
 const group=sc.children.find(o=>o.getObjectByName('door_driver_hinge'));
 A(group,'actual stock pickup');const tail=[],front=new Set(),truckMeshes=[];
 group.traverse(o=>{if(o.isMesh){if(meshOn(o))truckMeshes.push(o);for(const m of Array.isArray(o.material)?o.material:[o.material]){
  if(m?.name==='vermillion tail')tail.push({mesh:o,mat:m});
  if(m?.name==='cyan guide lamps')front.add(m);
 }}});
 A.equal(tail.length,1);A.equal(front.size,1);
 const {mesh,mat}=tail[0],pos=mesh.geometry.attributes.position,index=mesh.geometry.index;
 const sides={L:{faces:0,frustum:0,unoccluded:0},R:{faces:0,frustum:0,unoccluded:0}};
 if(meshOn(mesh)&&r.stage==='land'&&game.modelState().driverEye==='chase'){
  for(let j=0;j<(index?.count??pos.count);j+=3){
   const tri=new T.Vector3();for(let i=0;i<3;i++)tri.add(new T.Vector3().fromBufferAttribute(pos,index?index.getX(j+i):j+i));
   const world=mesh.localToWorld(tri.multiplyScalar(1/3));
   const side=sides[group.worldToLocal(world.clone()).x<0?'L':'R'];side.faces++;
   if(world.clone().project(cam).toArray().some(v=>Math.abs(v)>1))continue;
   side.frustum++;const delta=world.clone().sub(cam.position),distance=delta.length();
   const hit=new T.Raycaster(cam.position,delta.normalize(),0,distance+.00001).intersectObjects(truckMeshes,false).find(h=>h.object.material?.transparent!==true);
   if(hit?.object===mesh&&Math.abs(hit.distance-distance)<.00002)side.unoccluded++;
  }
 }
 const lm=[...front][0],truck=r.polarTruck;
 samples.push({label,t:r.t,stage:r.stage,view:game.modelState().view,left:game.modelState().left,xyz:[r.location.x,r.location.y,r.location.z],v:r.v,
  wheel:truck?.steer??null,brakeIntent:truck?{...truck.brakeIntent}:null,hold:truck?.hold??null,hit:r.hit?.id??null,
  cabin:game.debug().driverShot?.cab??null,frame:game.debug().driverShot?.view??null,
  tail:{mesh:mesh.name,positions:pos.count,triangles:(index?.count??pos.count)/3,emissive:mat.emissive.toArray(),intensity:mat.emissiveIntensity,base:mat.color.toArray(),sides,visible:meshOn(mesh)},
  head:{emissive:lm.emissive.toArray(),intensity:lm.emissiveIntensity},camera:{eye:cam.position.toArray(),forward:cam.getWorldDirection(new T.Vector3()).toArray(),fov:cam.fov,aspect:cam.aspect},reduce});
}
function step(u){
 for(const k of ['gas','brake','interact','left','right','climb','descend'])if(last[k]&&!u[k])game.releaseControl(k);
 game.update(DT,{...u,airControlMode:'keyboard',airTurnScale:1.35});last=u;
 if(r.stage!==oldPhase){route.push([r.stage,r.t,r.s]);oldPhase=r.stage;}
 hash.update(JSON.stringify([r.t,r.stage,r.location,r.v,r.d,r.hit,r.events.length])+'\n');
}
function drive(u,n){for(let i=0;i<n;i++){step(u);A.equal(r.stage,'land');}}
sample('fresh-flight-stock');
for(let i=0;i<6000&&r.stage!=='land';i++)step(r.stage==='air'?flight(r,cfg):{});
A.equal(r.stage,'land');A.equal(r.passes,3);A(r.actualPark);sample('first-occupied-land');
drive({gas:true},70);sample('moving-throttle');
drive({},12);sample('passive-coast');
drive({brake:true},5);sample('service-brake');
sample('service-brake-narrow-reduce',.8,true);
drive({gas:true,brake:true},7);sample('dual-pedal-service-brake');
drive({brake:true},42);sample('held-stop');A.equal(r.v,0);
drive({},2);sample('release-stationary');
drive({brake:true},10);sample('new-brake-before-reverse');
drive({brake:true},45);sample('actual-reverse-thrust');A(r.v<-.2);
drive({},5);sample('reverse-coast');A(r.v<-.1);
drive({brake:true},3);sample('service-brake-while-reversing');
drive({},1);drive({gas:true},100);sample('forward-again');
drive({brake:true},6);sample('before-pause-brake');
game.releaseControl();last={};A(game.pause());sample('actual-pause-release');
const frozen={t:r.t,location:{...r.location},v:r.v};game.update(.1,{gas:true,brake:true});
A.deepEqual({t:r.t,location:r.location,v:r.v},frozen);A(game.resume());sample('continued-no-brake');
drive({},2);sample('continued-coasting');
const mem={q:0};
for(let i=0;i<5000&&r.stage==='land';i++)step(land(r,cfg,mem));
A.equal(r.stage,'dock');A(r.actualDock);sample('actual-confirmed-dock');
for(let i=0;i<1000&&r.stage==='dock';i++)step({});
A.equal(r.stage,'sea');sample('actual-sea-no-feedback');
for(let i=0;i<11000&&!r.done;i++)step({});
const result=game.result();A.equal(result?.outcome,'lost');
const settled=progress.settleRun({id:hunt.id,targetId:hunt.targetId,...result});
A.equal(settled.reward,0);const replay=progress.beginHunt({id:'same-target-polar-service-brake',retryOf:hunt.id});A.equal(replay.targetId,hunt.targetId);
start();sample('same-target-retry-stock');A.equal(r.t,0);
console.log(JSON.stringify({samples,route,actualPark:true,actualDock:true,result,reward:settled.reward,balance:progress.getState().balance,collection:progress.getCollection().discovered,sameTargetRetry:replay.targetId===hunt.targetId,physicalHash:hash.digest('hex')}));
game.dispose();
