import {test} from 'node:test';
import A from 'node:assert/strict';
import {createWorldPickup} from './world-pickup.mjs';
import {WorldBikeMission} from './world-bike-route.mjs';
import {createDrivableGroundRegistry} from './drivable-ground-registry.mjs';
import {makeQuayBody} from './harbor/quay-wall-r24.mjs';
import {integratePortApproach} from './harbor/port-approach-r38.mjs';
const DT=1/60;
function localPark(kind){
 // Component fixture at the actual recorded legal berth, on original real
 // paving. The separate normal-entry replay establishes the route to it.
 const road=createDrivableGroundRegistry(),v=integratePortApproach(makeQuayBody()).vertices;
 for(let i=0;i<v.length;i+=3){const p=v.slice(i,i+3).map(q=>q.p);if(p.every(q=>Math.abs(q[1]-2.98)<1e-6))road.tri(...p,'真实码头顶板');}
 road.seal();
 const m=new WorldBikeMission({terrain:()=>-3,roadWorld:road});m.player.kind=kind;m.startRoad(m.player,'PD','P');
 m.enemy.kind=2;m.startRoad(m.enemy,'PD','P');m.enemy.p.set(900,3,540);m.enemyAtDock=true;
 const seed=kind===2?{x:752.1663052421688,z:425.41350678768623,h:.866}: {x:752.1813124769326,z:425.4022296975818,h:.8772998953921571};
 seed.y=2.98;
 if(kind===2){m.chassis=createWorldPickup(seed,p=>m.contact(p));m.worldPickup=true;m.applyPose();}
 else m.mountMoto(seed);
 m.stage='land';m.step(DT,{brake:true});A.equal(m.dockReady,true);
 return m;
}
const tick=(m,u,n=1)=>{for(let i=0;i<n;i++)m.step(DT,u);return m.player.speed};
for(const [kind,name,reverseSteps] of [[2,'pickup',21],[1,'motorcycle',23]]){
 test('Formal Islands '+name+' cannot turn an active throttle reversal through zero into a dock handoff',()=>{
  const m=localPark(kind);tick(m,{});
  tick(m,{reverse:true,brake:true},reverseSteps);
  A.ok(m.player.speed<-.034);A.equal(m.dockReady,false);
  const before=m.player.p.clone();tick(m,{gas:true,interact:true});
  A.equal(m.stage,'land');A.ok(Math.abs(m.player.speed)<.034);A.ok(m.player.p.distanceTo(before)>0);A.equal(m.dockReady,true);
  // A held confirmation is not a second edge when the actual brake stops.
  tick(m,{brake:true,interact:true},2);A.equal(m.stage,'land');A.equal(m.player.speed,0);
  tick(m,{brake:true});A.equal(m.dockReady,true);
  if(kind===2)tick(m,{gas:true,brake:true,interact:true});
  else{
   tick(m,{gas:true,brake:true,interact:true});A.equal(m.stage,'land');
   tick(m,{brake:true});tick(m,{brake:true,interact:true});
  }
  A.equal(m.stage,'dock');A.equal(m.events.filter(x=>x.type==='dock').length,1);A.equal(m.seaTicks,0);
 });
}
