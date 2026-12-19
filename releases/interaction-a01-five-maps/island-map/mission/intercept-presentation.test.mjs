import {test} from 'node:test';
import A from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {freshIntercept,DEPLOY} from './tidal/intercept.mjs';
import {MOTION,propMotion,seatPoint,interceptRead} from './tidal/intercept-presentation.mjs';
const V=(...v)=>new Vector3(...v);
const at=(ticks=250,settings={})=>{
 const marked=6200,time=ticks/120;
 const r={stage:'sea',sea:'ocean',ticks:marked+ticks,t:51+time,s:402+time*13,hit:null};
 r.intercept={...freshIntercept(true,'fixture'),phase:ticks>=270?'live':'warning',marked,kind:'barrier',side:-1,x:-2.6,s:467.5,serial:1,...settings};
 return r;
};
test('both visual endpoints are in original boat and stationary forecast, with no rule writes',()=>{
 const q=at(),k=interceptRead(q),h=JSON.stringify(q);
 const anchor=[-.7086913,.2823849,.2150139],launch=seatPoint(V(),k.handoff,anchor);
 const b=new Group();b.position.set(k.handoff.x,k.handoff.y,-k.handoff.s);b.scale.setScalar(.64);b.rotation.set(0,k.handoff.yaw,k.handoff.lean,'YXZ');
 const p=V(anchor[0],.775+anchor[1]+.013/.64,.413+anchor[2]);b.localToWorld(p);
 A.ok(p.distanceTo(launch)<1e-12);
 A.ok(launch.z < -486&&launch.y>.50);const next=at(270);
 const m=propMotion(V(),interceptRead(next),launch,null,.2);
 A.deepEqual(m.xyz.toArray(),[q.intercept.x,MOTION.seaY,-q.intercept.s]);A.equal(m.scale,1);A.equal(JSON.stringify(q),h);
});
test('release recomputes the same world point when first painted at different ticks',()=>{
 const atEarly=interceptRead(at(124)),atLate=interceptRead(at(238)),held=interceptRead(at(30));
 A.ok(Math.abs(atEarly.releaseTime-atLate.releaseTime)<1e-12);A.ok(Math.abs(held.releaseTime-atLate.releaseTime)<1e-12);
 const p=seatPoint(V(),atEarly.handoff,[-.71,.282,.214]),q=seatPoint(V(),atLate.handoff,[-.71,.282,.214]);
 A.ok(p.distanceTo(q)<1e-11);
 const a=propMotion(V(),atEarly,p,p,.35),b=propMotion(V(),atLate,p,null,.35);
 A.ok(a.xyz.distanceTo(p)<1e-5&&b.xyz.distanceTo(p)>6);A.ok(b.scale>a.scale&&b.scale<1.000001);
});
test('pause samples, quiet mode, warning route exclusions and cleanup cannot leave an extra object',()=>{
 const r=at(140),a=interceptRead(r),b=interceptRead(r),q=interceptRead(r,true);
 A.deepEqual(a,b);
 A.equal(Math.abs(q.pose.yaw),0);A.equal(Math.abs(q.pose.lean),0);A.equal(propMotion(V(),q,V(0,0,1)),null);
 const active=interceptRead(at(270),true);A.ok(active.phase==='station'&&propMotion(V(),active,V(0,0,0)));
 for(const phase of ['skip','hit','clear','idle'])A.equal(interceptRead(at(12,{phase})),null);
 for(const other of [{stage:'dock'},{stage:'lost'},{sea:'lock'}])A.equal(interceptRead({...r,...other}),null);
 A.equal(interceptRead(at(20,{enabled:false})),null);
});
