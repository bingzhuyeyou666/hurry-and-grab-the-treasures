// Advisory only: samples the same interpolated bed under the same keel.
// No forced direction, shape casts, route decisions or movement changes.
import {clamp,keel} from './routes.mjs'
import {reefVisualMarkers63} from './marker-contact-r63.mjs'
const red=reefVisualMarkers63().filter(m=>m.kind===3),recent=new WeakMap();
const fractions=[.38,.70,1], maxSampleAge=.04;
export function reefShoalGuide(r){
 const boat=r.reefSki;
 if(!boat||r.stage!=='sea'||r.hit)return null;
 const x=r.location.x,s=r.s,yaw=boat.yaw,motion=boat.motion,v=r.v,depth=r.depth;
 if(s<252||s>454||v<1.2&&depth>=.46)return null;
 const prior=recent.get(r),t=r.t,diff=t-(prior?.time??-1);
 if(prior&&diff>=0&&diff<maxSampleAge&&Math.abs(yaw-prior.yaw)<.065&&Math.hypot(x-prior.x,s-prior.s)<.38)
  return prior.value;
 const co=Math.cos(motion),si=Math.sin(motion),cx=Math.cos(yaw),cs=Math.sin(yaw);
 const distance=clamp(v*.79+.85,3.25,14.4);
 const point=(d,l)=>({x:x-si*d+co*l,s:s+co*d+si*l});
 function score(side){
  let min=Infinity,aim=null;
  for(const f of fractions){
   const d=f*distance,l=side*(.36+.25*d),q=point(d,l);
   min=Math.min(min,keel(q.x,q.s,yaw));aim=q;
  }
  return {min,aim};
 }
 const forward=v>=1.2?score(0).min:Infinity;
 const risk=forward<.41||depth<.46;
 let value=null;
 if(risk){
  const nearbyRed=red.some(o=>{
   const dx=o.x-x,ds=o.s-s;
   return dx*dx+ds*ds<42.25&&-dx*si+ds*co>-.65;
  });
  let side=null,left=null,right=null;
  if(v>=1.2&&Math.cos(yaw-motion)>.83){
   const a=score(-1),b=score(1),deep=a.min>b.min?a:b,shallow=deep===a?b:a;
   const relative=(deep.aim.x-x)*cx+(deep.aim.s-s)*cs;
   left=a.min;right=b.min;
   if(deep.min>.54&&deep.min-shallow.min>.21&&Math.abs(relative)>.62)
    side=relative<0?'left':'right';
  }
  value={side,nearbyRed,forward:Number.isFinite(forward)?forward:null,left,right};
 }
 recent.set(r,{time:t,x,s,yaw,value});return value;
}
