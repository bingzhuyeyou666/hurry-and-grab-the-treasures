import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {WorldPickupDrill} from './world-pickup-drill.mjs';
import {createDrivableGroundRegistry} from './drivable-ground-registry.mjs';
import {makeQuayBody} from './harbor/quay-wall-r24.mjs';
import {integratePortApproach} from './harbor/port-approach-r38.mjs';
const DT=1/60,radius=.229702034339716;
function start(){
 const road=createDrivableGroundRegistry(),v=integratePortApproach(makeQuayBody()).vertices;
 for(let i=0;i<v.length;i+=3){const p=v.slice(i,i+3).map(x=>x.p);if(p.every(q=>Math.abs(q[1]-2.98)<1e-6))road.tri(...p,'真实码头顶板');}
 road.seal();return new WorldPickupDrill(()=>0,road);
}
const advance=(m,n,input)=>{while(n--)m.step(DT,input)};
const count=(a,b)=>a.map((x,i)=>b[i]-x);
test('Original world pickup real committed wheel travel is signed, per wheel, and remains stationary through pause and actual stall',()=>{
 const m=start(),first=m.chassis.read();
 advance(m,40,{gas:true});const moved=m.chassis.read();
 for(const d of moved.wheelTravel)A(Math.abs(d-(moved.z-first.z))<1e-10);
 A.deepEqual(first.wheelTravel,[0,0,0,0]); // earlier reads are detached snapshots
 m.pause();advance(m,60,{});A.deepEqual(m.chassis.read(),moved);
 m.pause();advance(m,58,{brake:true});const parked=m.chassis.read();A.equal(parked.speed,0);
 m.releaseWorldBrake();advance(m,4,{});advance(m,80,{brake:true});const back=m.chassis.read();
 A(back.speed<0);A(count(parked.wheelTravel,back.wheelTravel).every(d=>d<-.7));
 m.releaseWorldBrake();advance(m,58,{gas:true,left:true});
 const turn=m.chassis.read(),d=count(back.wheelTravel,turn.wheelTravel);
 A(d[1]>d[0]+.08&&d[3]>d[2]+.08);
 advance(m,210,{gas:true});const stalled=m.chassis.read();
 A(stalled.stalled);A.equal(stalled.speed,0);advance(m,60,{gas:true});
 A.deepEqual(m.chassis.read().wheelTravel,stalled.wheelTravel);
});
test('Original pickup display reads the actual fixed-step odometry and measured radius independent of redraw count',()=>{
 const m=start(),core=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 const fn=core.slice(core.indexOf('function landActor(c,a,i,mode){'),core.indexOf('const tempQ='));
 const w=Function('mission','comfort','truckSteeringRotor','hasWorldPickup','assetDt',fn+'\nreturn landActor;')(m,{reduce:false},null,()=>true,DT);
 const o=new T.Group();o.wheels=['frontL','frontR','rearL','rearR'].map(n=>{const x=new T.Object3D();x.name=n;x.userData.rollingRadius=radius;o.add(x);return x});
 advance(m,40,{gas:true});
 w(o,m.player,0,'land');const a=o.wheels.map(x=>x.rotation.x);
 for(let i=0;i<100;i++)w(o,m.player,0,'land');
 A.deepEqual(o.wheels.map(x=>x.rotation.x),a);
 A(a.every(x=>Math.abs(x+m.chassis.read().wheelTravel[0]/radius)<1e-12));
 m.pause();advance(m,60,{});w(o,m.player,0,'land');
 A.deepEqual(o.wheels.map(x=>x.rotation.x),a);
 const fresh=start();w(o,fresh.player,0,'land');A(o.wheels.every(x=>Math.abs(x.rotation.x)<1e-12));
});
