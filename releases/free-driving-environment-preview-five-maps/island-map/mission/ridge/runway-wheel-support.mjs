import {deck,RIDGE_RUNWAY_SLAB} from './routes.mjs';
import {AIR_A_WHEEL_POINTS as points,AIR_A_WHEEL_FACES as faces,AIR_A_WHEEL_CENTRES as centres} from '../air-a-wheel-boundary.mjs';
// Game collision/support against the actual two visible horizontal surfaces,
// at the original model scale. This is a geometric support layer, not a new
// aircraft or suspension physics simulation.
const [cx,cy,station,w,h,d]=RIDGE_RUNWAY_SLAB,slabY=cy+h/2;
const apron=deck().position.slice(-12),a=Array.from({length:4},(_,i)=>Array.from(apron.subarray(i*3,i*3+3)));
const polygon=(vertices,y,id)=>{
 const edges=vertices.map((v,i)=>{const n=vertices[(i+1)%vertices.length],dx=n[0]-v[0],dz=n[1]-v[1];return [-dz,dx,dx*v[1]-dz*v[0]];});
 return {edges,y,id};
};
const facesOnGround=[
 polygon([[cx-w/2,-station-d/2],[cx+w/2,-station-d/2],[cx+w/2,-station+d/2],[cx-w/2,-station+d/2]],slabY,'slab'),
 polygon([a[2],a[3],a[1],a[0]].map(q=>[q[0],q[2]]),a[0][1],'apron')
];
const value=(q,[x,z,c])=>q[0]*x+q[2]*z-c;
export function ridgePavedSurface(x,z){
 let y=-Infinity;
 for(const s of facesOnGround)if(s.edges.every(e=>value([x,0,z],e)>=-1e-8))y=Math.max(y,s.y);
 return y;
}
function clip(vertices,edge){
 const out=[];
 let a=vertices.at(-1),va=value(a,edge);
 for(const b of vertices){
  const vb=value(b,edge);
  if((va>=0)!==(vb>=0)){
   const t=va/(va-vb);
   out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
  }
  if(vb>=0)out.push(b);
  a=b;va=vb;
 }
 return out;
}
function minimum(vertices,s){
 const masks=vertices.map(v=>s.edges.reduce((mask,e,i)=>value(v,e)<-1e-9?mask|(1<<i):mask,0));
 let common=(1<<s.edges.length)-1,any=0,best=null;
 const take=v=>{if(!best||v[1]<best[1])best=v;};
 for(let i=0;i<masks.length;i++){const m=masks[i];common&=m;any|=m;if(!m)take(vertices[i]);}
 if(common)return null;
 if(!any)return best;
 for(const f of faces){
  // Faces entirely in or beyond an edge do not require polygon clipping.
  if((masks[f[0]]&masks[f[1]]&masks[f[2]])||!(masks[f[0]]|masks[f[1]]|masks[f[2]]))continue;
  let q=f.map(i=>vertices[i]);
  for(const e of s.edges){q=clip(q,e);if(!q.length)break;}
  for(const p of q)take(p);
 }
 return best;
}
const rotated=(p,local,[c,s,cp,sp,cy,sy])=>{
 const [u,v,w]=local;
 const x=u*c-v*s,y=u*s+v*c,z=y*sp+w*cp;
 return [p.x+x*cy+z*sy,y*cp-w*sp,p.z-x*sy+z*cy];
};
// The required root height is the first contact of each actual outer tyre
// hull with either existing slab or apron, considering edge intersections.
// All points are transformed with the same YXZ orientation as the GLB.
export function ridgeWheelSupports(p){
 const wheels=[],rotation=[Math.cos(p.bank),Math.sin(p.bank),Math.cos(p.pitch),Math.sin(p.pitch),Math.cos(p.yaw),Math.sin(p.yaw)];
 for(const wheel of centres){
  const [x,y,z]=wheel.position,vertices=points.map(v=>rotated(p,[x+v[0],y+v[1],z+v[2]],rotation));
  let best=null;
  for(const s of facesOnGround){
   const contact=minimum(vertices,s);
   if(!contact)continue;
   const requiredY=s.y-contact[1];
   if(!best||requiredY>best.requiredY)
    best={name:wheel.name,requiredY,point:[contact[0],s.y,contact[2]],surface:s.id,gap:p.y-requiredY};
  }
  if(!best)return null;
  wheels.push(best);
 }
 return {height:Math.max(...wheels.map(w=>w.requiredY)),wheels};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const track=centres[2].position[0]-centres[0].position[0],span=(centres[0].position[2]+centres[2].position[2])*.5-centres[1].position[2];
// Fit a small support attitude by the three measured contact heights. The
// existing game attitude slew, not this target, controls motion toward it.
export function ridgeSupportAttitude(p){
 let bank=0,pitch=0,read=null;
 for(let k=0;k<7;k++){
  read=ridgeWheelSupports({...p,bank,pitch});
  if(!read)return null;
  const [l,n,r]=read.wheels.map(w=>w.requiredY),rear=(l+r)*.5;
  if(Math.max(l,n,r)-Math.min(l,n,r)<.000015)break;
  bank=clamp(bank+Math.atan((r-l)/track),-.09,.09);
  pitch=clamp(pitch+Math.atan((n-rear)/span),-.075,.075);
 }
 read=ridgeWheelSupports({...p,bank,pitch});
 return read?{bank,pitch,...read}:null;
}
