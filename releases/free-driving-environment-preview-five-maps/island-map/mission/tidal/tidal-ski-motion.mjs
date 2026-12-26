// Fictional arcade personal watercraft. No route coordinate, target or rule is
// read by this integrator, and no movement is produced from lateral input alone.
const finite=x=>Number.isFinite(x);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const toward=(v,t,l)=>v+clamp(t-v,-l,l);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const planarBoat=(p)=>({x:p.x,z:p.z,yaw:p.yaw,vx:0,vz:0,rudder:0,bank:0,pitch:0});
// This scalar is set from real fixed-step displacement after the
// ordinary hull solver has run, never from its intent/recoil zeroing.
export function tidalOrdinaryBoatGroundSpeed(r){
 const speed=r.freeBoatGroundSpeed;
 return r.boat&&!r.formalRigidSki&&Number.isFinite(speed)&&speed>=0?speed:null;
}
export function waterMotion(p,{direction,gas,brake},dt,cap){
 if(!finite(dt)||!(dt>0)||!finite(cap)||!(cap>1))throw new Error('Missing fixed boat step');
 const old=Math.hypot(p.vx,p.vz),oil=gas&&!brake;
 const power=clamp(old+dt*(brake?-23:oil?11:-3),0,cap);
 // Jet-assisted bow at walking speed; the moving hull will still react with
 // reduced control when coasting. A completely stopped hull never sidesteps.
 const grip=(brake?.73:oil?1:.84);
 const steering=grip*clamp((power-.10)/4.3,0,1)*(1.20-.43*clamp(power/cap,0,1));
 const rudder=toward(p.rudder,clamp(direction,-1,1)*steering,dt*(direction?3.05:4.15));
 const yaw=angle(p.yaw-(power>.105?rudder:0)*dt);
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 const right={x:-fz,z:fx};
 const slip=(p.vx*right.x+p.vz*right.z)*Math.exp(-dt*(brake?7:oil?5.2:4.45));
 const run=Math.sqrt(Math.max(0,power*power-slip*slip));
 const vx=power===0?0:run*fx+slip*right.x,vz=power===0?0:run*fz+slip*right.z;
 return {x:p.x+vx*dt,z:p.z+vz*dt,yaw,vx,vz,rudder,
  bank:toward(p.bank,-rudder*.24*clamp(power/10,0,1),1.16*dt),
  pitch:toward(p.pitch,clamp((power-old)*.18,-.05,.035),.74*dt)};
}
