import test from 'node:test';import A from 'node:assert/strict';import {Vector3} from 'three';
import {whiteTowerAssistedRivalParking} from './white-tower-assisted-rival-parking.mjs';
import {whiteTowerSupport} from './islands-manual-landing-practice.mjs';
const cases=[
 [[349.1275013982056,111.90548753247886,63.50086608591909],1.9897498781120246,291.2,.619,.030],
 [[476.00512448410416,111.99978918598576,38.578805456324126],1.6519635709049134,291.2,.763,.058],
 [[439.6899476653335,76.18923716701241,434.0384393056071],-1.9774932918537749,328.8,.556,.034],
 [[711.77566875476,94.18342341742559,345.6631074529534],-.7980947344948718,328.8,.930,.130]
];
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
test('White Tower assisted same rival follows continuous actual start and nearest supported parking end over old 660 ticks',()=>{
 for(const [xyz,h,z,maxStep,maxYaw] of cases){
  const start=new Vector3(...xyz),path=whiteTowerAssistedRivalParking(start,h);
  A.equal(path.getPointAt(0).distanceTo(start),0);
  let prev=start,prevH=h;
  for(let i=1;i<=660;i++){
   const u=i/660,p=path.getPointAt(u),d=path.getTangentAt(u),yaw=Math.atan2(d.x,d.z);
   A.ok(p.distanceTo(prev)<maxStep+1e-6,'continuous position');
   A.ok(Math.abs(angle(yaw,prevH))<maxYaw+1e-6,'continuous orientation');
   prev=p;prevH=yaw;
  }
  A.deepEqual(path.getPointAt(1).toArray(),[192,2.803904,z]);
  A.ok(Math.abs(Math.abs(Math.cos(prevH))-1)<1e-9);
  A.ok(whiteTowerSupport({x:prev.x,y:prev.y,z:prev.z,h:prevH,bank:0,pitch:0},()=>2.81).every(w=>w.paved&&Math.abs(w.gap)<1e-10));
  A.ok(path.getPointAt(659/660).distanceTo(prev)<.024,'authored park decelerates continuously');
 }
});
