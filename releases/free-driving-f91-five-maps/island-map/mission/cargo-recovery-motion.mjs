export const RECOVERY_TIME=1.48,RECOVERY_LIFT_END=.24,RECOVERY_TOUCH=1.13;
const clamp=x=>Math.max(0,Math.min(1,x));
const eased=x=>{const t=clamp(x);return t*t*(3-2*t)};
const mix=(x,y,t)=>x+(y-x)*t;
const cubic=(a,b,c,d,t)=>{const v=1-t;return v*v*v*a+3*v*v*t*b+3*v*t*t*c+t*t*t*d};
const planAt=(from,to,route,t)=>route?
 [cubic(from[0],route.a[0],route.b[0],to[0],t),cubic(from[2],route.a[1],route.b[1],to[2],t)]:
 [mix(from[0],to[0],t),mix(from[2],to[2],t)];
export function cargoAftRoute(from,to,backFrom,backTo,guards,shape){
 const [radius,below,above]=shape;
 for(const rise of [.43,.57,.73])for(const push of [.57,.81,1.06,1.31]){
  const a=[from[0]+backFrom[0]*push,from[2]+backFrom[1]*push];
  const b=[to[0]+backTo[0]*push,to[2]+backTo[1]*push];
  const route={a,b,rise,margin:Infinity};
  for(let i=0;i<=120;i++){
   const [x,y,z]=recoveryWire(from,to,RECOVERY_TIME*i/120,false,false,route).point;
   for(const guard of guards){
    const u=x*guard.ux+z*guard.uz,v=x*guard.vx+z*guard.vz;
    for(const slab of guard.slabs){
     const dx=Math.max(slab[2]-u,u-slab[3],0),dz=Math.max(slab[4]-v,v-slab[5],0);
     const dn=Math.max(slab[0]-(y+above),y-below-slab[1],0);
     const planar=Math.hypot(dx,dz)-radius;
     const gap=dn>0?Math.max(dn,planar):planar;
     route.margin=Math.min(route.margin,gap);
    }
   }
  }
  if(route.margin>=.027)return route;
 }
 return null;
}
export function recoveryWire(from,to,elapsed,reduced=false,skip=false,route=null){
 const u=Math.max(0,Math.min(RECOVERY_TIME,elapsed));
 if(reduced||skip||u>=RECOVERY_TIME)return {point:to.slice(),progress:1,beat:'stowed',turn:0};
 const t=eased((u-.05)/(RECOVERY_TOUCH-.05));
 const floor=Math.max(from[1],to[1]),midY=floor+(route?.rise??.43);
 const lift=eased(u/RECOVERY_LIFT_END);
 const down=eased((u-.79)/(RECOVERY_TOUCH-.79));
 const landing=u>RECOVERY_TOUCH?.031*Math.sin(Math.PI*clamp((u-RECOVERY_TOUCH)/.27))*(1-clamp((u-RECOVERY_TOUCH)/.27)):0;
 if(u>=RECOVERY_TOUCH)return {point:[to[0],to[1]+landing,to[2]],progress:1,beat:'land',turn:0};
 const y=u<RECOVERY_LIFT_END?mix(from[1],midY,lift):mix(midY,to[1],down);
 const [x,z]=planAt(from,to,route,t);
 return {point:[x,y,z],progress:t,
 beat:u<RECOVERY_LIFT_END?'lift':u<RECOVERY_TOUCH?'cross':'land',turn:.19*Math.sin(Math.PI*t)};
}
export function disabledSkiRoll(elapsed,reduced){
 if(reduced||!Number.isFinite(elapsed)||elapsed<0)return 0;
 return .075*eased(elapsed/.31)+.108*Math.sin(elapsed*14)*Math.exp(-elapsed*5.6);
}
export function realRepairCue(item,gain,current){
 if(item!=='repair'||!(gain>0)||gain>36||!(current>0&&current<=100))return null;
 return {gain,to:current,from:Math.max(0,current-gain)};
}

export function dockRiderLoad(mount,reduced=false){
 if(reduced||!(mount>0&&mount<1))return {y:0,pitch:0,roll:0};
 const boot=clamp((mount-.30)/.70),sit=clamp((mount-.52)/.48);
 const step=Math.sin(Math.PI*boot)**2,weight=Math.sin(Math.PI*sit)**2;
 return {y:-.032*weight-.009*step,pitch:.024*weight,roll:.051*step*(1-.59*weight)};
}
