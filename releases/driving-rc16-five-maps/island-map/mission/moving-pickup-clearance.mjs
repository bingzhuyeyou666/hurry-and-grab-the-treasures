// Normal passing is only changed on original AS and only when two living
// pickup trucks actually share it. No road width, obstacle, or parked capture
// collider changes. Use the same real-model Rapier box as parked clearance.
import {arc,side,OBSTACLES,widthLimit} from './course.mjs';
import {roads} from '../routes.js';

export const AS_GAP=.045;
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)), mix=(a,b,t)=>a+(b-a)*t;
export function pairOnAS(player,enemy){
 return player.kind===2&&enemy.kind===2&&player.road==='AS'&&enemy.road==='AS'&&enemy.hp>25&&
   Math.min(player.cursor,enemy.cursor)>.3&&Math.max(player.cursor,enemy.cursor)<roads.AS.len-.54;
}
export function playerMovingFit(player,enemy,from,wish,pose,clearance){
 if(!clearance||!pairOnAS(player,enemy)||Math.hypot(player.p.x-enemy.p.x,player.p.z-enemy.p.z)>3.9)return null;
 return fitMovingPickup(from,wish,pose,p=>clearance(p,enemy));
}
export function enemyMovingFit(player,enemy,from,wish,pose,clearance){
 if(!clearance||!pairOnAS(player,enemy)||Math.hypot(player.p.x-enemy.p.x,player.p.z-enemy.p.z)>3.9)return null;
 return fitMovingPickup(from,wish,pose,e=>clearance(player,e));
}
function fitMovingPickup(from,wish,pose,dist){
 const alpha=(to,t)=>({cursor:mix(from.cursor,to.cursor,t),lat:mix(from.lat,to.lat,t),roll:mix(from.roll,to.roll,t)});
 const gap=x=>dist(pose(x.cursor,x.lat,x.roll));
 // Fixed steps are short (less than .06u including lateral movement).
 // Use midpoint/end checks before considering the expensive blocked branch.
 // Collision bounds are the proven Rapier boxes, not guessed lane distances.
 const mid=gap(alpha(wish,.5)),end=gap(wish);
 if(mid>=AS_GAP&&end>=AS_GAP)return null;
 const old=gap(from);
 // A late-entry pose can already be near/intersecting after a turn.
 // Allow requested retreat/steering to open space; never teleport.
 const floor=(old>=AS_GAP?AS_GAP:old-.00018)-1e-7;
 if(mid>=floor&&end>=floor)return null;
 if(wish.lat!==from.lat){
  const slide={...wish,cursor:from.cursor};
  if(gap(alpha(slide,.5))>=floor&&gap(slide)>=floor)return slide;
 }
 // Bracket on the existing motion, conservatively under-relax a linear
 // estimate, then check the estimate itself AND its midpoint. Do not run a
 // long bisection every 60 Hz tick while two vehicles follow each other.
 const midpointOK=mid>=floor,a=midpointOK?.5:0,b=midpointOK?1:.5;
 const ga=midpointOK?mid:old,gb=midpointOK?end:mid;
 const t=a+(b-a)*.91*clamp((ga-floor)/Math.max(1e-9,ga-gb),0,1);
 if(t>a){
  const step=alpha(wish,t);
  if(gap(alpha(wish,t*.5))>=floor&&gap(step)>=floor)return step;
 }
 // Use the sampled safe half only if its own midpoint was verified.
 if(midpointOK&&gap(alpha(wish,.25))>=floor)return alpha(wish,.5);
 return from;
}
export function predictableAILane(a,b,existing){
 if(!pairOnAS(a,b))return existing;
 const s=arc(b),sign=b.reverse?-1:1;
 // Preserve the only clear obstacle line, same before-after exclusion as
 // the original obstacle walker including while a box is being passed.
 if(OBSTACLES.some(o=>o.road==='AS'&&(o.s-s)*sign>=-3.6&&(o.s-s)*sign<=19))return existing;
 const sep=Math.abs(arc(a)-s);
 // When clear enough to change sides, claim the opposite side from the
 // driver's actual canonical lane. At close distance, never cut across it.
 if(sep>11)return existing;
 const ai=side(b),usr=side(a);
 const away=sep<4.4?(Math.sign(ai)||sign):(Math.abs(usr)<.028?(Math.sign(ai)||sign):-Math.sign(usr));
 const edge=widthLimit('AS',s,2);
 const keep=Math.max(Math.abs(existing),Math.min(edge,Math.max(.71,1.13-Math.abs(usr))));
 // This is a lane preference, not a change to position or legal width.
 return clamp(away*keep*sign,-edge,edge);
}
