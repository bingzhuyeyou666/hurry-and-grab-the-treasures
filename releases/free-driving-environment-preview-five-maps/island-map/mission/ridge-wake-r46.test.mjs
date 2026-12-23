import {test} from 'node:test';
import A from 'node:assert/strict';
import {WAKE46,RidgeWakeHistory} from './ridge/wake-history.mjs';
import {readFileSync} from 'node:fs';
const sim=(ticks,x,z,v=17.3,yaw=0,stage='sea',hit=null)=>({ticks,location:{x,z,yaw},stage,v,hit});
const marks=(w,t=w.tick)=>Array.from({length:WAKE46.cap},(_,i)=>w.at(t,i)).filter(Boolean);
test('Ascent/transfer and a motionless or adrift jet emit no powered wake',()=>{
 const w=new RidgeWakeHistory();
 for(let i=0;i<65;i++)w.observe(sim(i,0,-i*.14,17.3,0,'dock'));
 for(let i=65;i<190;i++)w.observe(sim(i,(i-65)*.015,-13,0));
 A.equal(w.emitted,0);A.deepEqual(marks(w),[]);
 for(let i=190;i<210;i++)w.observe(sim(i,(189-65)*.015,-13,17.3));
 A.equal(w.emitted,0);
});
test('World-space stern samples never rotate or translate with the later turning boat',()=>{
 const w=new RidgeWakeHistory();
 for(let i=0;i<91;i++)w.observe(sim(i,0,-i*.1375,16.5));
 const old=new Map(marks(w).map(s=>[s.tick,{...s}]));
 A.ok(old.size>=12);
 for(let i=91;i<146;i++)w.observe(sim(i,.055*(i-90),-i*.1375,16.5,-.19));
 const overlap=marks(w).filter(s=>old.has(s.tick));
 A.ok(overlap.length>10);for(const s of overlap)A.deepEqual(s,old.get(s.tick));
 A.ok(marks(w).at(-1).x>2.5);A.ok(marks(w).at(-1).yaw<-.22);
 A.ok(Math.abs(old.get(1).z+.1375-WAKE46.stern)<1e-8);
 for(const [i,s]of marks(w).entries())if(i>0)A.equal(s.tick-marks(w)[i-1].tick,WAKE46.period);
});
test('A stopped/hit or paused boat keeps only existing foam, which expires in world water',()=>{
 const w=new RidgeWakeHistory();
 for(let i=0;i<=100;i++)w.observe(sim(i,0,-i*.138,16.56));
 const oldCount=w.emitted, prior=marks(w).map(s=>({...s}));
 w.observe(sim(100,4,-19,12,-.45));
 A.deepEqual(marks(w),prior); // a repeated draw has no effect on the wake
 for(let i=101;i<=119;i++)w.observe(sim(i,0,-13.8,8.1,0,'sea',{id:'blocked'}));
 for(let i=120;i<=190;i++)w.observe(sim(i,0,-13.8,0));
 A.equal(w.emitted,oldCount);A.ok(marks(w).length>0);
 for(let i=191;i<274;i++)w.observe(sim(i,.03*(i-191),-13.8,0));
 A.equal(w.emitted,oldCount);A.deepEqual(marks(w),[]);
});
test('A long held run fits in bounded existing draw; retry and phase exits clear history',()=>{
 const w=new RidgeWakeHistory();
 for(let i=0;i<2500;i++)w.observe(sim(i,0,-i*.138,16.56));
 A.ok(w.emitted>340);A.ok(w.samples.length===WAKE46.cap&&marks(w).length<24);
 w.observe(sim(38,0,-156,13));A.equal(w.emitted,0);A.deepEqual(marks(w),[]);
 w.observe(sim(39,.01,-156.12,13));A.equal(w.emitted,1);
 w.observe(sim(40,0,-156,0,0,'won'));A.equal(w.emitted,0);A.deepEqual(marks(w),[]);
 const source=readFileSync(new URL('./ridge/wake-view.mjs',import.meta.url),'utf8');
 A.equal((source.match(/\bnew T\.InstancedMesh\(/g)||[]).length,1);
 A.match(source,/depthWrite:false/);A.match(source,/low\|\|reduce/);A.match(source,/lastTick===tick/);A.doesNotMatch(source,/side!==\(tick%2/);
});
