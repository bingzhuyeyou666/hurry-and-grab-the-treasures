import {makePhysicalPickup} from './rapier-pickup-vehicle.mjs';
import * as brakeAPI from '../maps/free-pickup-brake-intent.mjs';
import {axis} from './routes.mjs';

// The normal Tide Port world contains the parked aircraft, road triangles,
// guardrails and narrow gate. The alternate truck shares that same world;
// only the existing initial spawn descriptor supplies a transform.
export function deployFormalPickup(r,R){
 const shell=makePhysicalPickup({R,practiceWorld:r,setStart:r.location,brakeAPI});
 let touching=new Set();
 function present(p){
  r.pickupPose=p;r.location={...p.pos,yaw:p.yaw,ratio:1};r.s=-p.pos.z;r.v=p.speed;
  r.truck={yaw:p.yaw,v:p.speed,steer:p.steer,spin:p.wheels[2].spin,edge:p.groundCount<2};
  r.steer=p.steer;
  const loaded=p.hits.filter(q=>q.impulse>1e-5),now=new Set(loaded.map(q=>q.id));
  for(const id of now)if(!touching.has(id)){r.strikes++;r.event('impact',{object:id});}
  touching=now;r.hit=loaded[0]??null;
 }
 function dockPose(){
  const q=r.pickupPose;
  return {...r.location,s:r.s,wheels:{steer:q.steer,spin:q.wheels[2].spin},rapier:q};
 }
 present(shell.read());
 return {
  inheritBrake:shell.inheritBrake,release:shell.release,free:shell.free,
  tick:(gas,brake,direction)=>present(shell.advance({gas,brake,left:direction<0,right:direction>0})),
  dockStart(){
   r.dockTruck=dockPose();
   r.dockEntryPhysical={s:r.s,v:r.v,y:r.location.y,x:r.location.x,yaw:r.location.yaw,support:r.pickupPose.groundCount};
  },
  park(){
   // Only after the original B2 predicate has passed. The driver now holds
   // the brake during the existing 4.35 s transfer; no reverse or steering.
   present(shell.holdParkingBrake());
   r.dockTruck=dockPose();
  }
 };
}
