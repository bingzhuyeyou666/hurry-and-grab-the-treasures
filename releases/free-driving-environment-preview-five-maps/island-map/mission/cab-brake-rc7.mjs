// View-only restraint. No change to physics, windshield, driver rig or HUD.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function updateCabBrake(load,from,to,steps,braking) {
 if(!Number.isInteger(steps)||steps<0||steps>6||!Number.isFinite(from)||!Number.isFinite(to))return 0;
 if(!steps)return load;
 const dt=steps/60;
 // Use realized forward deceleration, not the pedal or a parked reverse.
 // Large impulses belong to existing collision feedback, not a brake nod.
 const decel=(from-Math.max(0,to))/dt;
 const intent=braking&&from>.23&&to>=-.001&&decel<4.5?clamp((decel-.85)/2.87,0,1):0;
 const alpha=1-Math.exp(-dt*(intent>load?20:10));
 const amount=clamp(load+(intent-load)*alpha,0,1);
 return amount<.001?0:amount;
}
export function cabBrakePose(load){
 const a=clamp(load,0,1);
 return {advance:.021*a,drop:.013*a,pitch:.038*a};
}
