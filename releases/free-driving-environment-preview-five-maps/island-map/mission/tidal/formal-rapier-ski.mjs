import {makePhysicalSki} from './physical-ski-body.mjs';
import * as brakeAPI from '../maps/free-pickup-brake-intent.mjs';
import {observeWaterway} from './tidal-water-collision.mjs';
import {readWaterBody} from '../maps/rapier-water-recovery.mjs';

export function deployFormalSki(r,R,resources){
 const {geometry,banks,terminals}=resources();
 if(!geometry||banks?.length!==2||terminals?.length!==3)throw Error('潮港正式摩托艇的原艇或岸线资源不完整');
 const physical=makePhysicalSki({R,practiceWorld:r,start:r.location,geometry,banks,terminals,brakeAPI,warmupSteps:0,
  formalDrive:()=> (r.activeWaterway??r.sea)==='ocean'?18:19});
 r.body=physical.body;
 r.collider=physical.hull;
 // This box supplies the existing classification margin and the opponent's
 // existing collider dimensions, not the player's convex-hull contacts.
 r.shape=new R.Cuboid(.46,.49,1.13);r.lift=.315;
 r.skiPose=physical.read();
 let touching=new Set;
 function read(s){
  r.skiPose=s;r.s=s.station;r.v=s.speed;r.location={...s.pos,yaw:s.yaw,ratio:1};r.steer=s.helm;
  r.boat={yaw:s.yaw,pitch:s.pitch,bank:s.bank,rudder:s.helm,x:s.pos.x,z:s.pos.z,vx:s.velocity.x,vz:s.velocity.z};
  const next=new Map;
  for(const contact of [...s.forces,...s.contacts])if(contact.impulse>.018&&(next.get(contact.id)?.impulse??0)<contact.impulse)next.set(contact.id,contact);
  for(const [id,x] of next)if(!touching.has(id)){
   r.strikes++;r.event('impact',{object:id,impulse:x.impulse});
  }
  touching=new Set(next.keys());r.hit=next.values().next().value??null;
 }
 return {
  release:physical.release,inheritBrake:physical.inheritBrake,
  tick(input){
   observeWaterway(r,r.location,r.skiPose.yaw);
   read(physical.advance(input));
  },
  coast(clock){
   read(physical.advance({}));
   const player=readWaterBody(r.body,0),rival=readWaterBody(clock.hull,r.lift);
   clock.ticks++;clock.quiet=player.speed<.15&&rival.speed<.15&&Math.abs(rival.angular)<.14?clock.quiet+1:0;
   return {player,rival,settled:clock.ticks>=90&&clock.quiet>=22};
  },
  free(){physical.free();r.body=null;r.collider=null;r.skiPose=null;}
 }
}
