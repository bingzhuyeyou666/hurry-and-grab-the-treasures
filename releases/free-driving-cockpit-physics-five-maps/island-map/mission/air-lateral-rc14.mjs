// Fictional on-rails air segment only. Same motion envelope and same buttons,
// with a short lateral ramp instead of instant lane velocity changes.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const LIMIT=30,RATE=6,BUILD=36,RELEASE=56
const approach=(x,to,amount)=>x+clamp(to-x,-amount,amount)
export function airLateralStep(offset,speed,steer,dt){
 const wanted=clamp(steer,-1,1)*RATE;
 // Turn through neutral before building sideways travel in the other direction.
 const braking=wanted===0||speed!==0&&Math.sign(wanted)!==Math.sign(speed);
 const next=approach(speed,braking?0:wanted,(braking?RELEASE:BUILD)*dt);
 const lateral=clamp(offset+next*dt,-LIMIT,LIMIT);
 const actual=clamp((lateral-offset)/dt,-RATE,RATE);
 const sideSpeed=lateral===LIMIT&&next>0||lateral===-LIMIT&&next<0?0:next;
 return {lateral,sideSpeed,bank:.35*actual/RATE};
}
