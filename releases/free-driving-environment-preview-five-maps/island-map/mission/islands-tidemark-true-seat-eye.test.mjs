import {test} from 'node:test';import A from 'node:assert/strict';import * as T from 'three';
import {readFileSync} from 'node:fs';import {GLTFLoader}from 'three/addons/loaders/GLTFLoader.js';
import {createSkiView,SKI_EYE,SKI_LENS,SKI_IDLE_WATERLINE,TIDEMARK_SEATED_EYE,skiingEyes,seatedTidemarkEyes}from './ski-view.mjs';
globalThis.self=globalThis;globalThis.ProgressEvent??=class extends Event{};globalThis.createImageBitmap=async()=>({width:8,height:8,close(){}});
const loader=new GLTFLoader(),load=async n=>{const b=readFileSync(new URL('./fleet/'+n,import.meta.url));return await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')};
const [standing,footwell,ship]=await Promise.all(['hero.glb','hero-ski-footwell-r29.glb','tidemark-s.glb'].map(load));
const v=(...p)=>new T.Vector3(...p),from=(a,i)=>v(a.getX(i),a.getY(i),a.getZ(i));
const boat=ship.scene,rider=footwell.scene,si=standing.scene.getObjectByName('Hero_D'),ri=rider.getObjectByName('Hero_D');
boat.userData.tidemarkB03=true;boat.scale.setScalar(.64);rider.name='hero:ski';rider.visible=true;
function place(pitch,heading,roll,y){
 boat.position.set(751.5,y,455.5);boat.rotation.set(pitch,heading+Math.PI,roll,'YXZ');boat.updateMatrixWorld(true);
 const anchor=boat.getObjectByName('seat_driver'),q=anchor.getWorldQuaternion(new T.Quaternion());
 rider.position.copy(anchor.getWorldPosition(v()).add(v(0,.013,0).applyQuaternion(q)));rider.quaternion.copy(q);rider.scale.setScalar(.64);rider.updateMatrixWorld(true);
}
test('Tidemark first person uses corresponding real baked footwell eye without inheriting the boat roll or moving the game position',()=>{
 const a=si.geometry.attributes.position,b=ri.geometry.attributes.position;A.equal(a.count,b.count);A.equal(b.count,21306);
 standing.scene.updateMatrixWorld(true);const eyes=[];
 for(const x of [-.018,.018]){
  const hit=new T.Raycaster(v(x,1.65,-1),v(0,0,1),0,2).intersectObject(si,false)[0];A(hit);
  const ids=[hit.face.a,hit.face.b,hit.face.c],w=v();T.Triangle.getBarycoord(si.worldToLocal(hit.point.clone()),...ids.map(i=>from(a,i)),w);
  const [u,t,z]=ids.map(i=>from(b,i));eyes.push(v().addScaledVector(u,w.x).addScaledVector(t,w.y).addScaledVector(z,w.z));
 }
 const actual=eyes[0].clone().lerp(eyes[1],.5),my=v(...TIDEMARK_SEATED_EYE);
 A(Math.abs(actual.y-my.y)<.0002);A(Math.abs(actual.x-my.x)<.0002);A(actual.z-my.z>.025&&actual.z-my.z<.045);
 for(const [pitch,heading,roll,y]of [[0,0,0,.036],[.05,.8,-.17,.163],[-.03,-1.7,.171,-.013],[.01,2.9,0,.052]]){
  place(pitch,heading,roll,y);
  const p=Object.freeze({heading,roll,p:Object.freeze({x:751.5,y:.04,z:455.5})}),eye=v(),aim=v();
  A(seatedTidemarkEyes(eye,aim,p,rider));A(rider.worldToLocal(eye.clone()).distanceTo(my)<1e-10);
  const d=aim.clone().sub(eye);A(Math.abs(Math.atan2(d.x,d.z)-heading)<1e-10);A(Math.abs(d.y-SKI_LENS.lead*SKI_LENS.pitch)<1e-10);
  A.equal(p.p.y,.04);const camera=new T.PerspectiveCamera(SKI_LENS.fov,16/9,SKI_LENS.near,100);camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld(true);
  for(const [x,y]of [[0,0],[-.25,.2],[.25,.2],[0,.65]]){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x,y),camera);ray.near=camera.near;ray.far=10;A.equal(ray.intersectObjects([rider,boat],true).length,0)}
 }
});
test('Actual original camera branch selects the verified mounted model; legacy fallback and held low-speed inspection keep the original optics',()=>{
 const src=readFileSync(new URL('./main.js',import.meta.url),'utf8'),i=src.indexOf(" if(marine==='bow'){"),j=src.indexOf(" if(flightView==='cockpit'){",i);
 A(i>=0&&j>i);let block=src.slice(i,j);block=block.replace(/\breturn\s*\n \}/,'return skiViewAudit\n }');
 const invoke=Function('marine','modelMaps','skiView','SKI_IDLE_WATERLINE','mission','dt','comfort','skiingEyes','seatedTidemarkEyes','skiEye','skiAim','p','vehicleScale','cam','fleet','people','heldSkiInspect','SKI_LENS','SKI_EYE','SKI_INSPECT_DROP','look','mode','qa','v3','truckKey','let followHeading,followMode,snapNext,skiViewAudit;'+block);
 const heading=.8,p={heading,roll:.17,p:{x:751.5,y:.04,z:455.5}},view=createSkiView();view.toggle(true);place(.05,heading,-.17,.163);
 const run=(held,recognized,visible=true)=>{
  rider.visible=visible;boat.userData.tidemarkB03=recognized;
  const camera=new T.PerspectiveCamera(SKI_LENS.fov,16/9,SKI_LENS.near,100);
  const r=invoke('bow',[{5:boat}],view,SKI_IDLE_WATERLINE,{stage:'sea'},0,{reduce:false},skiingEyes,seatedTidemarkEyes,v(),v(),p,{5:.64},camera,{skiFootwell:true},[rider],held,SKI_LENS,SKI_EYE,.710,v(),'sea',true,x=>x.toArray(),()=> 'V');
  return {r,camera};
 };
 const normal=run(false,true),inspect=run(true,true);A(normal.r.mountedEye&&inspect.r.mountedEye);
 A.deepEqual(normal.r.eye,inspect.r.eye);A(normal.r.look[1]>inspect.r.look[1]);A(normal.camera.fov===64&&inspect.camera.fov===64);
 A(rider.worldToLocal(v(...normal.r.eye)).distanceTo(v(...TIDEMARK_SEATED_EYE))<1e-10);
 const legacy=run(false,false),hidden=run(false,true,false),eye=v(),aim=v();skiingEyes(eye,aim,p,view.heave,.64);
 A(!legacy.r.mountedEye&&!hidden.r.mountedEye);A.deepEqual(legacy.r.eye,eye.toArray());A.deepEqual(hidden.r.eye,eye.toArray());
 A.equal(p.p.y,.04);A.equal(p.heading,.8);
});
