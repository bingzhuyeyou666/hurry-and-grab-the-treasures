/* View-only staging. Mission still owns the road, arrivals, rewards and every clock. */
export const TICK=1/60,DOCK_END=360,SKI_FRAMES=67,SKI_MOUNT_AT=DOCK_END-SKI_FRAMES;
export const AIR_EXIT_TIME=2.0,BIKE_MOUNT=1.31,PICKUP_MOUNT=1.66,BOARD_TAIL=.18;
export const startFor={
 BikeMount:[-.760,-.938,.370],SkiDockMount:[0,.094,1.330],PickupMount:[-1.13,-1.10,.13]
};
export const exitFoot=[-2.06,-1.2567,-1.07];
export const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export const atApron=m=>m.stage==='landing'&&m.stageTick>=660;
export function transferClock(){
 let exit=null, land=null, starts=0, last=null, handoff=null;
 return {
  get exit(){return exit},
  get land(){return land},
  get handoff(){return handoff},
  get active(){return !!(exit&&!exit.ready||land)},
  get audit(){return {exit:exit&&{...exit},land:land&&{...land},starts,last,handoff}},
  reset(){exit=null;land=null;last=null;handoff=null;starts=0},
  arrive(m,reduce=false){
   if(exit||!atApron(m))return false;
   exit={t:reduce?AIR_EXIT_TIME:0,ready:!!reduce,skip:!!reduce};
   return true
  },
  advanceExit(m,dt,reduce=false){
   if(!atApron(m)||!exit||exit.ready)return false
   const skip=reduce||exit.skip;
   exit.t=skip?AIR_EXIT_TIME:Math.min(AIR_EXIT_TIME,exit.t+Math.max(0,dt));
   if(exit.t<AIR_EXIT_TIME)return false;
   exit.ready=true;exit.skip=!!skip;return true
  },
  start(m,pick=m.landPick,walk=1.06){
   if(land||!atApron(m)||!exit?.ready||!(pick===1||pick===2))return false;
   land={t:0,pick,walk:clamp(walk,.55,4.65),skip:false};
   starts++;return true
  },
  skip(m){
   if(m.stage==='dock')return true;
   if(m.stage!=='landing')return false;
   if(exit&&!exit.ready){exit.skip=true;return true}
   if(land){land.skip=true;return true}
   return false
  },
  advanceLand(m,dt,reduce=false){
   if(!atApron(m)||!land)return false;
   const duration=land.walk+(land.pick===2?PICKUP_MOUNT:BIKE_MOUNT)+BOARD_TAIL;
   const skip=reduce||land.skip;
   land.t=skip?duration:Math.min(duration,land.t+Math.max(0,dt));
   if(land.t<duration)return false;
   last={kind:land.pick===2?'truck':'bike',skipped:!!skip,t:land.t};
   handoff=land.pick;land=null;
   return true
  }
 }
}
export function finishDock(m){
 if(m.stage!=='dock')return 0;
 let steps=0;
 while(m.stage==='dock'&&steps<DOCK_END){m.step(TICK,{});steps++}
 return steps
}
export function dockPhase(tick){
 return {walk:clamp(tick/SKI_MOUNT_AT),active:tick>=SKI_MOUNT_AT,
  mount:clamp((tick-SKI_MOUNT_AT)/SKI_FRAMES),settle:ease((tick-318)/(DOCK_END-318))}
}
export function boardPhase(t,walk=1.06,pick=1){
 const duration=pick===2?PICKUP_MOUNT:BIKE_MOUNT;
 return {walk:clamp(t/walk),active:t>=walk,mount:clamp((t-walk)/duration),
  settle:ease((t-walk-duration*.69)/(BOARD_TAIL+duration*.31))}
}
/* Visual panel schedules. A skip reaches the identical closed driving pose. */
export function canopyAngle(u){return 1.05*ease((u-.06)/.23)}
export function doorAngle(u){return -1.27*ease((u-.13)/.20)*(1-ease((u-.81)/.19))}
