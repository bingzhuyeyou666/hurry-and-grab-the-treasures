// Advisory only. Route d is the existing arc length; world station s is not monotonic here.
import {advisory,hardStops,point,clamp} from './routes.mjs'
const road='switchback',resolution=.125,instant=12.2;
export const hairpins=Object.freeze(hardStops.map((apex,i)=>{
 let start=apex,end=apex,safe=advisory(road,apex);
 while(start>apex-32&&advisory(road,start)<instant){safe=Math.min(safe,advisory(road,start));start-=resolution}
 while(end<apex+16&&advisory(road,end)<instant){safe=Math.min(safe,advisory(road,end));end+=resolution}
 const d=point(road,apex+7).yaw-point(road,apex-7).yaw;
 const turn=Math.atan2(Math.sin(d),Math.cos(d))<0?'右':'左';
 return Object.freeze({index:i+1,start,end,apex,turn,kph:Math.floor(safe*3.6)})
}));
export function brakePreview(d,v){
 if(!Number.isFinite(d)||!Number.isFinite(v)||v<0)return null;
 for(const bend of hairpins){
  if(d>bend.end)continue;
  const speed=bend.kph/3.6,ahead=d<bend.start;
  // A human-readable cue, not a braking controller: reaction allowance and downhill margin.
  const over=v>speed+.35,need=clamp(v*.8+Math.max(0,v*v-speed*speed)/35+.7,0,24);
  if(ahead&&(!over||bend.start-d>need))return null;
  return {turn:bend.turn,kph:bend.kph,index:bend.index,ahead,over}
 }
 return null
}
