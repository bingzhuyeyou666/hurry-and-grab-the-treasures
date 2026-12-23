/* Game-only rival animation. The aircraft is fictional. NPC and player travel
 * actual world positions. Gates count physical visits; never add an arc based
 * on speed, forcibly rotate the player, or reject an overlapping "catch".
 */
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const ease=v=>{const t=clamp(v,0,1);return t*t*(3-2*t);};
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const move=(a,b,d)=>a+clamp(b-a,-d,d);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const range=(a,b)=>Math.hypot(flat(a,b),a.y-b.y);
export const WORLD_PLACES=[
 {x:470,z:462,y:92},{x:192,z:424,y:72},{x:80,z:252,y:63},
 {x:161,z:102,y:86},{x:520,z:35,y:112},{x:944,z:85,y:71},
 {x:975,z:204,y:52},{x:743,z:274,y:64},{x:618,z:420,y:95}
].map(Object.freeze);
const RATE=1.09,SPEED=14.27,RAISE=13.1;
const PACE=10;
const MARGIN={x0:-332,x1:1068,z0:-28,z1:772,ceiling:181};
function placeDistance(x,y){return Math.hypot(x.x-y.x,x.z-y.z);}
const origin={x:520,z:248};
const bearing=p=>Math.atan2(p.x-origin.x,p.z-origin.z);
const rad=p=>flat(p,origin);
function waypointPassed(p,g,next){
 const dx=p.x-g.x,dz=p.z-g.z,wx=next.x-g.x,wz=next.z-g.z,l=Math.hypot(wx,wz);
 // The obstacle-free original in-game survey waystations have large actual
 // region gates. Crossing the departure plane is only counted in this region.
 return Math.hypot(dx,dz)<33||(dx*wx+dz*wz)>0&&Math.abs(dx*wz-dz*wx)/l<71&&(dx*wx+dz*wz)/l<=67;
}
function sampleHeading(b,h,seconds,pace){const d=wrap(h-b.h),turn=clamp(d/RATE,-seconds,seconds),s=Math.sign(turn)||1;
 const theta=b.h+turn*RATE,remaining=seconds-Math.abs(turn),ratio=pace/(RATE*s);
 if(!turn)return {x:b.x+pace*seconds*Math.sin(theta),z:b.z+pace*seconds*Math.cos(theta)};
 return {x:b.x+ratio*(Math.cos(b.h)-Math.cos(theta))+pace*remaining*Math.sin(theta),z:b.z+ratio*(Math.sin(theta)-Math.sin(b.h))+pace*remaining*Math.cos(theta)};
}
function airDistance(a,p,t){
 const climb=(p.verticalActual||0),speed=p.speed,side=1.28*T(t);
 const fx=p.x+speed*t*Math.sin(p.h),fz=p.z+speed*t*Math.cos(p.h),y=clamp(p.y+climb*t,13,181);
 const straight=Math.hypot(a.x-fx,a.z-fz),turnTo=Math.abs(wrap(heading(p,a)-p.h)),swing=Math.max(0,t-turnTo/.74);
 const canReach=Math.max(0,flat(a,p)-12.8*swing);
 return Math.hypot(Math.max(0,Math.min(straight-side,canReach+5)),Math.max(0,Math.abs(a.y-y)-1.65*t));
}
function T(t){return t*t}
function select(b,p,g,space,env){
 const h=heading(b,g), nearby=range(b,p), intensity=ease((169-nearby)/117),pace=PACE+(SPEED-PACE)*intensity;
 const gAngle=bearing(g);const a0=bearing(b);const tangent=wrap(a0-Math.PI*.5-h),away=wrap(heading(p,b)-h); const orders=[tangent,wrap(tangent-.33),wrap(tangent+.33),0,-.30,.30,-.61,.61,-.95,.95,-1.28,1.28,-1.70,1.70,-2.15,2.15,Math.PI,away,wrap(away-.33),wrap(away+.33)];
 let best=null;
 for(const deg of orders){
  if(intensity<.0001&&Math.abs(deg)>.95)continue;
  const dir=wrap(h+deg);
  for(const ar of (intensity>.10?[-1,0,1]:[0])){
   const dy0=clamp((g.y-b.y)*.46,-7.8,7.8), climb=ar===0?dy0:ar*RAISE;
   let gap=Infinity,soon=Infinity,wall=0;
   for(const t of [.35,.72,1.4,2.35,3.8,5.6,7.1,9.2]){
    const a=sampleHeading(b,dir,t,pace), floor=space.low(a.x,a.z)+1;
    const easeT=Math.min(t,Math.abs(climb-b.up)/16.5);
    a.y=clamp(b.y+b.up*easeT+.5*Math.sign(climb-b.up)*16.5*easeT*easeT+climb*(t-easeT),Math.min(env.ceiling,floor),env.ceiling-1);
    const edge=Math.min(a.x-env.x0,env.x1-a.x,a.z-env.z0,env.z1-a.z);
    if(b.entered&&rad(a)<134)wall+=.80*(134-rad(a));
    if(edge<7)wall+=25+(7-edge)*4;
    else if(edge<24)wall+=(24-edge)*.24;
    if(floor>b.y+Math.max(climb,3)*t+.5)wall+=(floor-b.y-Math.max(climb,3)*t)*17;
    const d=airDistance(a,p,t);
    gap=Math.min(gap,d);
    if(t<3.9)soon=Math.min(soon,d);
   }
   const through=sampleHeading(b,dir,4.25,pace),towardGate=placeDistance(b,g)-placeDistance(through,g);
   const orbital=rad(b)>83&&rad(through)>81?-wrap(bearing(through)-a0)*Math.min(320,rad(b))*1.48:0;
   const progress=b.entered?.36*towardGate+orbital:towardGate;
   const rollback=b.entered?45*Math.max(0,wrap(bearing(through)-a0)):0;
   const close=ease((64-nearby)/38);
   const avoidCost=intensity*(10.5*Math.min(0,gap-25)+.66*Math.min(gap,39)+close*(18.45*Math.min(0,soon-21)+.55*Math.min(soon,28)));
   const score=progress*.82+avoidCost-wall-rollback-4.5*Math.abs(deg)-.18*Math.abs(climb-dy0)-
    .80*Math.abs(wrap(dir-b.request))-2.25*(ar!==0&&Math.sign(b.climb)===-ar);
   if(!best||score>best.score)best={dir,climb,pace,score,gap};
  }
 }
 return best;
}
export function createCircuitCarrier(start,space,env=MARGIN){
 let b={...start,bank:0,pitch:0,up:0,index:0,circle:0,entered:false,request:start.h,climb:0,i:0,pace:start.speed,closest:Infinity};
 return {read:()=>({...b}),step(p,dt){
  const q=b,next=WORLD_PLACES[(q.index+1)%WORLD_PLACES.length],g=WORLD_PLACES[q.index];
  if(++q.i%5===1){const n=select(q,p,g,space,env);q.request=n.dir;q.climb=n.climb;q.pace=n.pace;q.closest=n.gap;}
  const h=wrap(q.h+clamp(wrap(q.request-q.h),-RATE*dt,RATE*dt)),mid=q.h+wrap(h-q.h)*.5;
  const speed=move(q.speed,q.pace,3.1*dt),dx=Math.sin(mid)*speed*dt,dz=Math.cos(mid)*speed*dt;
  let x=q.x+dx,z=q.z+dz;
  const up=move(q.up,q.climb,16.5*dt);
  const y=clamp(q.y+up*dt,space.low(q.x,q.z),env.ceiling);
  const bounded=space.legal(x,y,z);if(!bounded){x=q.x;z=q.z;}
  // This event uses actual occupied positions. The departing sector cannot
  // count the same gate twice or award a lap while the carrier sits still.
  let idx=q.index,circle=q.circle,entered=q.entered;
  const state={x,z},oldAng=bearing(q),newAng=bearing(state),delta=wrap(newAng-oldAng),to=wrap(bearing(g)-oldAng);
  const crossed=delta<0&&to<=0&&to>=delta&&rad(state)>86;
  if(Math.abs(dx)+Math.abs(dz)>.02&&bounded&&(q.entered?crossed:waypointPassed(state,g,next))){
   idx=(q.index+1)%WORLD_PLACES.length;if(idx===1){if(entered)circle++;else entered=true;}
  }
  b={...q,x,y,z,h,speed,up,index:idx,circle,entered,boundary:!bounded,
   bank:move(q.bank,-wrap(h-q.h)/dt*.26,1.75*dt),
   pitch:move(q.pitch,clamp(Math.atan2(y-q.y,Math.hypot(x-q.x,z-q.z)),-.28,.28),1.4*dt)};
  return {...b};
 }};
}
