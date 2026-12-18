// Pure visual sampling of the reservoir's existing route-local currents.
// No velocity is fed back to the race or to the shared renderer.
import {clamp,course,currentAtStation,ease,point,width} from './routes.mjs';
export const FOAM_COUNT=72;
export function createFoamPlan(route=null){
 return Array.from({length:FOAM_COUNT},(_,i)=>{
  const id=route|| (i%2?'rapid':'quiet'), n=i>>1;
  const d=route?34+i*3.63+Math.sin(i*2.61)*1.59:36+(n>>1)*15.24+(n%2?3.4:0)+Math.sin(i*2.61)*1.62;
  const p=point(id,d);
  const strip=route?[-.48,.49,.05][i%3]:(n%2?1:-1)*.32;
  return {id,d,s:-p.z,lane:(strip+Math.sin(i*.737)*.11)*width(id,d),phase:(i*.61803398875)%1,seed:i};
 });
}
export function sampleFoam(seed,t,reduce=false){
 const {id,d,s,lane,phase}=seed;
 const u=(phase+t*.575)%1,age=reduce?0:1.38*u;
 // Midpoint sample over the short lifetime bounds drift while preserving
 // signed water movement. This is an appearance, not hydraulic integration.
 const wind=currentAtStation(id,s,t-age*.5),at=clamp(d+wind.along*age,0,course[id][1]);
 const side=clamp(lane+wind.across*age,-width(id,at)*.80,width(id,at)*.80);
 const p=point(id,at,side);
 const vx=p.t.x*wind.along-p.t.z*wind.across,vz=p.t.z*wind.along+p.t.x*wind.across;
 const speed=Math.hypot(vx,vz);
 const fade=reduce?1:ease(u/.12)*ease((1-u)/.14);
 const energy=ease((speed-.11)/1.15),show=fade*energy;
 return {x:p.x,z:p.z,yaw:Math.atan2(-vx,-vz),width:show*(1.48+Math.min(5,speed)*.17),length:show*(3.20+Math.min(6,speed)*.56),
  course:at,side,vx,vz,along:wind.along,across:wind.across};
}
export function makeFoamTexture(doc){
 const canvas=doc.createElement('canvas');canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d');
 // Tapered off-axis streaks, brightest at the loose downstream gathering
 // and dissolving into thinner lines. No glyph, HUD arrow or extra mesh.
 for(let i=0;i<17;i++){
  const x=9+(i*17.37)%46,y=6+(i*8.73)%39,dy=11+(i*11.23)%22;
  const end=Math.min(62,y+dy),bend=Math.sin(i*1.973)*3.5,weight=1.38+(i%4)*.48;
  const tint=ctx.createLinearGradient(x,y,x,end);
  tint.addColorStop(0,'rgba(236,255,251,0)');
  tint.addColorStop(.17,'rgba(239,255,254,.90)');
  tint.addColorStop(.44,'rgba(228,251,247,.56)');
  tint.addColorStop(1,'rgba(213,248,237,0)');
  ctx.strokeStyle=tint;ctx.lineWidth=weight;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(x,y);ctx.quadraticCurveTo(x+bend,y+5,x+bend*.79,end);ctx.stroke();
 }
 return canvas;
}
