// Fictional gameplay physics for the existing Tide Port pickup. No course
// coordinate and no target information are required for this update.
import {createBrakeIntent,reversePressAllowed} from '../maps/free-pickup-brake-intent.mjs';
const c=(x,l,h)=>Math.min(h,Math.max(l,x));
const toward=(v,x,k)=>v+c(x-v,-k,k);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const TRUCK_GEOMETRY=Object.freeze({
 // Exact pickup-v04 node anchors at existing .394 game visual scale.
 wheelbase:3.48*.394,track:2.026*.394,radius:.59022*.394,
 half:[.536,.46,1.17],fwd:14.6,reverse:3.8
});
export const createTideTruck=(p)=>({x:p.x,z:p.z,yaw:p.yaw,v:0,steer:0,reverseArm:0,brakeIntent:createBrakeIntent(),reverse:false,spin:0,load:0});
export function truckMotion(p,{gas,brake,dir},dt){
 const m=TRUCK_GEOMETRY,v=p.v;
 const brakeIntent={...p.brakeIntent};
 const allowReverse=reversePressAllowed(brakeIntent,brake,gas,v,.044);
 const stopArm=allowReverse&&Math.abs(v)<.044;
 const hold=stopArm?p.reverseArm+dt:(allowReverse&&p.reverse?p.reverseArm:0);
 const reverse=allowReverse&&(hold>=.24||p.reverse&&v<-.04);
 let speed=v;
 if(reverse)speed=toward(v,-m.reverse,(v>0?19:5.3)*dt);
 else if(brake)speed=toward(v,0,19*dt);
 else if(gas&&v<0)speed=toward(v,0,15*dt);
 else if(gas)speed=toward(v,m.fwd,(9-3.5*c(v/m.fwd,0,1))*dt);
 else speed=toward(v,0,(v<0?6.5:2.25)*dt);
 const pureBack=speed<-.04, latMax=pureBack?6.2:8.5;
 const maxSteer=Math.min(pureBack?.51:.57,Math.atan(latMax*m.wheelbase/Math.max(1,speed*speed+.38)));
 const steer=toward(p.steer,c(-dir,-1,1)*maxSteer,dt*(dir?2.29:3.06));
 const k=Math.abs(speed)>.043?c(speed*Math.tan(steer)/m.wheelbase,-1.33,1.33):0;
 const yaw=wrap(p.yaw+k*dt), mid=wrap(p.yaw+k*dt*.5);
 const delta=speed*dt;
 return {x:p.x-Math.sin(mid)*delta,z:p.z-Math.cos(mid)*delta,yaw,v:speed,steer,reverseArm:hold,brakeIntent,reverse,
  spin:p.spin+delta/m.radius,load:toward(p.load,c((v-speed)*.57,-.045,.066),.62*dt)};
}
