// Independent H junction expansion, derived from the actual registered
// road and original pickup rear axle. Preserve the western 4.60u turnout;
// extend only 2.25u east into the verified flat ground. The SAME top polygon
// and tapered edge faces go into the visible road and physical ground.
export const H_EAST_TURNOUT=Object.freeze({radius:4.60,east:2.25,taper:1.26});
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function envelope(points){
 const v=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const half=arr=>{
  const q=[];
  for(const p of arr){while(q.length>1&&cross(q.at(-2),q.at(-1),p)<=1e-9)q.pop();q.push(p);}
  q.pop();return q;
 };
 return [...half(v),...half(v.slice().reverse())];
}
export function hEastTurnout(x,z,ground){
 const {radius,east,taper}=H_EAST_TURNOUT,base=[];
 // Include every original 18-strip circle boundary vertex, so no old top
 // road footprint is lost, plus extra sectors for a clean visible edge.
 for(let i=0;i<=18;i++){const a=-radius+2*radius*i/18,d=Math.sqrt(Math.max(0,radius*radius-a*a));base.push([x+a,z-d],[x+a,z+d]);}
 for(let i=0;i<64;i++){const q=i*Math.PI/32;base.push([x+radius*Math.cos(q),z+radius*Math.sin(q)]);}
 const top=envelope([...base,...base.map(([a,b])=>[a+east,b])]);
 const inner=top.map(([a,b])=>[a,3,b]);
 const outer=top.map(([a,b])=>{
  const centre=Math.max(x,Math.min(x+east,a)),dx=a-centre,dz=b-z,len=Math.hypot(dx,dz);
  const u=a+dx*taper/len,v=b+dz*taper/len;
  return [u,Math.min(2.989,ground(u,v)+.004),v];
 });
 const slopes=inner.map((p,i)=>[p,inner[(i+1)%inner.length],outer[(i+1)%outer.length],outer[i]]);
 return {top,slopes};
}
