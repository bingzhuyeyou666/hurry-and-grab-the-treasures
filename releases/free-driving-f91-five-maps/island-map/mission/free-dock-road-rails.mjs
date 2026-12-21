import {roads} from '../routes.js';
import {nodeApron} from './urban/coastal-aprons.mjs';

// Mirrors only the actual PD's deck rails in land.js. These are the
// physical obstacles made there, not a lane-lock or navigation system.
export function practiceRails(terrain,road=roads.PD){
 const p=road.points,len=road.len;
 const boxes=[];
 const box=(id,x,z,w,l,h)=>boxes.push({id,x,z,h,w:w/2,l:l/2});
 const edge=(i,side,off)=>{
  const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];
  const d=Math.hypot(b.x-a.x,b.z-a.z);
  return [p[i].x+(b.z-a.z)*side*off/d,p[i].z-(b.x-a.x)*side*off/d];
 };
 for(let i=1;i<p.length;i++){
  if(nodeApron('PD',i,p.length,len))continue;
  const q=p[i],before=p[i-1],sea=terrain(q.x,q.z)<.45;
  if(!sea&&!(i>4&&i<p.length-4&&i%17<9))continue;
  const h=Math.atan2(q.x-before.x,q.z-before.z);
  for(const side of [-1,1]){
   if(sea){
    const [X,Z]=edge(i,side,1.105),[A,B]=edge(i-1,side,1.105);
    box('pd-bridge-rails-'+side+'-'+i,(X+A)/2,(Z+B)/2,.052,.790,h);
    box('pd-bridge-post-'+side+'-'+i,X,Z,.057,.075,h);
   }else{
    const [X,Z]=edge(i,side,1.1),[A,B]=edge(i-1,side,1.1);
    box('pd-road-rail-'+side+'-'+i,(X+A)/2,(Z+B)/2,.066,Math.hypot(X-A,Z-B),Math.atan2(X-A,Z-B));
   }
  }
 }
 return boxes;
}
