import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Mission} from './rules.mjs';
import {QUAY_BODY} from './harbor/quay-wall-r24.mjs';
const pos=(a,kind,x,y,z,h=0)=>{a.kind=kind;a.p.set(x,y,z);a.heading=h;a.speed=0;return a;};
test('Actual land-to-dock transition preserves two distinct frozen full-size land actor transforms through sea and pause',()=>{
 const m=new Mission(),y=QUAY_BODY.y1;
 m.setStage('land');const a=pos(m.player,1,752.18,y+.038,425.40,.88),b=pos(m.enemy,2,756.73,y+.072,426.07,1.87);
 a.bikeVisual={y:y+.021,pitch:.009,travel:26.8,walking:false};a.frontSteer=.03;b.pickupWheelTravel=[3,4,5,6];
 m.setStage('dock'); const saved=m.parkedLandVehicles;A.equal(saved.length,2);A.deepEqual(saved.map(q=>q.index),[0,1]);A.deepEqual(saved[0].p.toArray(),a.p.toArray());A.deepEqual(saved[1].p.toArray(),b.p.toArray());
 A.notEqual(saved[0].p,a.p);A.notEqual(saved[0].bikeVisual,a.bikeVisual);A.notEqual(saved[1].pickupWheelTravel,b.pickupWheelTravel);
 const before=JSON.stringify(saved);m.initSea(754,446,0,749,444,0);A.equal(m.player.kind,5);A.equal(m.enemy.kind,5);a.bikeVisual.travel=99;b.pickupWheelTravel[0]=99;
 A.equal(m.parkedLandVehicles,saved);A.equal(JSON.stringify(saved),before);m.pause();A.equal(m.stage,'paused');m.pause();A.equal(m.stage,'sea');A.equal(JSON.stringify(saved),before);
 m.setStage('lost');m.retry();A.equal(m.stage,'sea');A.equal(JSON.stringify(saved),before);m.reset();A.equal(m.parkedLandVehicles,null);
});
test('A fresh direct water entry and non-quay dummy do not manufacture parked land vehicles',()=>{
 const m=new Mission();m.initSea(754,446,0,749,444,0);A.equal(m.parkedLandVehicles,null);
 m.reset();m.setStage('land');pos(m.player,2,752.16,3.037,425.42,.94);pos(m.enemy,2,900,3,540);m.setStage('dock');
 A.deepEqual(m.parkedLandVehicles.map(a=>a.index),[0]);m.reset();m.setStage('land');pos(m.player,2,752.16,0,425.42);pos(m.enemy,0,756.74,3.037,426.07);m.setStage('dock');A.deepEqual(m.parkedLandVehicles,[]);
});
test('Only retained actual parked actors are rendered at their saved transforms, never instead of live boats or a practice sentinel',()=>{
 const src=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 const x=src.indexOf(" if(mission.parkedLandVehicles&&"),y=src.indexOf(" if(sternStop)skiFailure.paint",x);A(x>=0&&y>x);
 const models=Array.from({length:2},()=>({1:{visible:false,position:{x:0,z:0},rotation:{y:0}},2:{visible:false,position:{x:0,z:0},rotation:{y:0}},5:{visible:true,position:{x:749,z:444}}}));
 const contacts=Array.from({length:2},()=>({visible:false,position:{set(){}},rotation:{y:0},scale:{set(){}}}));
 const parkedLandVehicles=[{index:0,kind:1,p:{x:752.18,z:425.40}},{index:1,kind:2,p:{x:756.73,z:426.07}}];
 const paint=Function('mission','mode','practice','modelMaps','contacts','landActor',src.slice(x,y));
 const landActor=(c,a,i,mode)=>{A.equal(mode,'dock');c.position={...a.p};};
 paint({parkedLandVehicles},'sea',true,models,contacts,landActor);A(models[0][1].visible);A(!models[1][2].visible);A(models[0][5].visible);
 paint({parkedLandVehicles},'lost',null,models,contacts,landActor);A(models[1][2].visible);A(models[1][5].visible);A.equal(models[1][2].position.x,756.73);
 models[1][2].visible=false;paint({parkedLandVehicles},'land',null,models,contacts,landActor);A(!models[1][2].visible);
});
