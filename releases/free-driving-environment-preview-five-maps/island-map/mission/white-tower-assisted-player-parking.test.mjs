import test from 'node:test';
import A from 'node:assert/strict';
import {Vector3} from 'three';
import {whiteTowerAssistedPlayerParking} from './white-tower-assisted-player-parking.mjs';
import {STOP_Y,STAGING_TAXI} from './apron.js';
const cases=[
 [[190.2657477292757,18.29194444444325,360.41465436048395],-2.9072344763427918,-1],
 [[196.89044182259158,18.29194444444325,261.5973292474371],-.28737868326823496,1],
 [[187.30478310739406,18.29194444444325,360.35995390113584],3.036450240754221,-1],
 [[197.0675549962719,18.29194444444325,261.6316206599401],-.3433495922487815,1]
];
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
test('White Tower explicit assisted player follows one actual continuous game scene pose to the existing visible seat, same old clock',()=>{
 for(const [xyz,h,d] of cases){
  const start=new Vector3(...xyz),c=whiteTowerAssistedPlayerParking(start,h,311);
  let prev=start,prevH=h;A.equal(c.getPointAt(0).distanceTo(start),0);
  for(let t=1;t<=660;t++){
   const p=c.getPointAt(t/660),v=c.getTangentAt(t/660),yaw=Math.atan2(v.x,v.z);
   A.ok(p.distanceTo(prev)<.10,'bounded continuous old assisted visual movement');
   A.ok(Math.abs(angle(yaw,prevH))<.012,'no frame heading snap');
   prev=p;prevH=yaw;
  }
  A.deepEqual(prev.toArray(),[192,STOP_Y,311+d*STAGING_TAXI]);
  A.equal(c.getPointAt(1).distanceTo(c.getPointAt(1.2)),0);
  A.ok(c.getPointAt(659/660).distanceTo(prev)<.001,'the authored stop decelerates before waiting');
 }
});
