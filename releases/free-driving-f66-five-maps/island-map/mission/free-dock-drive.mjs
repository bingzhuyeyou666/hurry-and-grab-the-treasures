import {commandPickup,newPickupControl,resetPickupControl} from './pickup-control-rc1.mjs';
import {QUAY_BODY} from './harbor/quay-wall-r24.mjs';
import {APPROACH} from './harbor/port-approach-r38.mjs';
import {PD_LOAD54,BOX54} from './harbor/pd-load-surface-r54.mjs';
import {cranePlacements} from './harbor/crane-placement-r22.mjs';
import {craneFootRects} from './free-dock-crane-footprint.mjs';
// Coordinates are from the actual original quay. No centerline, spline
// correction, lateral clamp, automated turn, or invisible return-to-route.
export const DECK=QUAY_BODY;
export const PARK=Object.freeze({x:752.35,z:425.55,w:2.92,l:3.06});
export const START=Object.freeze({x:748.55,z:427.37,h:0});
export const PRACTICE_KMH=7.2; // 2m per yard unit, using the art-model track and wheelbase, not the old hunt's display scale.
export const HW=.539,HL=1.147,WHEELBASE=(1.72+1.76)*.394,REAR=.54;
function prop(id,x,z,w,l,h=0){return Object.freeze({id,x,z,h,w:w/2,l:l/2});}
// Conservative planar envelopes for the actually visible boxes, barriers
// and crane bases. Slab edges are a support limit, not an extra lane rail.
export const SOLIDS=Object.freeze([
 ...PD_LOAD54.map(q=>prop(q.name,q.x,q.z,BOX54.width,BOX54.depth,q.angle)),
 ...APPROACH.additions.map((q,i)=>prop('yard-barrier-'+i,q.x,q.z,q.w,q.l,q.yaw)),
 ...[-1,1].flatMap(s=>Array.from({length:4},(_,i)=>prop('quay-bollard-'+s+'-'+i,751+s*3.7,431+i*.34,.28,.23))),
 ...cranePlacements.flatMap(p=>craneFootRects.map(([x,z,w,l],i)=>{
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return prop(p.label+'-structure-'+i,p.at[0]+p.scale*(x*c+z*s),p.at[2]+p.scale*(z*c-x*s),p.scale*w,p.scale*l,p.yaw);
 })),
 ...Array.from({length:13},(_,i)=>prop('edge-block-'+i,751+(i-6)*1.26,432,.64,.20))
]);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const rad=h=>Math.atan2(Math.sin(h),Math.cos(h));
function basis(h){return [[Math.cos(h),-Math.sin(h)],[Math.sin(h),Math.cos(h)]];}
export function footprint(p){
 const [[rx,rz],[fx,fz]]=basis(p.h);
 return [-1,1].flatMap(a=>[-1,1].map(b=>[p.x+rx*a*HW+fx*b*HL,p.z+rz*a*HW+fz*b*HL]));
}
export function overlap(p,b){
 const P=basis(p.h),Q=basis(b.h),dx=b.x-p.x,dz=b.z-p.z;
 return [...P,...Q].every(([x,z])=>{
  const dot=([a,b])=>Math.abs(a*x+b*z);
  return Math.abs(dx*x+dz*z)<dot(P[0])*HW+dot(P[1])*HL+dot(Q[0])*b.w+dot(Q[1])*b.l;
 });
}
export function blocked(p,solids=SOLIDS,deck=DECK){
 if(footprint(p).some(([x,z])=>x<deck.x0||x>deck.x1||z<deck.z0||z>deck.z1))return 'deck-edge';
 return solids.find(q=>Math.abs(p.x-q.x)<HW+HL+q.l+q.w&&Math.abs(p.z-q.z)<HW+HL+q.l+q.w&&overlap(p,q))?.id||null;
}
export function parked(p){
 return Math.abs(p.speed)<.034&&footprint(p).every(([x,z])=>Math.abs(x-PARK.x)<PARK.w*.5&&Math.abs(z-PARK.z)<PARK.l*.5);
}
export function createFreeDrive(seed=START,model={}){
 const p={...seed,speed:0,wheel:0,roll:0,blocked:null,stalled:null,traveled:0};
 const pedal=newPickupControl(),solids=model.solids??SOLIDS,deck=model.deck??DECK;
 if(blocked(p,solids,deck))throw Error('Free drive spawn is obstructed');
 function project(x,z,h,dist,wheel){
  const arc=dist*Math.tan(wheel)/WHEELBASE,mid=h+arc*.5,nh=rad(h+arc),f=arc===0?1:2*Math.sin(arc*.5)/arc;
  return {x:x-REAR*Math.sin(h)+Math.sin(mid)*dist*f+REAR*Math.sin(nh),
   z:z-REAR*Math.cos(h)+Math.cos(mid)*dist*f+REAR*Math.cos(nh),h:nh};
 }
 let hitCount=0;
 return {
  read:()=>({...p,hitCount,parked:parked(p)}),
  release(){resetPickupControl(pedal);},
  step(input,dt,interact=false){
   const events=[];p.blocked=null;
   if(p.stalled){
    if(interact){p.stalled=null;resetPickupControl(pedal);events.push('restarted');}
    return events;
   }
   // A/D rotate the front wheels even when parked. The signed speed passed
   // into the rear-axle curve is the only means of rotating/translating.
   const steer=Number(!!input.left)-Number(!!input.right);
   const before=p.speed,cmd=commandPickup(pedal,{speed:before,cap:2.7,gas:input.gas,brake:input.brake,steer,dt});
   p.speed=cmd.speed;
   const rolling=Math.abs(before),arcLimit=Math.atan(2.05*WHEELBASE/Math.max(.02,rolling*rolling));
   const demand=pedal.steer*Math.min(.61-.20*clamp(rolling/2.7,0,1),arcLimit);
   p.wheel+=clamp(demand-p.wheel,-dt*4.25,dt*4.25);
   const dist=(before+p.speed)*.5*dt;
   if(Math.abs(dist)<1e-10){p.roll*=Math.max(0,1-dt*8);return events;}
   const n=Math.ceil(Math.abs(dist)/.036);
   for(let k=0;k<n;k++){
    const part=dist/n,end=project(p.x,p.z,p.h,part,p.wheel),hit=blocked(end,solids,deck);
    if(!hit){Object.assign(p,end);p.traveled+=Math.abs(part);continue;}
    let lo=0,hi=1;
    for(let i=0;i<12;i++){
     const mid=(lo+hi)*.5;
     if(blocked(project(p.x,p.z,p.h,part*mid,p.wheel),solids,deck))hi=mid;else lo=mid;
    }
    if(lo>1e-4){Object.assign(p,project(p.x,p.z,p.h,part*lo,p.wheel));p.traveled+=Math.abs(part*lo);}
    p.blocked=hit;
    if(Math.abs(p.speed)>.82){p.stalled=hit;hitCount++;events.push('hard-hit');}
    p.speed=0;break;
   }
   const bank=-Math.tan(p.wheel)*p.speed*p.speed*.0104;
   p.roll+=(bank-p.roll)*Math.min(1,dt*7);return events;
  }
 };
}
