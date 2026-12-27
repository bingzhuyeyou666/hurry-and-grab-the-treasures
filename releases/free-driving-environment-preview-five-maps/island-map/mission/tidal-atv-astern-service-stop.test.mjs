import {test} from 'node:test';
import A from 'node:assert/strict';
import {TidalATVPractice,initPhysics} from './tidal/sim.mjs';
await initPhysics();
const gas={gas:true},brake={brake:true},both={gas:true,brake:true};
const tick=(r,n,input={})=>{for(let i=0;i<n;i++)r.step(input)};
const close=(a,b,t=.000002)=>A(Math.abs(a-b)<=t,`${a} vs ${b}`);
function practice(check){
 const r=new TidalATVPractice({atvTrial:true});r.startPractice();
 try{
  tick(r,160,gas);A(r.v>10);
  tick(r,140,brake);A.equal(r.v,0);A(r.atv.brakeStop);
  r.releaseControl('brake');tick(r,7);
  tick(r,135,brake);A(r.v<-2.9&&r.atv.reversing&&!r.atv.brakeStop);
  return check(r);
 }finally{r.free()}
}
test('ATV fresh brake while genuinely coasting backwards stops once and remains parked until the brake is released and deliberately repressed',()=>practice(r=>{
 r.releaseControl('brake');tick(r,4);A(r.v<-2.6&&!r.atv.reversing);
 const start=r.s;
 tick(r,1,brake);A(r.atv.brakeStop&&!r.atv.reversing&&r.v<0);
 tick(r,24,brake);A.equal(r.v,0);const stop=r.s;A(start-stop>.1&&start-stop<.3);
 tick(r,125,brake);A.equal(r.v,0);close(r.s,stop);A(r.atv.brakeStop&&!r.atv.reversing&&r.strikes===0);
 r.releaseControl('brake');tick(r,7);tick(r,27,brake);A(!r.atv.reversing);tick(r,1,brake);A(r.atv.reversing&&r.v<0);
 tick(r,97,brake);A(r.v<-2.9&&r.s<stop-1.6&&r.strikes===0);
}));
test('ATV both pedals interrupt already armed actual reverse: releasing only throttle cannot restart backwards motion',()=>practice(r=>{
 tick(r,160,both);A.equal(r.v,0);A(r.atv.brakeStop&&!r.atv.reversing);const stop=r.s;
 r.releaseControl('gas');tick(r,110,brake);A.equal(r.v,0);close(r.s,stop);A(r.atv.brakeStop&&!r.atv.reversing);
 r.releaseControl('brake');tick(r,7);tick(r,100,brake);A(r.v<-2.9&&r.atv.reversing&&r.strikes===0);
}));
test('ATV continuous deliberate reverse remains active with real signed steering, and same-step key release re-arms service-stop',()=>practice(r=>{
 const from=r.location.yaw,old=r.s;
 tick(r,40,{brake:true,right:true});A(r.atv.reversing&&r.v<-2.9&&r.s<old&&r.location.yaw>from&&r.atv.turn<0);
 r.releaseControl('brake');tick(r,1,brake);A(r.atv.brakeStop&&!r.atv.reversing);
 tick(r,100,brake);A.equal(r.v,0);A(r.atv.support.every(w=>w.ground!==null)&&r.strikes===0);
 const before=r.s;tick(r,90,brake);close(r.s,before);
 r.reset();A.equal(r.atv,null);
}));
