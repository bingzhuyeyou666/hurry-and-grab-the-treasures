import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three';
import baseMap from './pd-ground-assets/Floor03-base.jpg';
import roughMap from './pd-ground-assets/Floor03-rough.jpg';
import {applyHFAtmosphere} from './hf-atmosphere.mjs';
// Ground finish for the fictional PD district; visual uses the original mesh's
// own diagonal and never registers ground, barriers, water or collision.
export const CIVIC_GROUND_PD=Object.freeze({x0:603,x1:725,z0:307,z1:405,step:.5,lift:.005});
const LIMIT=CIVIC_GROUND_PD, nullDistance=100;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
function bag(){return {p:[],c:[],uv:[],area:0};}
function clip(list,value){
 if(list.length<3)return [];
 const out=[];
 for(let i=0;i<list.length;i++){
  const p=list[i],q=list[(i+1)%list.length],a=value(p),b=value(q);
  if(a>=0)out.push(p);
  if((a<0)!==(b<0)){
   const t=a/(a-b), r={};
   for(const k of Object.keys(p))r[k]=mix(p[k],q[k],t);
   out.push(r);
  }
 }
 return out;
}
const design={
 gutter:[0x687671,0x647371,0x677477],
 walk:[0xb9ad96,0xc5baa7,0xbab19d,0xb0aca0],
 court:[0xaaa594,0xb6af9d,0xa29c87,0xa7a08a],
 green:[0x818657,0x747f59,0x7f855d]
};
export function makePDCivicGround(scene,base,roads,nodes,halfWidth,plots,surface){
 const cells=new Map(), plotsCells=new Map(), layoutCells=new Map();
 const table=(x,z)=>Math.floor(x/4)+':'+Math.floor(z/4);
 const touch=(m,a,b,c,d,val)=>{
  for(let x=Math.floor(a/4);x<=Math.floor(b/4);x++)for(let z=Math.floor(c/4);z<=Math.floor(d/4);z++){
   const k=x+':'+z;(m.get(k)??(m.set(k,[]),m.get(k))).push(val);
  }
 };
 const keyLive=new Set(['FN','FP','NP','PD']);
 for(const [key,road] of Object.entries(roads))for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i],x=Math.min(a.x,b.x),z=Math.min(a.z,b.z);
  if(x>LIMIT.x1+13||x<LIMIT.x0-13||z>LIMIT.z1+13||z<LIMIT.z0-13)continue;
  const dx=b.x-a.x,dz=b.z-a.z,D=dx*dx+dz*dz;if(D<1e-8)continue;
  const station=road.len*(i-1)/(road.points.length-1), dt=road.len/(road.points.length-1);
  touch(cells,x-10,Math.max(a.x,b.x)+10,z-10,Math.max(a.z,b.z)+10,{a,b,dx,dz,D,key,station,dt,road});
 }
 const circles=[['F',3.94],['P',3.86],['N',1.68],['T',4.01],['D',1.72]];
 function roadAt(x,z,forPlot=false){
  let clr=nullDistance,best=null;
  for(const o of cells.get(table(x,z))??[]){
   const t=clamp(((x-o.a.x)*o.dx+(z-o.a.z)*o.dz)/o.D);
   const a=o.a.x+o.dx*t,b=o.a.z+o.dz*t, d=Math.hypot(x-a,z-b);
   const s=o.station+t*o.dt, side=Math.sign((x-a)*-o.dz+(z-b)*o.dx);
   const w=1.14*halfWidth(o.key,s,side)+.16;
   clr=Math.min(clr,d-w);
   if(keyLive.has(o.key)&&(!best||d<best.d))best={d,a,b,s,w,side,road:o.road,key:o.key};
  }
  for(const [n,r] of circles){const a=nodes[n];clr=Math.min(clr,Math.hypot(x-a[0],z-a[1])-r);}
  return {clr,best};
 }
 let links=0;
 for(const p of plots){
  const {x,z}=p;
  if(x<LIMIT.x0+2||x>LIMIT.x1-2||z<LIMIT.z0+2||z>LIMIT.z1-2)continue;
  if(surface(x,z)<2.38)continue;
  // These are courtyards wrapped around retained structures and real courbs
  // below the facade, never through the body of an old building.
  touch(plotsCells,x-4,x+4,z-4,z+4,{x,z});
  const q=roadAt(x,z,true).best;
  if(!q||q.d>8.7||q.d<4.15)continue;
  const nx=(q.a-x)/q.d,nz=(q.b-z)/q.d, end=q.d-q.w-1.35;
  if(end<1.85)continue;
  const targetX=x+nx*end,targetZ=z+nz*end;
  touch(layoutCells,Math.min(x,targetX)-2,Math.max(x,targetX)+2,Math.min(z,targetZ)-2,Math.max(z,targetZ)+2,
   {x,z,nx,nz,end});
  links++;
 }
 function params(x,z){
  const y=surface(x,z),{clr,best}=roadAt(x,z),k=table(x,z);
  const bound=Math.min(x-LIMIT.x0,LIMIT.x1-x,z-LIMIT.z0,LIMIT.z1-z,y-2.32);
  let court=-100;
  for(const p of plotsCells.get(k)??[]){
   const u=Math.abs(x-p.x),v=Math.abs(z-p.z);
   const width=3.35+(p.x%3)*.12,depth=3.07+(p.z%4)*.08;
   court=Math.max(court,Math.min(width-u,depth-v,(width+depth-u-v)*.87-.427));
  }
  for(const p of layoutCells.get(k)??[]){
   const u=(x-p.x)*p.nx+(z-p.z)*p.nz,lateral=Math.abs((z-p.z)*p.nx-(x-p.x)*p.nz);
   court=Math.max(court,Math.min(u-1.64,p.end-u,1.18+.31*clamp((p.end-u)/2)-lateral));
  }
  const band=best?best.d-best.w:nullDistance;
  const fade=best?Math.min(best.s-2.4,best.road.len-best.s-2.4):0;
  const permit=Math.min(bound,clr-.044);
  const walk=Math.min(band-.37,1.71+.09*Math.sin((best?.s??0)*.17)-band,fade+.002);
  const gutter=Math.min(band-.067,.37-band,fade+.002);
  const green=Math.min(band-1.71,2.56+.18*Math.sin((best?.s??0)*.38)-band,fade+.002);
  return {x,z,y,permit,walk,gutter,court,green,clr,stock:band,station:best?.s??0};
 }
 const batch=new Map(Object.keys(design).map(k=>[k,bag()]));
 const variants=Object.fromEntries(Object.entries(design).map(([k,a])=>[k,a.map(a=>new T.Color(a).toArray())]));
 const H=.5,width=Math.round((LIMIT.x1-LIMIT.x0)/H)+1,depth=Math.round((LIMIT.z1-LIMIT.z0)/H)+1;
 const grid=Array.from({length:width*depth},(_,i)=>params(LIMIT.x0+i%width*H,LIMIT.z0+Math.floor(i/width)*H));
 const stats={minGap:Infinity,minSupport:Infinity,maxLift:0,links,areas:{},triangles:{},noAddedCollision:true};
 const mixColor=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 for(let dz=0;dz<depth-1;dz++)for(let dx=0;dx<width-1;dx++){
  const i=dx+dz*width,a=grid[i],b=grid[i+1],c=grid[i+width+1],d=grid[i+width];
  for(const tri of [[a,b,c],[a,c,d]]){
   // No triangle can span the old coarse field diagonal or be elevated into
   // a traversable new surface: each edge is clipped from this exact support.
   const safe=clip(tri,q=>q.permit);if(safe.length<3)continue;
   for(const k of batch.keys()){
    let poly=clip(safe,q=>q[k]);if(poly.length<3)continue;
    if(k==='court')poly=clip(clip(poly,q=>-q.gutter),q=>-q.walk);
    if(k==='green')poly=clip(clip(poly,q=>-q.walk),q=>-q.court);
    const {p,c,uv}=batch.get(k),variation=variants[k];
    for(let i=1;i<poly.length-1;i++){
     const t=[poly[0],poly[i+1],poly[i]],A=Math.abs(cross(...t))*.5;
     if(A<.00003)continue;
     // Re-check true curved centreline at the corners and interior, not only
     // raster classification, and measure the original support separation.
     if(t.some(v=>roadAt(v.x,v.z).clr<.022))continue;
     for(const q of t){
      const support=surface(q.x,q.z);
      stats.minGap=Math.min(stats.minGap,roadAt(q.x,q.z).clr);
      stats.minSupport=Math.min(stats.minSupport,support);
      stats.maxLift=Math.max(stats.maxLift,Math.abs(q.y-support)+LIMIT.lift);
      p.push(q.x,q.y+LIMIT.lift,q.z);
      const a=variation[Math.abs(Math.imul(Math.round(q.station*1.6),9901)^Math.imul(Math.floor((q.z+q.x)*2),19423))%variation.length];
      const b=variation[0], tone=mixColor(a,b,.34+.19*Math.sin(q.x*.42+q.z*.26));
      c.push(...tone);uv.push((q.x*.852-q.z*.523)*.95,(q.z*.852+q.x*.523)*.95);
     }
     batch.get(k).area+=A;
    }
   }
  }
 }
 const tex=new T.TextureLoader();
 const load=(src,space)=>tex.loadAsync(src).then(t=>{
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;t.colorSpace=space;t.needsUpdate=true;return t;
 });
 const mats=[];
 const ready=Promise.all([load(baseMap,T.SRGBColorSpace),load(roughMap,T.NoColorSpace)])
  .then(([map,roughnessMap])=>{for(const m of mats)Object.assign(m,{map,roughnessMap,needsUpdate:true});return true;}).catch(()=>false);
 for(const [k,{p,c,uv,area}] of batch){
  if(!p.length)continue;stats.areas[k]=area;stats.triangles[k]=p.length/9;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96,metalness:0});
 terrainMaterial(m,"road");
  applyHFAtmosphere(m,base.uniforms);mats.push(m);
  m.name='PD civic Floor03 '+k;
  const obj=new T.Mesh(g,m);obj.name='PD civic dry-surface '+k;
  scene.add(obj);
 }
 return {stats,ready};
}
