const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
export const REPAIR_WINDOW=82;
export function repairPose(tick,used,reduced=false){
 const age=Number.isInteger(tick)&&Number.isInteger(used)?tick-used:-1;
 if(age<0)return {beat:'ready',tilt:0,light:0};
 if(age>=REPAIR_WINDOW)return {beat:'spent',tilt:0,light:0};
 if(reduced)return {beat:'in-use',tilt:0,light:1};
 const lift=ease(age/15),close=1-ease((age-49)/33);
 return {beat:'in-use',tilt:1.15*lift*close,light:Math.min(1,.35+lift)*close};
}
export function pickupRepairState(){
 let owner=null,tick=null;
 return {
  use(id,at,gain){
   if(!id||!Number.isInteger(at)||!Number.isFinite(gain)||gain<=0||gain>36)return false;
   if(id===owner&&tick===at)return false;
   owner=id;tick=at;return true;
  },
  read({runId,at,enabled,has,reduced}){
   const used=runId&&runId===owner?tick:null;
   return enabled&&runId&&(has||used!==null)?repairPose(at,used,reduced):null;
  },
  reset(){owner=tick=null;}
 };
}
