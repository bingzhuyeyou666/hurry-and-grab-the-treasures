import {CUDEM_PIXELS,CUDEM_BOUNDS,CUDEM_DX,CUDEM_DZ} from './noaa-waimanalo-chip.generated.mjs';
import {bedAt,clamp,ease} from './routes.mjs';

// Render-only height study of a patch already inaccessible by road/air and
// grounded to the old terrain. This module must never enter physics or water.
export const REEF_CUDEM_VISUAL=Object.freeze({left:95,right:145,near:279,far:379,
 minDry:.29,expectedNoDeltaOn:0});
const boundary=REEF_CUDEM_VISUAL;
const inside=(x,s)=>x>=boundary.left&&x<=boundary.right&&s>=boundary.near&&s<=boundary.far;
const read=(u,v,array=CUDEM_PIXELS,w=CUDEM_DX,h=CUDEM_DZ)=>{
 const x=clamp(u,0,1)*(w-1),s=clamp(v,0,1)*(h-1);
 const i=Math.min(w-2,Math.floor(x)),j=Math.min(h-2,Math.floor(s));
 const a=x-i,b=s-j,k=j*w+i;
 return ((1-a)*((1-b)*array[k]+b*array[k+w])+a*((1-b)*array[k+1]+b*array[k+w+1]))/32;
};
const minNine=(x,s,r)=>{
 let m=Infinity;
 for(const dx of [-r,0,r])for(const ds of [-r,0,r])m=Math.min(m,bedAt(x+dx,s+ds));
 return m;
};
export function reefReliefSource(x,s){
 const dx=(x-119)/46,ds=(s-328)/63,c=.9737,n=.2279;
 return read(.48+dx*c-ds*n,.50+dx*n+ds*c)
}
export function visualReefRelief(x,s,literal=bedAt(x,s)){
 if(!inside(x,s))return {height:literal,amount:0,dry:0,damp:0,real:null};
 const real=reefReliefSource(x,s),rim=ease((x-boundary.left)/10)*ease((boundary.right-x)/9)
  *ease((s-boundary.near)/14)*ease((boundary.far-s)/16);
 const y=literal;
 if(rim<1e-5)return {height:y,amount:0,dry:0,damp:0,real};
 // All above-water edits bounded by an already dry and physically
 // non-navigable bed. Protection is not just a line drawn on a route map.
 const oldDry=y>.29&&minNine(x,s,1.6)>.265;
 if(oldDry&&real>0){
  const m=ease((y-.29)/.84)*rim;
  const rock=clamp(real/90);
  const amount= Math.min(11.0,m*(10.3*Math.pow(rock,.79)+.7*rock));
  return {height:y+amount,amount,dry:m,damp:0,real};
 }
 return {height:y,amount:0,dry:0,damp:0,real};
}
export const reefScenicSurface=(x,s,base)=>visualReefRelief(x,s,base).height;
export { CUDEM_BOUNDS };
