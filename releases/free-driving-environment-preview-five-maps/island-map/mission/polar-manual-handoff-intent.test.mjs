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
test('Polar actual three-marker safely parked plane never starts apron transfer on an active throttle, and held confirmation is not a fresh action',()=>{
 const r=create();try{runway(r);const old={...r.location};tick(r,{gas:true,interact:true});A.equal(r.stage,'air');A(r.v>0&&r.location.z<old.z);A.equal(r.actualPark,null);
  for(let i=0;i<24;i++)tick(r,{interact:true});A.equal(r.stage,'air');A.equal(r.v,0);A(r.polarPlane.park);
  tick(r);tick(r,{gas:true,brake:true,interact:true});A.equal(r.stage,'air');A.equal(r.v,0);tick(r);const parked={...r.location};
  tick(r,{interact:true});A.equal(r.stage,'apron');A.deepEqual(r.actualPark,parked);A.equal(r.events.filter(e=>e.id==='apron').length,1);
 }finally{r.free()}
});
test('Polar actual B2 retains free propulsion, backs out of the original frame, drives back and accepts only a fresh legal stopped confirmation',()=>{
 const r=create();try{runway(r);B2(r);const old=r.s;tick(r,{gas:true,interact:true});A.equal(r.stage,'land');A(r.v>0&&r.s>old);
  for(let i=0;i<24;i++)tick(r,{interact:true});A.equal(r.stage,'land');A.equal(r.v,0);tick(r);tick(r,{gas:true,brake:true,interact:true});A.equal(r.stage,'land');A.equal(r.v,0);tick(r);r.releaseControl('brake');
  for(let i=0;i<31;i++)tick(r,{brake:true});A(r.v<0&&polarTruckReversePending(r));A(!polarCanDock(r));tick(r,{brake:true,interact:true});A.equal(r.stage,'land');A(r.v<0);
  for(let i=0;i<480&&r.s>=POLAR_B2.back-.23;i++)tick(r,{brake:true,interact:true});A(r.s<POLAR_B2.back&&r.stage==='land');tick(r);r.releaseControl('brake');r.releaseControl('interact');
  for(let i=0;i<400&&r.v<0;i++)tick(r);A.equal(r.v,0);A(!polarCanDock(r));tick(r,{interact:true});A.equal(r.stage,'land');tick(r);
  for(let i=0;i<120*8&&r.s<136.22;i++)tick(r,{gas:r.v<2.1});A(r.s>=136.22&&r.stage==='land');for(let i=0;i<120&&r.v>0;i++)tick(r,{brake:true});tick(r);r.releaseControl('brake');A.equal(r.v,0);A(polarCanDock(r));
  const stopped={...r.location};tick(r,{interact:true});A.equal(r.stage,'dock');A.deepEqual(r.actualDock,stopped);A.equal(r.events.filter(e=>e.id==='dock').length,1);
 }finally{r.free()}
});
test('Polar original B2 tolerance, coordinates, heading, collision and reverse intent remain independent of new drive confirmation guard',()=>{
 const q={polarTruck:{hold:0},v:0,hit:null,location:{x:0,y:V,z:-136.5,yaw:0}};
 A(polarCanDock(q));A(polarCanDock({...q,v:POLAR_B2.stop}));A(!polarCanDock({...q,v:-.001}));A(!polarCanDock({...q,polarTruck:{hold:.255}}));A(!polarCanDock({...q,v:.151}));A(!polarCanDock({...q,hit:{id:'wall'}}));
 for(const patch of [{x:1.33},{z:-135.74},{z:-138.26},{yaw:Math.PI},{y:V+.201}])A(!polarCanDock({...q,location:{...q.location,...patch}}));
});
