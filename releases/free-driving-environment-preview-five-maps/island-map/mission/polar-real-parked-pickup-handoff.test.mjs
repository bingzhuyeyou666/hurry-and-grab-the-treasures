import test from 'node:test';import A from 'node:assert/strict';
import {Race,initPhysics} from './polar/sim.mjs';
import {airGates,POLAR_STRIP as STRIP} from './polar/polar-world-flight.mjs';
import {DT,V,course,point,advisory} from './polar/routes.mjs';
import {polarCanDock,POLAR_B2,polarTruckReversePending} from './polar/polar-free-pickup.mjs';
await initPhysics();
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ang=x=>Math.atan2(Math.sin(x),Math.cos(x));
const ctrl=(r,t,de=.030,s=0)=>{const e=ang(t-r)-s;return {left:e>de,right:e<-de}};
const head=(x,z,X,Z)=>(Math.atan2(x-X,z-Z));
function flight(r,c){
 const f=r.polarPlane;
 if(f.park)return {interact:true};
 if(f.onDeck){
  const cap=clamp(Math.sqrt(Math.max(0,f.z-11.86)*21),.096,8.0);
  return {...ctrl(f.yaw,head(f.x,f.z,0,f.z-4.5),.016,-f.turn*.12),gas:f.z>12.1&&f.v<cap-.07,brake:f.v>cap+.045};
 }
 const n=f.marks.findIndex(k=>k===null),g=n<0?null:airGates[n][(c.fakeGate===n||c.fakeAll)?'fake':'real'];
 const x=g?.x??0,z=g?.z??(f.z-clamp(f.z-12,10,25)), alt=g?g.y-.81:(STRIP.y-.36)+clamp((f.z-43)/86,0,1)**1.34*24.0;
 const dy=clamp((alt-f.y)*1.36, -9.45,8.35);
 const speed=g?23.2:f.z>94?18.7:f.z>59?17.8:15.3;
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
 const s=-p.z,remain=137.0-s, look=clamp(Math.abs(r.v)*.42+1.65,2.7,7.6);
 const destination=point(id,Math.min(course[id][1],d.q+look,course[id][1]-(139-137)));
 const th=head(p.x,p.z,destination.x,destination.z);
 const cap=clamp(Math.sqrt(Math.max(0,remain-.25)*23),.144,(d.q<40||remain<8)?7.0:id==='scenic'?12.7:Math.min(14.9,advisory(id,d.q+1.9)));
 return {...ctrl(p.yaw,th,.020,-.14*(r.polarTruck?.steer??0)),gas:remain>.17&&r.v<cap-.16,brake:r.v>cap+.10,
  interact:s>=135.85&&s<138.17&&Math.abs(p.x)<1.25&&Math.abs(p.y-V)<.20&&Math.abs(r.v)<.12};
}

const create=()=>new Race({freeFlight:true,freeWater:true,freeLand:true});
const tick=(r,u={})=>r.step({...u,airControlMode:'keyboard'});
function runway(r){r.choose(2);r.setKeyboardAir?.();for(let i=0;i<120*38&&r.stage==='air';i++){
 if(r.polarPlane.park){for(let j=0;j<24;j++)tick(r);if(r.polarPlane.park&&r.polarPlane.v===0)break;}
 tick(r,{...flight(r,{}),interact:false});}
 A.equal(r.stage,'air');A(r.polarPlane.park&&r.polarPlane.onDeck&&r.polarPlane.v===0);A.equal(r.passes,3);
}
function B2(r){tick(r,{interact:true});A.equal(r.stage,'apron');while(r.stage==='apron')tick(r);A.equal(r.stage,'land');let prev={};const mem={q:0};
 for(let i=0;i<120*57&&r.stage==='land';i++){
  if(polarCanDock(r)){for(let j=0;j<24;j++)tick(r);if(polarCanDock(r)&&r.v===0)break;}
  const u={...land(r,{},mem),interact:false};if(prev.brake&&!u.brake)r.releaseControl('brake');tick(r,u);prev=u;
 }
 A(r.stage==='land'&&polarCanDock(r)&&r.v===0);
}

test('Polar real three-marker B2 final stationary steering is saved at handoff and cleared on restart',()=>{
 const r=create();try{
  runway(r);B2(r);r.releaseControl('left');r.releaseControl('right');r.releaseControl('brake');r.releaseControl('interact');
  for(let j=0;j<80;j++)tick(r,{left:true});
  A(polarCanDock(r)&&r.v===0);A(r.polarTruck.steer>.4);
  const oldSpin=r.polarTruck.spin,stopped={...r.location},at=r.t;let actual;
  const enter=r.enter.bind(r);r.enter=stage=>{if(stage==='dock')actual={spin:r.polarTruck.spin,steer:r.polarTruck.steer};return enter(stage)};
  tick(r,{interact:true});A.equal(r.stage,'dock');A(actual);
  A.deepEqual(r.parkedTruckView,actual);A(Object.isFrozen(r.parkedTruckView));A.equal(actual.spin,oldSpin);A(actual.steer>.4&&actual.steer<.58);A.deepEqual(r.actualDock,stopped);A.equal(r.t,at+DT);
  while(r.stage==='dock')tick(r);A.equal(r.stage,'sea');A.deepEqual(r.parkedTruckView,actual);
  r.reset();A.equal(r.parkedTruckView,null);A.equal(r.actualDock,null);A.equal(r.stage,'air');A.equal(r.t,0);
 }finally{r.free()}
});
