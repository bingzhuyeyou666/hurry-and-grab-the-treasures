import test from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './ridge/sim.mjs';
import {STRIP,flightMarkers} from './ridge/ridge-world-flight.mjs';
import {ridgeWheelSupports} from './ridge/runway-wheel-support.mjs';
import {RIDGE_PARK,ridgeTruckCanPark} from './ridge/ridge-free-pickup.mjs';
import {DT,V,course,point,advisory} from './ridge/routes.mjs';
await initPhysics();
// Actual Cloud Ridge free flight, genuine three marker route and wheel support.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ang=x=>Math.atan2(Math.sin(x),Math.cos(x));
const ctrl=(r,t,de=.030,s=0)=>{const e=ang(t-r)-s;return {left:e>de,right:e<-de}};
const head=(x,z,X,Z)=>(Math.atan2(x-X,z-Z));
function flight(r,c){
 const f=r.ridgePlane;
 if(f.park)return {interact:true};
 if(f.ground){
  const cap=clamp(Math.sqrt(Math.max(0,f.z-(c.keyboard?14.0:12.25))*27),.096,8.0);
  return {...ctrl(f.yaw,head(f.x,f.z,0,f.z-4.5),.016,-f.turn*.12),gas:f.z>(c.keyboard?14.05:12.3)&&f.v<cap-.07,brake:f.v>cap+.045};
 }
 const n=f.beacons.findIndex(k=>k===null),g=flightMarkers[n];
 const x=g?.x??0,z=g?.z??(f.z-clamp(f.z-12,9,33)), alt=g?g.y-1.077:(STRIP.floor-.58)+clamp((f.z-(c.keyboard?63:57))/99,0,1)**1.45*37.7;
 const dy=clamp((alt-f.y)*1.36,-13.2,11.3);
 const speed=g?(n===0?22.5:28):f.z>94?18.0:f.z>59?17.5:(c.keyboard?13.2:16.0);
 const need=head(f.x,f.z,x,z);
 return {...ctrl(f.yaw,need,.013,-f.turn*.16),gas:f.v<speed-.19,brake:f.v>speed+.15,climb:f.dy<dy-.25,descend:f.dy>dy+.25};
}
const landTable={};
for(const id of ['scenic','switchback'])landTable[id]=Array.from({length:Math.ceil(course[id][1]*3)+1},(_,j)=>point(id,Math.min(j/3,course[id][1])));
function land(r,c,d){
 const id=c.land==='switchback'?'switchback':'scenic',p=r.location,t=landTable[id];
 const w=Math.floor(d.q*3),a=Math.max(0,w-7),b=Math.min(t.length-1,w+50);
 let sel=w,best=1e9;
 for(let i=a;i<=b;i++){const o=t[i],test=(o.x-p.x)**2+(o.z-p.z)**2+(o.y-p.y)**2;if(test<best){best=test;sel=i;}}
 d.q=sel/3;
 const s=-p.z,remain=136.65-s, look=clamp(Math.abs(r.v)*.42+1.65,2.7,7.6);
 const destination=point(id,Math.min(course[id][1],d.q+look,course[id][1]-(139-136.65)));
 const th=head(p.x,p.z,destination.x,destination.z);
 const cap=clamp(Math.sqrt(Math.max(0,remain-.25)*23),.144,(d.q<40||remain<8)?7.0:id==='scenic'?13.9:Math.min(14.9,advisory(id,d.q+1.9)));
 return {...ctrl(p.yaw,th,.020,-.14*(r.ridgeTruck?.steer??0)),gas:remain>.17&&r.v<cap-.16,brake:r.v>cap+.10,
  interact:s>=134.78&&s<138.35&&Math.abs(p.x)<1.48&&Math.abs(p.y-V)<.20&&Math.abs(r.v)<.12};
}

