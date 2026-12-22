// Original Three Islands rider only; no change to the sea chart, speed cap,
// shore decision, opponent, or pursuit clock. No new steering key.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const envelope=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
export const SKI_STEER_STILL=.025;
export function skiStartPrompt({speed,shore,braking,gas='W',brake='S'}){
 if(shore||Math.abs(speed)>SKI_STEER_STILL)return '';
 return braking?'松 '+brake+'，按 '+gas+' 起步后转向。':'按 '+gas+' 带速转向。';
}
export const newSkiHelm=()=>({applied:0});
export function resetSkiHelm(helm){helm.applied=0;}
export function skiHelm(helm,{steer,speed,escaping=false,dt}){
 // A known blocked bow still uses the original immediate turning assistance.
 // Shore guidance recommends turning at low speed; don't take that away.
 if(escaping){helm.applied=0;return {yaw:steer*1.83,load:steer*.105};}
 // A stopped open-water ski has no steering authority. On real forward
 // travel or glide the grip builds smoothly; the forced shore-wiggle
 // escape above is deliberate and remains available without moving.
 const grip=envelope((Math.abs(speed)-SKI_STEER_STILL)/.82);
 if(steer===0||grip===0){helm.applied=0;return {yaw:0,load:0};}
 const running=envelope((Math.abs(speed)-.06)/2.16);
 if(Math.sign(steer)!==Math.sign(helm.applied))helm.applied=0;
 helm.applied+=clamp(steer-helm.applied,-dt*(13+7*running),dt*(13+7*running));
 return {yaw:helm.applied*(1.02+.81*running)*grip,load:helm.applied*(.075+.115*running)*grip};
}
