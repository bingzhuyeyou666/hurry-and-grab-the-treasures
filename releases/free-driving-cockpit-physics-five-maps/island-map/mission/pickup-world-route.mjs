import {roads,nodes} from '../routes.js';
import {lanePoint,PICKUPS,OBSTACLES,leftToDock} from './course.mjs';
import {overlap,HW,HL,parked} from './free-dock-drive.mjs';

const CELL=7;
const bucket=(x,z)=>Math.floor(x/CELL)+':'+Math.floor(z/CELL);
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const normalize=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const WORLD_PICKUP_KMH=3.6/.394; // exact 0.394 world units per original Blender model metre
export const PARK_SPEED_SUFFIX=""; // unchanged readable unit, converted using the verified shell scale
export const landedClearance=.023;
export function playerFromActor(a){
 return {x:a.p.x,y:a.p.y,z:a.p.z,h:a.heading,speed:a.speed,hp:a.hp};
}
export function targetRect(a,pad=landedClearance){
 return {id:'rival-body',x:a.x,z:a.z,h:a.h,w:HW+pad,l:HL+pad};
}
export const secureDockPose=p=>parked(p)&&Math.abs(p.y-2.98)<.23;
export function buildRoadGuide(){
 const cells=new Map();
 for(const [road,{points:P,len}] of Object.entries(roads)){
  const ds=len/(P.length-1);
  for(let i=1;i<P.length;i++){
   const a=P[i-1],b=P[i],dx=b.x-a.x,dz=b.z-a.z,span2=dx*dx+dz*dz;
   const v={road,len,i,ds,a,b,dx,dz,span2,h:heading(a,b)};
   for(let x=Math.floor((Math.min(a.x,b.x)-5)/CELL);x<=Math.floor((Math.max(a.x,b.x)+5)/CELL);x++)
   for(let z=Math.floor((Math.min(a.z,b.z)-5)/CELL);z<=Math.floor((Math.max(a.z,b.z)+5)/CELL);z++){
    const k=x+':'+z;
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(v);
   }
  }
 }
 function find({x,z,h},previous=''){
  let best=null;
  for(const o of cells.get(bucket(x,z))||[]){
   const cx=x-o.a.x,cz=z-o.a.z,t=clamp((cx*o.dx+cz*o.dz)/o.span2,0,1);
   const d2=(cx-t*o.dx)**2+(cz-t*o.dz)**2;
   const angle=normalize(h,o.h),cost=d2+.12*Math.sin(angle)**2+(o.road===previous?0:.09);
   if(best&&cost>=best.cost)continue;
   const s=(o.i-1+t)*o.ds,reverse=Math.cos(angle)<0,lateral=(o.dx*cz-o.dz*cx)/Math.sqrt(o.span2);
   best={road:o.road,s,len:o.len,h:o.h,reverse,lateral,d2,cost,left:leftToDock(o.road,s)};
  }
  return best;
 }
 return {find,nodes};
}
const anchored=(o)=>{const {p,t}=lanePoint(o.road,o.s,o.lane);return {...o,x:p.x,z:p.z,h:Math.atan2(t.x,t.z)};};
export const streetCargo=OBSTACLES.map(o=>({...anchored(o),w:o.halfWidth,l:o.halfLength}));
export const streetKits=PICKUPS.map(anchored);
export function touchingItem(a,b,i){
 const dx=b.x-a.x,dz=b.z-a.z;
 const t=clamp(((i.x-a.x)*dx+(i.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(i.x-a.x-t*dx,i.z-a.z-t*dz)<=.54;
}
export function signedSpacing(player,rival,guide){
 const x=player.x-rival.x,z=player.z-rival.z,s=Math.sin(rival.h),c=Math.cos(rival.h);
 const nav=guide.find(player),r=guide.find(rival);
 return {centre:Math.hypot(x,z),along:x*s+z*c,side:x*c-z*s,physicalClear:!overlap(player,targetRect(rival,0)),
  routeProgress:nav&&r?(r.left-nav.left):null,nav:nav?.road??null,rivalRoute:r?.road??null};
}
