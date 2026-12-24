import {commandPickup,newPickupControl,resetPickupControl} from './pickup-control-rc1.mjs';
import {WHEELBASE,REAR} from './free-dock-drive.mjs';
import {pickupImpactWitness} from './pickup-contact-advice.mjs';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const rad=h=>Math.atan2(Math.sin(h),Math.cos(h));
export function pickupArcPose(p,d,wheel){
 const arc=d*Math.tan(wheel)/WHEELBASE,mid=p.h+arc*.5,h=rad(p.h+arc);
 const f=Math.abs(arc)<1e-10?1:2*Math.sin(arc*.5)/arc;
 return {x:p.x-REAR*Math.sin(p.h)+Math.sin(mid)*d*f+REAR*Math.sin(h),
  z:p.z-REAR*Math.cos(p.h)+Math.cos(mid)*d*f+REAR*Math.cos(h),h};
}
// The authority is world pose at each fixed step. No curve, progress cursor,
// AI, auto recovery, camera or route projection can write wheel poses here.
const QUAY_CONCRETE='真实码头顶板';
export function createWorldPickup(seed,contact,{impactSpeed=.82,cap=2.56,rainingOnQuay=null}={}){
 if(![seed.x,seed.z,seed.h].every(Number.isFinite)||typeof contact!=='function')
  throw new TypeError('finite world pose and collider required');
 const p={x:seed.x,z:seed.z,h:rad(seed.h),y:seed.y??3,speed:clamp(seed.speed||0,-.92,cap),wheel:0,roll:0,
  blocked:null,stalled:null,traveled:0,hard:0};
 function probe(q){
  const r=contact({...q,y:p.y});
  return r&&typeof r==='object'?r:{id:r||null,y:p.y};
 }
 const initial=probe(p);
 if(initial.id)throw Error('blocked real-world pickup spawn: '+initial.id);
 if(Number.isFinite(initial.y))p.y=initial.y;
 const pedal=newPickupControl();
 let heldBlock=null,impactWitness=null;
 const out=()=>({...p});
 return {read:out,readImpact:()=>impactWitness,release(){resetPickupControl(pedal);},
  // A physical brake release may occur entirely between fixed updates.
  // Re-arm the next deliberate press without moving the truck or wheel.
  releaseBrake(){pedal.brakeHeld=false;pedal.holdStop=false;pedal.reverseSteps=0;},
  step(input,dt,{interact=false,health=100}={}){
   if(!Number.isFinite(dt)||dt<=0||dt>1/30)throw RangeError('fixed delta required');
   p.blocked=null;
   if(p.stalled){
    if(!interact)return null;
    p.stalled=null;resetPickupControl(pedal);
    return {type:'restarted',contact:impactWitness};
   }
   const before=p.speed,max=cap*(health<45?.68+.32*health/45:1);
   const steer=Number(!!input.left)-Number(!!input.right);
   // Only actual surveyed concrete under the four existing tyres. Texture,
   // road station, façade, terrain and sea cannot opt in to this profile.
   const pads=rainingOnQuay?.()===true?probe(p).sites:null;
   const wet=pads?.length===4?pads.filter(s=>s===QUAY_CONCRETE).length/4:0;
   p.speed=commandPickup(pedal,{speed:before,cap:max,gas:!!input.gas,brake:!!input.brake,steer,dt,keepServiceBrake:true,serviceBrakeScale:1-.18*wet}).speed;
   const v=Math.abs(before),atSpeed=clamp(v/cap,0,1),wheelLimit=Math.min(.61-.20*atSpeed,Math.atan(2.05*WHEELBASE/Math.max(.02,v*v)));
   p.wheel+=clamp(pedal.steer*wheelLimit-p.wheel,-4.25*dt,4.25*dt);
   // Keep the actual wheel/steering animation. At speed the wet contact
   // limits how much lateral force reaches the body, not where it must go.
   const limit=wet?Math.atan((2.05-.49*wet)*WHEELBASE/Math.max(.02,v*v)):Infinity;
   const tyreAngle=clamp(p.wheel,-limit,limit);
   const d=(before+p.speed)*dt*.5,n=Math.ceil(Math.abs(d)/.032);
   let event=null;
   for(let k=0;k<n;k++){
    const part=d/n,end=pickupArcPose(p,part,tyreAngle),collision=probe(end),hit=collision.id;
    if(!hit){Object.assign(p,end,{y:collision.y});p.traveled+=Math.abs(part);continue;}
    let lo=0,hi=1;
    for(let j=0;j<13;j++){
     const m=(lo+hi)*.5;
     if(probe(pickupArcPose(p,part*m,tyreAngle)).id) hi=m;else lo=m;
    }
    if(lo>1e-5){const point=pickupArcPose(p,part*lo,tyreAngle),clear=probe(point);
     Object.assign(p,point,{y:clear.y});p.traveled+=Math.abs(part*lo);}
    p.blocked=hit;
    if(heldBlock!==hit&&!['rival-body','no-wheel-support','grade-break'].includes(hit)&&Math.abs(p.speed)>impactSpeed){
     heldBlock=hit;p.stalled=hit;p.hard++;
     impactWitness=pickupImpactWitness(p,hit,part,probe);
     event={type:'hard-hit',id:hit,contact:impactWitness};
    }
    p.speed=0;break;
   }
   if(!p.blocked&&n&&Math.abs(d)>1e-6){heldBlock=null;impactWitness=null;}
   p.roll+=(-Math.tan(tyreAngle)*p.speed*p.speed*.0104-p.roll)*Math.min(1,dt*7);
   return event;
  }};
}