const create=()=>new Race({freeFlight:true,freeWater:true,freeTruck:true});
const tick=(r,u={})=>r.step({...u,airControlMode:'keyboard'});
function runway(r){
 r.choose(2);
 for(let i=0;i<120*40&&r.stage==='air';i++){
  if(r.ridgePlane.park){for(let j=0;j<24;j++)tick(r);if(r.ridgePlane.park&&r.ridgePlane.v===0)break}
  tick(r,{...flight(r,{}),interact:false});
 }
 A.equal(r.stage,'air');A(r.ridgePlane.park&&r.ridgePlane.ground);A.equal(r.v,0);A.equal(r.passes,3);
 const support=ridgeWheelSupports(r.ridgePlane);A(support?.wheels.every(w=>Math.abs(w.gap)<=.006));
}
function parkedLand(r,mem){
 let last={};
 for(let i=0;i<120*60&&r.stage==='land';i++){
  if(ridgeTruckCanPark(r)){r.releaseControl('brake');r.releaseControl('interact');for(let j=0;j<24;j++)tick(r);if(ridgeTruckCanPark(r)&&r.v===0)return}
  const u={...land(r,{},mem),interact:false};if(last.brake&&!u.brake)r.releaseControl('brake');tick(r,u);last=u;
 }
 throw Error('B2 not reached by actual independent motion '+JSON.stringify({stage:r.stage,t:r.t,s:r.s,v:r.v,loc:r.location,contact:r.ridgeTruck?.contact,hit:r.hit,mem}));
}
test('Cloud Ridge supported aircraft will not hand off while intentionally beginning to roll; fresh stopped press preserves three real wheel contacts',()=>{
 const r=create();try{
  runway(r);const base={...r.location};
  tick(r,{gas:true,interact:true});A.equal(r.stage,'air');A(r.v>0&&r.location.z<base.z);A.equal(r.actualPark,null);
  for(let i=0;i<24;i++)tick(r,{interact:true});
  A.equal(r.stage,'air');A.equal(r.v,0);A(r.ridgePlane.park);
  tick(r);const stopped={...r.location};
  const support=ridgeWheelSupports(r.ridgePlane);A(support?.wheels.every(w=>Math.abs(w.gap)<=.006));
  tick(r,{interact:true});A.equal(r.stage,'apron');A.deepEqual(r.actualPark,stopped);
  A.equal(r.events.filter(e=>e.id==='apron').length,1);
 }finally{r.free()}
});
test('Cloud Ridge pickup from actual legal scenic path can drive back out of B2 and repark; throttle, reverse and stale confirmation do not seize driving',()=>{
 const r=create(),mem={q:0};try{
  runway(r);tick(r,{interact:true});while(r.stage==='apron')tick(r);A.equal(r.stage,'land');parkedLand(r,mem);
  const base=r.s;
  tick(r,{gas:true,interact:true});A.equal(r.stage,'land');A(r.v>0&&r.s>base);
  for(let i=0;i<24;i++)tick(r,{interact:true});
  A.equal(r.stage,'land');A.equal(r.v,0);
  tick(r);r.releaseControl('brake');
  for(let i=0;i<31;i++)tick(r,{brake:true});
  A(r.v<0);tick(r,{brake:true,interact:true});A(r.v<0);A.equal(r.stage,'land');A(!ridgeTruckCanPark(r));
  for(let i=0;i<360&&r.s>=RIDGE_PARK.back-.20;i++)tick(r,{brake:true,interact:true});
  A(r.s<RIDGE_PARK.back&&r.stage==='land');tick(r);r.releaseControl('brake');r.releaseControl('interact');
  for(let i=0;i<600&&r.v<0;i++)tick(r);
  A.equal(r.v,0);A(r.s<RIDGE_PARK.back);tick(r,{interact:true});A.equal(r.stage,'land');
  // We backed straight out with the original valid heading. Drive
  // straight back rather than steering toward the scenic road centre
  // (which is not the parking frame and was an invalid test driver).
  tick(r);
  for(let i=0;i<120*8&&r.s<135.60;i++)tick(r,{gas:r.v<2.1});
  A(r.s>=135.60&&r.stage==='land');
  for(let i=0;i<120&&r.v>0;i++)tick(r,{brake:true});
  tick(r);r.releaseControl('brake');A.equal(r.v,0);
  const stopped={...r.location};
  A(ridgeTruckCanPark(r));tick(r,{interact:true});
  A.equal(r.stage,'dock');const {yaw,...pos}=stopped,{yaw:next,...actualPos}=r.actualDock;A.deepEqual(actualPos,pos);A(Math.abs(yaw-next)<1e-12);
  A.equal(r.events.filter(e=>e.id==='dock').length,1);
 }finally{r.free()}
});
test('Cloud Ridge real B2 predicate keeps positive original tolerance, actual height/yaw/box and refuses reversing intent',()=>{
 const q={ridgeTruck:{arm:0},v:0,hit:null,location:{x:0,y:V,z:-136.5,yaw:0}};
 A(ridgeTruckCanPark(q));A(ridgeTruckCanPark({...q,v:.16}));
 A(!ridgeTruckCanPark({...q,v:-.001}));A(!ridgeTruckCanPark({...q,ridgeTruck:{arm:.256}}));
 for(const l of [{x:1.53},{z:-138.56},{z:-134.59},{yaw:Math.PI},{y:V+.25}])A(!ridgeTruckCanPark({...q,location:{...q.location,...l}}));
 A(!ridgeTruckCanPark({...q,v:.161}));A(!ridgeTruckCanPark({...q,hit:{id:'guard'}}));
});
