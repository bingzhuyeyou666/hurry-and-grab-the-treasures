import test from 'node:test';
import A from 'node:assert/strict';
import {createDrivableGroundRegistry} from './drivable-ground-registry.mjs';
import {makeQuayBody} from './harbor/quay-wall-r24.mjs';
import {integratePortApproach} from './harbor/port-approach-r38.mjs';
import {WorldPickupDrill} from './world-pickup-drill.mjs';

const DT=1/60;
function start(wet=false,site='真实码头顶板'){
 const road=createDrivableGroundRegistry(),v=integratePortApproach(makeQuayBody()).vertices;
 for(let i=0;i<v.length;i+=3){const p=v.slice(i,i+3).map(q=>q.p);if(p.every(q=>Math.abs(q[1]-2.98)<1e-6))road.tri(...p,site);}
 A.equal(road.seal().tris,62);
 const m=new WorldPickupDrill(()=>0,road);
 m.setRainyQuay(wet);
 return m;
}
function use(m,input,n){
 let stop=null,block=null;
 for(let i=1;i<=n;i++){
  m.step(DT,input);
  const p=m.chassis.read();
  if(p.speed===0&&stop===null)stop=i;
  if(p.blocked)block=p.blocked;
 }
 return {p:m.chassis.read(),stop,block};
}
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
test('on the exact original quay from matching speed, the wet pickup takes longer to brake without automatically reversing',()=>{
 const dry=start(),wet=start(true);
 const a=use(dry,{gas:true},58),b=use(wet,{gas:true},58);
 A.deepEqual(a,b);A.equal(a.p.speed,2.56);
 const d=use(dry,{brake:true},80),w=use(wet,{brake:true},80);
 A.equal(d.stop,42);A.equal(w.stop,51);
 A.equal(d.p.speed,0);A.equal(w.p.speed,0);A.equal(w.block,null);
 A.ok(distance(a.p,w.p)>1.20*distance(a.p,d.p));
 A.equal(w.p.h,b.p.h);
 A.equal(wet.dockReady,false);use(wet,{brake:true,interact:true},1);A.equal(wet.stage,'land');
 use(dry,{},4);use(wet,{},4);
 const dr=use(dry,{brake:true},65),wr=use(wet,{brake:true},65);
 A.equal(dr.p.speed,-.92);A.equal(wr.p.speed,dr.p.speed);
 A.ok(Math.abs(distance(d.p,dr.p)-distance(w.p,wr.p))<1e-10);
});
test('steering remains free and keeps mechanical wheel angle; wet high-speed yaw is smaller',()=>{
 const a=start(),b=start(true);
 A.deepEqual(use(a,{right:true},40),use(b,{right:true},40));
 A.deepEqual(use(a,{},40),use(b,{},40));
 A.deepEqual(use(a,{gas:true},58),use(b,{gas:true},58));
 const turn={gas:true,right:true};
 const d=use(a,turn,21),w=use(b,turn,21);
 A.equal(d.p.wheel,w.p.wheel);A.equal(d.p.speed,w.p.speed);
 A.ok(w.p.h<-.08&&Math.abs(w.p.h)<Math.abs(d.p.h)*.86);
 A.ok(w.p.x<b.driveStart.x&&w.p.z>b.driveStart.z&&w.block===null);
 const hit=use(b,{brake:true},48);
 A.match(hit.block,/^quay-bollard/);A.equal(hit.p.speed,0);A.equal(b.stage,'land');
});
test('rain flag by itself cannot change physics on an untagged physical surface',()=>{
 const dry=start(false,'another existing floor label'),wet=start(true,'another existing floor label');
 for(const [n,u] of [[58,{gas:true}],[17,{gas:true,right:true}],[80,{brake:true}],[5,{}],[28,{brake:true}]])
  A.deepEqual(use(dry,u,n),use(wet,u,n));
});
test('same legal manual route parks in the actual dock and boards under both clear and wet practice',()=>{
 for(const wet of [false,true]){
  const m=start(wet);
  for(const [n,cmd] of [[42,{gas:true}],[55,{brake:true}],[2,{}],[240,{brake:true,left:true}],[140,{brake:true}],[28,{}]]){
   const p=use(m,cmd,n);A.equal(p.block,null);A.equal(m.stage,'land');
  }
  A.equal(m.chassis.read().speed,0);A.equal(m.stalled,null);A.equal(m.dockReady,true);
  m.step(DT,{interact:true});
  A.equal(m.stage,'dock');A.equal(m.seaTicks,0);
 }
});
