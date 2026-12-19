// Visual-only talus and vegetation study. The real route/bed are sampled,
 // not written; the native strip, guard rails and collisions retain R24.
import {roads} from './routes.js'
import {halfRoadWidth} from './mission/course.mjs'
const cap=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const xz=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
const cells=new Map();
for(const [key,r] of Object.entries(roads))for(let i=1;i<r.points.length;i++){
 const a=r.points[i-1],b=r.points[i],l=(i-.5)*r.len/(r.points.length-1),left=halfRoadWidth(key,l,-1),right=halfRoadWidth(key,l,1);
 for(let x=Math.floor((Math.min(a.x,b.x)-13)/8);x<=Math.floor((Math.max(a.x,b.x)+13)/8);x++)
 for(let z=Math.floor((Math.min(a.z,b.z)-13)/8);z<=Math.floor((Math.max(a.z,b.z)+13)/8);z++){
  const k=x+':'+z;if(!cells.has(k))cells.set(k,[]);
  cells.get(k).push([a,b,left,right])
 }
}
export function vergeLaneGap(x,z){
 let gap=Infinity;
 for(const [a,b,left,right] of cells.get(Math.floor(x/8)+':'+Math.floor(z/8))||[]){
  const u=b.x-a.x,v=b.z-a.z,s=cap(((x-a.x)*u+(z-a.z)*v)/(u*u+v*v));
  gap=Math.min(gap,Math.hypot(x-a.x-u*s,z-a.z-v*s)-(u*(z-a.z)-v*(x-a.x)<0?left:right));
 }
 return gap
}
export function ravinePlan(ground,noise){
 const r=roads.AS,seed0=18217;
 let seed=seed0;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const out=[],groups=[];let a,last=-Infinity;
 function add(group,kind,x,z,s,grade,yaw){
  const y=ground(x,z),step=kind==='rock'?.32:.21,dx=ground(x+step,z)-ground(x-step,z),dz=ground(x,z+step)-ground(x,z-step);
  const slope=Math.hypot(dx,dz)/(2*step),bound=kind==='rock'?s*2.16:s*1.23;
  const gap=vergeLaneGap(x,z)-bound;
  if(!Number.isFinite(y)||y<2.36||y>12.5||gap<.62||slope>(kind==='fern'?1.15:2.18))return false;
  // Rooted stones are aligned to the local slope. Perimeter clearance
  // is audited after applying each actual scan's source geometry.
  const angle=kind==='rock'?Math.atan2(dx,dz)+.31*(rand()-.5):yaw;
  out.push({group,kind,x,y,z,s,angle,grade,slope,gap});
  return true;
 }
 for(let i=1;i<r.points.length-1;i++){
  a=r.points[i];const x=a.x,z=a.z,k=i*r.len/(r.points.length-1);
  if(x<349||x>447||z<230||z>260||k-last<3.71)continue;
  last=k;
  const b=r.points[i+1],c=r.points[i-1],l=xz(b,c.x,c.z),nt=(b.z-c.z)/l,nb=-(b.x-c.x)/l;
  const tx=-nb,tz=nt;
  for(const side of [-1,1]){
   const w=halfRoadWidth('AS',k,-side);
   const north=side>0,spacing=noise(x*.125,z*.193),pocket=spacing+rand()*.3;
   if(pocket<.39||(!north&&groups.length%3===1&&pocket<.62))continue;
   const u=w+1.09+rand()*(north?3.92:2.35),cx=x+side*nt*u,cz=z+side*nb*u;
   const index=groups.length,before=out.length;
   const r0=.26+.43*rand()**2;
   add(index,'rock',cx,cz,r0,0,0);
   for(let d=0;d<5;d++){
    const X=cx+tx*(rand()-.5)*3.0+side*nt*(rand()*.91-.23),
      Z=cz+tz*(rand()-.5)*3.0+side*nb*(rand()*.91-.23);
    add(index,'rock',X,Z,.066+rand()**2*.24,d<2?0:1,0);
   }
   if(pocket>.53)for(let d=0;d<3;d++){
    const k0=(rand()-.5)*2.3,u0=.24+rand()*.88;
    add(index,'fern',cx+tx*k0+side*nt*u0,cz+tz*k0+side*nb*u0,.34+rand()*.43,d===2?1:0,rand()*6.283);
   }
   if(out.length>before)groups.push({x:cx,z:cz,side,first:before,count:out.length-before});
  }
 }
 return {groups,out};
}
