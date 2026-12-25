import {V} from './routes.mjs'
export const ATV='trail_atv', PICKUP='pickup', GATE_S=127.5, SLOT_X=-9.21;
export const SLOT_WIDTH=1.05, SLOT_TOP=1.29, TRIAL_DETOUR_X=-7.04;
// The existing visible guide lines; training observes their true location.
export const ATV_GATE_GUIDE=Object.freeze({s:GATE_S-4,length:4.8,half:.34});
const add=(id,left,right,y,h,s=GATE_S,depth=1.20)=>({
 id,type:'atv-trial',center:{x:(left+right)/2,y,z:-s},half:{x:(right-left)/2,y:h,z:depth},yaw:0
});
const lo=SLOT_X-SLOT_WIDTH/2,hi=SLOT_X+SLOT_WIDTH/2;
export const trialSolids=Object.freeze([
 add('atv-gate-west',-10.19,lo,V+.52,.52),
 add('atv-gate-island',hi,-7.82,V+.52,.52),
 add('atv-gate-lintel',lo,hi,V+SLOT_TOP+.07,.07)
]);
export const TRAITS={
 trail_atv:{accel:11.7,max:12.65,steer:3.4,drag:2.65,reverse:3.0},
 pickup:{accel:9,max:14.6,steer:3.7}
};
