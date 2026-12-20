// Original pickup chase camera only. Project measured game motion onto the
// road tangent; never infer motion from a held key, lane intention or HUD.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function truckTravelAim(current,before,after,steps){
 if(!Number.isInteger(steps)||steps<0||steps>6)return 0;
 if(!steps)return current;
 const dt=steps/60;
 const mid=before.h+.5*Math.atan2(Math.sin(after.heading-before.h),Math.cos(after.heading-before.h));
 const dx=after.p.x-before.x,dz=after.p.z-before.z,sin=Math.sin(mid),cos=Math.cos(mid);
 const forward=(dx*sin+dz*cos)/dt,cross=(dx*cos-dz*sin)/dt;
 let desired=0;
 if(before.speed>.33&&after.speed>.33&&forward>.32&&Math.abs(after.lateral-before.lat)>1e-5&&Number.isFinite(cross)){
  const blend=clamp((forward-.32)/.69,0,1);
  desired=clamp(.74*Math.atan2(cross,forward),-.128,.128)*blend;
 }
 const t=1-Math.exp(-dt*(desired!==0?11:13));
 const next=clamp(current+(desired-current)*t,-.128,.128);
 return Math.abs(next)<.001?0:next;
}
