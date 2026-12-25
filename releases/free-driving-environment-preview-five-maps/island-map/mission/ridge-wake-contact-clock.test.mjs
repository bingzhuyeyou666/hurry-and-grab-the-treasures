import {test} from 'node:test';
import A from 'node:assert/strict';
import * as T from 'three';
import {WAKE46,RidgeWakeHistory,ridgeWakeTick} from './ridge/wake-history.mjs';
import {ridgeWake} from './ridge/wake-view.mjs';
const snapshot=(ticks,x,z,v=17.3,physicalRecovery=null,stage='sea')=>({ticks,location:{x,z,yaw:0},stage,v,hit:null,physicalRecovery});
const contact={method:'item'};
test('Accepted real contact uses only the advancing solver clock, keeps old water parcels and emits no new powered wake',()=>{
 const w=new RidgeWakeHistory();for(let i=0;i<=100;i++)w.observe(snapshot(i,0,-i*.144));
 const emitted=w.emitted,original=w.samples.map(s=>({...s}));A(w.engaged);
 w.observe(snapshot(100,0,-14.4,17.3,{contact,ticks:0}));A(!w.engaged);A.equal(w.emitted,emitted);
 for(let n=1;n<=WAKE46.life+1;n++){const r=snapshot(100,.002*n,-14.4-Math.min(2,n*.03),17.3*Math.exp(-n/30),{contact,ticks:n});w.observe(r);A.equal(r.ticks,100);A.equal(ridgeWakeTick(r),100+n);A(!w.engaged);A.equal(w.emitted,emitted);A.deepEqual(w.samples,original);}
 A.equal(Array.from({length:WAKE46.cap},(_,i)=>w.at(w.tick,i)).filter(Boolean).length,0);
 const fresh=snapshot(1,0,0);w.observe(snapshot(100,0,-17,0,{contact,ticks:WAKE46.life+2},'won'));A.equal(w.emitted,0);w.observe(fresh);A.equal(w.tick,1);
});
test('Actual Three instanced wake drops the near-stern powered strip and fades using the same solver tick; duplicate paused draws are identical',()=>{
 const world=new T.Scene(),w=ridgeWake(world);for(let i=0;i<=100;i++)w.observe(snapshot(i,0,-i*.144));
 const before=snapshot(100,0,-14.4);w.draw(before,false,'standard',false);const mesh=w.displayMesh,old=w.debug(),last=mesh.count;A(old.engaged);A(last>3);
 const hit=snapshot(100,0,-14.4,17.3,{contact,ticks:0});w.observe(hit);w.draw(hit,false,'standard',false);A.equal(mesh.count,last-3);A(!w.debug().engaged);
 for(let n=1;n<=75;n++)w.observe(snapshot(100,0,-14.4-n*.04,7,{contact,ticks:n}));
 const current=snapshot(100,0,-17.4,7,{contact,ticks:75});w.draw(current,false,'standard',false);A(w.debug().marks.length<old.marks.length);A(w.debug().marks.every(s=>old.marks.some(a=>a.tick===s.tick&&a.x===s.x&&a.z===s.z)));
 const exact=[...mesh.instanceMatrix.array,...mesh.geometry.attributes.wash.array];w.draw(current,false,'standard',false);A.deepEqual([...mesh.instanceMatrix.array,...mesh.geometry.attributes.wash.array],exact);
 for(let n=76;n<=WAKE46.life+1;n++)w.observe(snapshot(100,0,-17,0,{contact,ticks:n}));w.draw(snapshot(100,0,-17,0,{contact,ticks:WAKE46.life+1}),false,'low',true);A.equal(mesh.count,0);A(!mesh.visible);A.equal(w.debug().emitted,old.emitted);
});
