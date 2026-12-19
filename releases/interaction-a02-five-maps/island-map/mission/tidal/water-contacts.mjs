import {solids} from './routes.mjs';

// Tie the contact strip to the same geometric faces used by the eye and Rapier.
// Render-only. Refuse silent offset from a future artist's rotated or raised asset.
export const contactNames=Object.freeze(['northQuay','breakwater','outer','tide-L','tide-R']);
export function contactBoxes(placements=solids){
 return Object.freeze(contactNames.map(name=>{
  const o=placements.find(x=>x.id===name);
  if(!o||o.yaw!==0||o.center.y-o.half.y>=0||o.center.y+o.half.y<=0)
   throw Error('Tidal shoreline contact needs a static waterline rectangle: '+name);
  return Object.freeze([o.center.x-o.half.x,-o.center.z-o.half.z,o.center.x+o.half.x,-o.center.z+o.half.z]);
 }));
}
export const contactBounds=Object.freeze([-54,305,90,435]);
export const contactWidth=2.05;
export function contactSample(x,s,boxes=contactBoxes()){
 if(x<contactBounds[0]||s<contactBounds[1]||x>contactBounds[2]||s>contactBounds[3])return {distance:Infinity,source:null};
 let best=Infinity,source=null;
 boxes.forEach(([l,n,r,f],i)=>{
  const u=Math.max(l-x,x-r),v=Math.max(n-s,s-f);
  if(u<0&&v<0)return;
  const dd=Math.hypot(Math.max(0,u),Math.max(0,v));
  if(dd<best){best=dd;source=contactNames[i]}
 });
 return best<contactWidth?{distance:best,source}:{distance:Infinity,source:null};
}

export const tidePostTops=(placements=solids)=>contactNames.slice(3).map(id=>{
 const actor=placements.find(a=>a.id===id);
 if(!actor)throw Error('Missing Tide Port contact post '+id);
 return actor.center.y+actor.half.y;
});
