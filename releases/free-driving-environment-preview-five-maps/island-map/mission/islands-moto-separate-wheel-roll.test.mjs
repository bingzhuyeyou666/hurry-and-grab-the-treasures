import test from 'node:test';
import A from 'node:assert/strict';
import {createWorldMoto,motoWheelAngle,motoWheelDistance,MOTO_RADII} from './world-bike.mjs';
import {START} from './free-dock-drive.mjs';
const dt=1/60;
const ground={id:null,y:2.98,front:2.98,back:2.98};
const seed={...START,y:ground.y};
const close=(a,b,eps=1e-9)=>A(Math.abs(a-b)<eps,String(a)+' !== '+String(b));
test('World motorcycle records separate accepted axle arcs; stationary steering and hold do not spin either wheel',()=>{
 const m=createWorldMoto(seed,()=>ground);
 for(let i=0;i<100;i++)m.step({left:true},dt);
 A.deepEqual(m.readWheelTravel(),[0,0]);
 const pose=m.read();A(pose.wheel>.5);A.equal(pose.x,seed.x);A.equal(pose.z,seed.z);
 for(let i=0;i<80;i++){
  const old=m.readWheelTravel(),p0=m.read();m.step({gas:true,left:true},dt);const p=m.read(),w=m.readWheelTravel();
  close(w[1],p.signedTravel);close(w[1]-old[1],p.signedTravel-p0.signedTravel);
  close(w[0]-old[0],(w[1]-old[1])/Math.cos(p.wheel));
 }
 const moved=m.readWheelTravel();A(moved[0]>moved[1]+.13);
 for(let i=0;i<60;i++)m.step({brake:true},dt);
 m.step({},dt);const stopped=m.readWheelTravel();A.equal(m.read().speed,0);
 for(let i=0;i<90;i++){
  const old=m.readWheelTravel();m.step({brake:true,reverse:true,right:true},dt);const w=m.readWheelTravel();
  A(w[0]<=old[0]+1e-10&&w[1]<=old[1]+1e-10);
  close(w[0]-old[0],(w[1]-old[1])/Math.cos(m.read().wheel));
 }
 const reversed=m.readWheelTravel();A(reversed[0]<stopped[0]&&reversed[1]<stopped[1]);A.equal(reversed[1],m.read().signedTravel);
});
test('Partial accepted world contact advances only the corresponding axle arcs, blocked stationary movement does not invent rolling',()=>{
 const m=createWorldMoto({...seed,h:0},p=>p.z<seed.z+.68?ground:{id:'finite-test-edge',y:ground.y});
 let partial=false;
 for(let i=0;i<90;i++){
  const old=m.readWheelTravel();m.step({gas:true,left:true},dt,{interact:true});const w=m.readWheelTravel(),p=m.read();
  close(w[0]-old[0],(w[1]-old[1])/Math.cos(p.wheel));
  if(p.blocked){partial=true;A(p.z<seed.z+.68+1e-5);break;}
 }
 A(partial);const fixed=m.readWheelTravel();m.step({},dt);A.deepEqual(m.readWheelTravel(),fixed);
});
test('A single wheel-phase accessor supports old shared snapshots, mechanical practice, and the independently measured world front and rear',()=>{
 const p={signedTravel:1.2,wheelTravel:[1.42,1.2]};
 close(motoWheelDistance(p,0),1.42);close(motoWheelDistance(p,1),1.2);
 close(motoWheelAngle(p,0),-1.42/MOTO_RADII[0]);close(motoWheelAngle(p,1),-1.2/MOTO_RADII[1]);
 close(motoWheelAngle({travel:-.35},0),.35/MOTO_RADII[0]);close(motoWheelAngle({signedTravel:.75},1),-.75/MOTO_RADII[1]);
 close(motoWheelAngle({signedTravel:1,wheelTravel:[NaN,undefined]},0),-1/MOTO_RADII[0]);
});
