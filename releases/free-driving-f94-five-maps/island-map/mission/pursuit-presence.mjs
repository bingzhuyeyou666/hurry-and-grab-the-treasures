// Arcade opponent motion only. Healthy targets react by driving, not by
// changing the player's position or rejecting a visually completed capture.
export const RIVAL_PACE=Object.freeze({
 air:Object.freeze({base:10,burst:14.27,outer:50,inner:19,accel:3.1}),
 land:Object.freeze({base:2.18,burst:3.26,outer:10.5,inner:2.4,accel:3.2}),
 sea:Object.freeze({base:2.33,burst:4.02,outer:11.6,inner:2.6,accel:4.3})
});
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const ease=v=>{const k=clamp(v,0,1);return k*k*(3-2*k);};
export function proximityDrive(kind,gap,{healthy=true,released=false,slowRate=1}={}){
 const p=RIVAL_PACE[kind];
 if(!healthy)return {desired:0,response:0,accel:p.accel};
 const reaction=released||!Number.isFinite(gap)?0:ease((p.outer-gap)/(p.outer-p.inner));
 const desired=p.base*clamp(slowRate,.15,1);
 return {desired:desired+(p.burst-desired)*reaction,response:reaction,accel:p.accel};
}
export const SEA_SUPPLY=Object.freeze({x:751.19,z:445.12,radius:1.24});
export const newSeaKit=()=>({picked:false,charges:0,uses:0,next:0,chainUntil:0,slowUntil:0});
export const kitLimit=Object.freeze({size:2,cooldown:84,followWindow:560,secondSlow:445,firstSlow:230,range:10.9});
export function applyFictionalBrake(state,{hp,gap},clock){
 if(hp<=0||gap>kitLimit.range||!Number.isFinite(gap)||state.charges<=0||clock<state.next)
  return {state,spent:false};
 const uses=clock<=state.chainUntil?state.uses+1:1;
 return {spent:true,state:{...state,charges:state.charges-1,uses,next:clock+kitLimit.cooldown,
  chainUntil:clock+kitLimit.followWindow,slowUntil:clock+(uses>=2?kitLimit.secondSlow:kitLimit.firstSlow)}};
}
export function readyToRecoverByItems(state,at){
 return state.uses>=2&&at<state.slowUntil;
}
