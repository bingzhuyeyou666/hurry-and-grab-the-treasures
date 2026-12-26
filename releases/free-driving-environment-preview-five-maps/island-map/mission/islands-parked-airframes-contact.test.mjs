import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeParkedAirframeContactFactory} from './islands-parked-airframes-contact.mjs';
import {parkedBikeChase} from './islands-parked-bike-chase.mjs';

// Actual existing stock meshes and actual before/after coordinates from
// the normal White Tower third-circle original game replay. The unit test
// complements, not substitutes for, the real driver and scene integration.
// CPU texture placeholders are used only for loader metadata; mesh buffers are unmodified.
globalThis.self=globalThis;globalThis.ProgressEvent??=class{};globalThis.createImageBitmap??=async()=>({width:256,height:256,close(){}});
const mesh=async (name,scale)=>{const b=readFileSync(new URL('./fleet/'+name,import.meta.url));
 const a=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),o=(await new GLTFLoader().parseAsync(a,'')).scene;
 o.scale.setScalar(scale);return o;};
const [player,rival,bike,pickup]=await Promise.all([mesh('air-A.glb',.78),mesh('air-A.glb',.78),mesh('road-moto.glb',.66),mesh('fjordline-s.glb',.394)]);
const models=[{0:player,1:bike,2:pickup},{0:rival}];
const north=[{index:0,p:new Vector3(192,2.817,304.35),heading:Math.PI,pitch:0,roll:0,canopyOpen:true},
 {index:1,p:new Vector3(192,2.803904,291.2),heading:0,pitch:0,roll:0,canopyOpen:false}];
const south=[{index:0,p:new Vector3(192,2.817,317.65),heading:0,pitch:0,roll:0,canopyOpen:true},
 {index:1,p:new Vector3(192,2.803904,291.2),heading:0,pitch:0,roll:0,canopyOpen:false}];
const ground={y:3,front:3,back:3};
const spawn={x:192.1303983078994,z:310.569307207749,h:1.2768056103333512,roll:0,wheel:0,signedTravel:0};
const oldBike={x:190.40400188862452,z:308.7959192523365,h:-.33278365827035516,roll:0,wheel:0,signedTravel:-2.6493333333333347};
const oldPickup={x:189.92859315702515,z:308.3240780371653,h:-.1852376418381091,roll:-.005254105148137132,wheel:.538125,wheelTravel:[-3.289401180224118,-4.290924973587292,-2.7679613136152086,-3.935026437593133]};
test('Real original White Tower parked meshes do not occupy the legitimate vehicle start, but catch both recorded previous surface crossings',()=>{
 const factory=makeParkedAirframeContactFactory(models);A.equal(typeof factory,'function');
 const before=player.visible;
 // Later camera presentation/door/scene position cannot change the captured physical source.
 player.visible=false;player.position.set(500,99,-500);
 const active=factory(north);
 for(const k of [1,2])A.equal(active.at(spawn,k,ground,spawn),null);
 for(const [k,p] of [[1,oldBike],[2,oldPickup]]){
  const hit=active.at(p,k,ground,p);A(hit&&hit.id==='parked-player-airframe'&&hit.point.every(Number.isFinite));
 }
 const near=active.stats();A.equal(near.staticBuilds,1);A.equal(near.vehicleBuilds,2);
 for(let i=0;i<8;i++)A.equal(active.at({...spawn,x:260+i},2,ground,spawn),null);
 A.equal(active.stats().poseQueries,near.poseQueries);A.equal(active.stats().staticBuilds,near.staticBuilds);
 const other=factory(south);A.equal(other.at(oldBike,1,ground,oldBike),null);
 A.equal(other.at(oldPickup,2,ground,oldPickup),null);
 player.visible=before;player.position.set(0,0,0);
});

test('Actual parked plane intersects a recorded chase camera line, not the nearby unobstructed normal departure line',()=>{
 const active=makeParkedAirframeContactFactory(models)(north);
 const eye=new Vector3(190.61979953250585,4.643,306.2553858459148),pivot=new Vector3(190.44300900647693,3.913,309.2847067416322);
 const hit=active.cameraRay(eye,pivot);A(hit&&hit.index===0&&hit.distance>0&&hit.distance<.3);
 A(active.cameraNear([eye,pivot]));A.equal(active.cameraRay(new Vector3(196,4.64,311),new Vector3(199,3.9,311)),null);
 A.equal(active.cameraNear([new Vector3(220,4,310),new Vector3(222,3.9,310)]),false);
});

test('The stock plane chase correction preserves nominal clear view and returns an actual clear framed eye for the recorded obstruction',()=>{
 const physical=makeParkedAirframeContactFactory(models)(north);
 const safe=new Vector3(196,4.64,311),look=new Vector3(202,3.9,311),pivot=new Vector3(199,3.9,311);
 A.equal(parkedBikeChase({physical,nominal:safe,aim:look,eye:safe,look,previous:safe,anchors:[pivot],heading:Math.PI/2}),null);
 const eye=new Vector3(190.61979953250585,4.643,306.2553858459148);
 const target=new Vector3(190.1924539576072,2.8129999999999997,313.79278511548455);
 const body=new Vector3(190.44300900647693,3.913,309.2847067416322);
 const view=parkedBikeChase({physical,nominal:eye,aim:target,eye,look:target,previous:null,anchors:[body],heading:-.06609846761923503});
 A(view?.eye&&!view.unresolved&&view.eye.distanceTo(eye)<2);
 A.equal(physical.cameraRay(view.eye,body),null);A.equal(physical.cameraRay(view.eye,target),null);
 A.deepEqual(eye.toArray(),[190.61979953250585,4.643,306.2553858459148]);
});
