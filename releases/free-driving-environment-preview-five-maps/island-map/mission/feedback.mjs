/* Presentation only: reads the authoritative game state; never moves a vehicle. */
export const NOMINAL={0:12.8,1:2.88,2:2.56,5:3.55}
export const DRIVER_TYPE={0:'air',1:'bike',2:'truck',5:'ski'}
const finite=x=>Number.isFinite(x)?x:0, clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
export function driveSignal(stage,p={},input={},stalled=false,startGrace=0){
 if(!['air','land','sea'].includes(stage)||stalled||startGrace>0||!DRIVER_TYPE[p.kind])return {type:null,speed:0,throttle:0,reverse:false}
 const n=clamp(Math.abs(finite(p.speed))/NOMINAL[p.kind]);
 const reverse=stage==='land'&&p.speed<-.018;
 const throttle=reverse?(input.brake?.54:.21):input.brake?0:input.gas?1:stage==='air'?.27:0;
 return {type:DRIVER_TYPE[p.kind],speed:n,throttle,reverse};
}
// Scenario signal follows brake priority and signed motion. Full oil with
// the brake is a service stop, not an engine load. Confirmed land reverse
// may have load only while its actual single-pedal command remains down.
export function scenarioDriveSignal(state,input,pace,enabled){
 const phase=state.phase,type=enabled?({air:'air',land:state.landVehicle==='trail_atv'?'atv':'truck',sea:'ski'})[phase]||null:null;
 if(!type)return {type:null,speed:0,throttle:0,reverse:false};
 const v=finite(state.v),reverse=phase==='land'&&v<-.04;
 const speed=clamp(Math.abs(v)/pace[type]);
 // Confirmed Rapier contact hands the craft over to the recovery solver.
 // Its inertia still drives the travel layer; the held pedal adds no thrust.
 const coasting=phase==='sea'&&!!state.physicalRecovery?.contact;
 // Tide Port's actual rigid-body ski has a physical reverse bucket in
 // both practice and the explicitly selected formal mode. The brake key
 // is not propulsion while stopping or arming reverse, and requesting
 // forward while sliding backwards is still a physical stop. Route the
 // existing engine feedback from the last real solver step, not the key
 // label. The original coasting and other vehicles are unchanged.
 const ski=phase==='sea'&&!coasting?(state.practice==='physical-ski'?state.practiceSki:
  state.formalRapierSki===true?state.physicalSki:null):null;
 if(ski&&Number.isFinite(ski.thrust)&&Number.isFinite(ski.signed)){
  const back=ski.thrust< -1e-5,ahead=ski.thrust>1e-5;
  const loaded=back?input.brake&&!input.gas:ahead&&input.gas&&!input.brake;
  return {type,speed,throttle:loaded?1:0,reverse:back||ski.signed<-.04};
 }
 const powered=!coasting&&(reverse?input.brake&&!input.gas:input.gas&&!input.brake);
 return {type,speed,throttle:powered?1:0,reverse};
}
// The guardrail/route keeps this pickup on the paved deck. Don't infer gravel
// from a near edge or infer tire slip/gear/RPM from pedal input.
export function pickupRoadRoll(stage,p={},stalled=false,startGrace=0){
 if(stage!=='land'||p.kind!==2||typeof p.road!=='string'||!p.road||stalled||startGrace>0)return 0;
 return clamp((Math.abs(finite(p.speed))-.065)/(NOMINAL[2]-.065));
}
export function engineBadge(stage,p,flags={}){
 if(stage==='land'&&flags.stalled)return {id:'stalled',name:'熄火 · 按 '+(flags.interactLabel||'E')+' 重启',icon:'!',tone:'halt'};
 if(stage==='land'&&flags.restart)return {id:'restart',name:'已重启 · S 倒车',icon:'✓',tone:'go'};
 if(flags.handoff&&['land','sea'].includes(stage))return {
  id:'handoff',name:stage==='sea'?'上艇就绪 · W 加速':'换乘就绪 · W 加速',icon:'✓',tone:'go'
 };
 if(stage==='land'&&p.speed<-.04)return {id:'reverse',name:'倒车',icon:'↶',tone:'normal'};
 return null
}
export function bumpPose(elapsed,kind,reduced){
 if(reduced||!Number.isFinite(elapsed)||elapsed<0||!kind)return {eye:0,pitch:0,border:0};
 const hard=kind==='hard',t=elapsed/(hard?.38:.24);
 if(t>=1)return {eye:0,pitch:0,border:0};
 // One short compression and settle, never a shake or a rapid flash.
 const hit=Math.sin(Math.PI*clamp(t))*(1-t);
 return {eye:hit*(hard?.19:.058),pitch:hit*(hard?.078:.024),border:hit*(hard?.28:.13)};
}
const ITEMS=new Set(['repair','scan','phantom']);
export function feedbackEvent(raw){
 // The existing mission keeps the item name in type after flattening details.
 // Recover the presentation event at this boundary, without rewriting rules or state.
 if(ITEMS.has(raw?.type)){
  return {...raw,item:raw.type,type:raw.id?'item-pick':'item-use'};
 }
 return raw
}
export const CUE_FOR={
 'item-pick':'pickup','item-use':'use','soft-hit':'collision','hard-hit':'stalled','restarted':'restart',
 'fuel-warning':'warning','rescue-warning':'warning',
};
export function alertRank(type){
 if(['fuel-warning','rescue-warning','hard-hit','restarted','lost','won'].includes(type))return 3;
 if(['item-pick','item-use','marine-kit-pick','marine-kit-use','land','sea','soft-hit','hit'].includes(type))return 2;
 return 1
}
export function createVehicleFeedback(){
 let bump=null,rest=-Infinity,ride=-Infinity,last=null,ends=0,rank=0;
 const state={
  reset(){bump=null;rest=ride=-Infinity;last=null;ends=rank=0;},
  accept(type,now,message,sound=undefined,visible=true){
   if(type==='hard-hit'||type==='soft-hit')bump={at:now,type:type==='hard-hit'?'hard':'soft'};
   if(type==='restarted')rest=now+1.55;
   if(type==='land'||type==='sea')ride=now+1.9;
   const priority=alertRank(type);
   if(visible&&message&&(now>=ends||priority>=rank||ends-now<1.87)){
    last={type,message};ends=now+2.55;rank=priority;
   }
   return sound===undefined?CUE_FOR[type]||null:sound;
  },
  read(now,reduced){return {
    cue:last&&now<ends?last:null,
    restart:now<rest,handoff:now<ride,
    motion:bumpPose(bump?now-bump.at:0,bump?.type,reduced),
  }}
 };return state;
}
