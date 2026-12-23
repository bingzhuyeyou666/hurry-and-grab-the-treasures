import A from 'node:assert/strict';
import test from 'node:test';
import {roads} from '../routes.js';
import {APPROACH} from './harbor/port-approach-r38.mjs';
import {QUAY_BODY} from './harbor/quay-wall-r24.mjs';
import {appendPDLoad54,BOX54,PD_LOAD54} from './harbor/pd-load-surface-r54.mjs';
const clamp=(v)=>Math.min(1,Math.max(0,v));
const orient=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const distance=(p,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],u=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1));
 return Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dz);
};
const within=(p,a,b)=>p[0]>=Math.min(a[0],b[0])-1e-8&&p[0]<=Math.max(a[0],b[0])+1e-8&&p[1]>=Math.min(a[1],b[1])-1e-8&&p[1]<=Math.max(a[1],b[1])+1e-8;
const seg=(a,b,c,d)=>{
 const x=orient(a,b,c),y=orient(a,b,d),z=orient(c,d,a),w=orient(c,d,b);
 if(x*y<0&&z*w<0)return 0;
 if(Math.abs(x)<1e-8&&within(c,a,b)||Math.abs(y)<1e-8&&within(d,a,b)||Math.abs(z)<1e-8&&within(a,c,d)||Math.abs(w)<1e-8&&within(b,c,d))return 0;
 return Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b));
};
const ring=(x,z,w,h,theta=0)=>{
 const c=Math.cos(theta),s=Math.sin(theta);
 return [[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>[x+u*c+v*s,z+v*c-u*s]);
};
const along=roads.PD.points.map(p=>[p.x,p.z]);
const sourceCargo=()=>{const geo=[];const s=appendPDLoad54((...p)=>geo.push(p));return {geo,s};};
test('R54 scans fit the authentic slab, retain actual rail and driving boundaries and do not intersect old barriers',()=>{
 const R=PD_LOAD54.map(o=>ring(o.x,o.z,BOX54.width/2,BOX54.depth/2,o.angle));
 const prior=[ring(744.55,421,1.15,.365)];
 const against=(r,a)=>Math.min(...r.map((p,i)=>Math.min(...a.slice(1).map((b,j)=>seg(p,r[(i+1)%r.length],a[j],b)))));
 const priorEdge=against(prior[0],along)-1.14;A.ok(priorEdge<-.6);
 const road=R.map(r=>against(r,along)-1.14);const deck=R.map(r=>Math.min(...r.flatMap(([x,z])=>[x-QUAY_BODY.x0,QUAY_BODY.x1-x,z-QUAY_BODY.z0,QUAY_BODY.z1-z])));
 const barriers=APPROACH.additions.map(o=>ring(o.x,o.z,o.w*.5,o.l*.5,o.yaw));
 const clearance=R.map(r=>Math.min(...barriers.map(q=>against(r,[...q,q[0]]))));
 const between=Math.min(...R.flatMap((r,i)=>R.slice(i+1).map(q=>against(r,[...q,q[0]]))));
 A.ok(Math.min(...road)>.50);A.ok(Math.min(...deck)>.50);
 A.ok(Math.min(...clearance)>.20);A.ok(between>.15);
 console.log('R54 terminal clearance',JSON.stringify({originalDecorativeRoadOverlap:priorEdge,road,deck,barriers:clearance,between}));
});
test('R54 reuses the actual 664-face donor within its authoring envelope and preserves the landing height',()=>{
 const {s,geo}=sourceCargo();A.equal(s.fitted,10);A.equal(s.collidersChanged,0);A.equal(geo.length,664*10*3);
 let lo=Infinity,hi=-Infinity;
 for(const [p,c,k,uv] of geo){
  for(const v of p)A.ok(Number.isFinite(v));
  lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);
  A.ok(k===15.61||k===15.74);
  if(uv)A.ok(uv[0]>=0&&uv[0]<=2048&&uv[1]>=0&&uv[1]<=64);
 }
 A.equal(lo,BOX54.y);A.equal(hi,BOX54.y+BOX54.height);
 A.ok(lo-QUAY_BODY.y1<=.008);
});
