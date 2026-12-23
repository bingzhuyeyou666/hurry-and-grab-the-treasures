import {footprint,overlap,HW,HL} from './free-dock-drive.mjs';
const cell=5, eps=9e-8;
const key=(i,j)=>i+':'+j;
const idx=v=>Math.floor(v/cell);
const isValid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
function yOn(a,b,c,x,z){
 const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],px=x-a[0],pz=z-a[2];
 const d=ux*vz-uz*vx;
 if(Math.abs(d)<eps)return null;
 const u=(px*vz-pz*vx)/d,v=(ux*pz-uz*px)/d;
 if(Math.min(u,v,1-u-v)<-eps)return null;
 return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
}
// Next stage adapter: receive the same exact coordinates as world mesh
// construction. Do not create or render new shapes, extend shoulders from
// the spline, or infer a drive surface from a painted line.
export function createDrivableGroundRegistry({terrainAt=null}={}){
 const ground=new Map(),solid=new Map();
 const counts={tris:0,obstructions:0};
 let sealed=false;
 function allowed(){if(sealed)throw Error('sealed road registry');}
 function add(map,box,val){
  for(let i=idx(box.x0);i<=idx(box.x1);i++)for(let j=idx(box.z0);j<=idx(box.z1);j++){
   const k=key(i,j);let set=map.get(k);
   if(!set){set=[];map.set(k,set);}
   set.push(val);
  }
 }
 function tri(a,b,c,site){
  allowed();
  if(![a,b,c].every(isValid))throw new TypeError('nonfinite drive surface');
  const X=[a[0],b[0],c[0]],Z=[a[2],b[2],c[2]];
  add(ground,{x0:Math.min(...X),x1:Math.max(...X),z0:Math.min(...Z),z1:Math.max(...Z)},
   [a.slice(),b.slice(),c.slice(),site]);
  counts.tris++;
 }
 function quad(a,b,c,d,site){tri(a,b,c,site);tri(a,c,d,site);}
 function obstruct(o){
  allowed();
  const {x,z,h,w,l,y0,y1,id}=o;
  if(![x,z,h,w,l,y0,y1].every(Number.isFinite)||w<=0||l<=0||y1<=y0||!id)throw new TypeError('invalid solid');
  const s=Math.sin(h),c=Math.cos(h),X=Math.abs(w*c)+Math.abs(l*s),Z=Math.abs(w*s)+Math.abs(l*c);
  add(solid,{x0:x-X,x1:x+X,z0:z-Z,z1:z+Z},{...o});
  counts.obstructions++;
 }
 function groundAt(x,z,referenceY,drop=.23,rise=.19){
  const h=ground.get(key(idx(x),idx(z)))||[];
  let best=null;
  for(const [a,b,c,site] of h){
   const y=yOn(a,b,c,x,z);
   if(y===null||y<referenceY-drop||y>referenceY+rise)continue;
   if(!best||Math.abs(y-referenceY)<Math.abs(best.y-referenceY))best={y,site};
  }
  if(best)return best;
  // Natural ground is the rendered terrain's exact triangle interpolation,
  // never a band computed from a path. A cliff, gap underneath a bridge or
  // grade step cannot be flattened to fake support at the current height.
  const y=terrainAt?.(x,z);
  return Number.isFinite(y)&&y>1.05&&y>=referenceY-drop&&y<=referenceY+rise?{y,site:'terrain'}:null;
 }
 function support(p,y,body=null){
  if(!sealed||!Number.isFinite(y))throw Error('physical surface needs a sealed snapshot and prior support height');
  // Require contact at the actual four wheel pad approximations, not at
  // bumper corners. A slope can support tyres before the nose reaches it.
  const c=Math.cos(p.h),s=Math.sin(p.h),pads=[];
  for(const [rx,fz] of body?.pads??[[-.386,-.693],[-.386,.677],[.386,-.693],[.386,.677]]){
   const h=groundAt(p.x+rx*c+fz*s,p.z-rx*s+fz*c,y);
   if(!h)return {id:'no-wheel-support',y};
   pads.push(h);
  }
  const vals=pads.map(v=>v.y),bottom=Math.min(...vals),top=Math.max(...vals);
  if(top-bottom>(body?.grade??.34))return {id:'grade-break',y};
  const next=vals.reduce((a,b)=>a+b,0)/vals.length;
  const corners=body?.corners(p)??footprint(p),bucket=new Set(),X=corners.map(v=>v[0]),Z=corners.map(v=>v[1]);
  const reach=Math.hypot(body?.w??HW,body?.l??HL);
  for(let j=idx(Math.min(...X,p.x-reach));j<=idx(Math.max(...X,p.x+reach));j++)
   for(let i=idx(Math.min(...Z,p.z-reach));i<=idx(Math.max(...Z,p.z+reach));i++)
    for(const o of solid.get(key(j,i))||[])bucket.add(o);
  for(const o of bucket)if(o.y1>bottom+.044&&o.y0<top+1.09&&(body?body.overlap(p,o):overlap(p,o)))return {id:o.id,y};
  return {id:null,y:next,sites:pads.map(p=>p.site),...(body?{front:vals[0],back:vals[1]}:{})};
 }
 function bikePracticeGeometry({x0,x1,z0,z1}){
  if(!sealed)throw Error('practice needs sealed original surface');
  const tris=new Set(),obstacles=new Set();
  for(let i=idx(x0);i<=idx(x1);i++)for(let j=idx(z0);j<=idx(z1);j++){
   for(const t of ground.get(key(i,j))||[])tris.add(t);
   for(const o of solid.get(key(i,j))||[])obstacles.add(o);
  }
  const out=Object.create(null);
  for(const [a,b,c,id] of tris)(out[id]??=[]).push(a.slice(),b.slice(),c.slice());
  return {ground:out,solids:[...obstacles].map(o=>({...o}))};
 }
 return {tri,quad,obstruct,groundAt,support,bikePracticeGeometry,seal(){sealed=true;return {...counts,groundCells:ground.size,solidCells:solid.size};}};
}
