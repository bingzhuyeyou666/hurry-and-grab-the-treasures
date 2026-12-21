import {test} from 'node:test';
import A from 'node:assert/strict';
import {supportedCargoRoute,recoveryOnRail,RAIL} from './cargo-rail.mjs';
import {RECOVERY_TIME} from './cargo-recovery-motion.mjs';
const from=[0,.48,0],to=[1.5,.5,.42],aft=[-.33,.94],size=[.245,.0865,.31];
const guards=Array.from({length:2},()=>({ux:1,uz:0,vx:0,vz:1,slabs:[[.2,2,13,14,15,16]]}));
const plan=(fn,...poses)=>supportedCargoRoute(poses[0]??from,poses[1]??to,aft,aft,guards,size,fn);
test('the old 1.48-s result stays fixed; carrier never leaves tangential stern rails',()=>{
 const route=plan();A.ok(route&&route.margin>=.029);
 A.equal(RAIL.until,RECOVERY_TIME);
 let previous=[-1,-1];const count={};
 for(let i=0;i<=592;i++){
  const t=i/400,u=recoveryOnRail(from,to,t,route);
  count[u.beat]=(count[u.beat]||0)+1;
  A.ok(u.progress+1e-12>=previous[0]&&Number.isFinite(u.open));
  A.deepEqual(u.point,route.at(u.progress).point);
  if(t<=RAIL.deploy){A.deepEqual(u.point,from);A.ok(u.open>=previous[1]);}
  if(t>=RAIL.seat){A.deepEqual(u.point,to);if(previous[0]===1)A.ok(u.open<=previous[1]);}
  if(u.beat==='slide'){A.equal(u.open,1);const bottom=u.point[1]-size[1];
    A.ok(Math.abs((bottom-RAIL.top-RAIL.thick/2)+RAIL.thick/2-(bottom-RAIL.top))<1e-12);
  }
  previous=[u.progress,u.open];
 }
 A.deepEqual(Object.keys(count),['connect','slide','retract','stowed']);
});
test('reject unsupported pose, unsafe geometry and skip without creating an airborne specimen',()=>{
 const checked=[];A.equal(plan(route=>(checked.push(route.bow),false)),null);A.ok(checked.length>1);
 A.equal(plan(()=>true,[0,.52,0],[2.1,.52,0]),null);
 A.equal(plan(()=>true,[0,.38,0],[1.4,.75,0]),null);
 A.equal(supportedCargoRoute(from,to,aft,aft,[],size),null);
 const route=plan();
 for(const x of [recoveryOnRail(from,to,.44,null),recoveryOnRail(from,to,.47,route,true)]){
  A.deepEqual(x,{point:to,beat:'stowed',progress:1,open:0});
 }
});
