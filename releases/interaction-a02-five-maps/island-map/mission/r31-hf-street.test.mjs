import test from 'node:test';
import A from 'node:assert/strict';
import {Vector3} from 'three';
import {roads} from '../routes.js';
import {halfRoadWidth} from './course.mjs';
import {makeDressedSkirt,hfStreetFringe,frontTallSites} from './urban/hf-street-ground.mjs';

const trianglePoints=g=>{
 const pos=g.getAttribute('position'),ix=g.index,xyz=new Vector3(),a=[],b=[],c=[];
 return function*(){
  for(let i=0;i<ix.count;i+=3){
   xyz.fromBufferAttribute(pos,ix.getX(i)).toArray(a);
   xyz.fromBufferAttribute(pos,ix.getX(i+1)).toArray(b);
   xyz.fromBufferAttribute(pos,ix.getX(i+2)).toArray(c);
   for(const [u,v,w] of [[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[.5,0,.5],[0,.5,.5],[1/3,1/3,1/3]]){
    yield a.map((n,j)=>n*u+b[j]*v+c[j]*w);
   }
  }
 };
};
test('HF retains original plinth envelope but has real inset panel/reveal depths',()=>{
 A.equal(frontTallSites.size,7);
 for(const h of [.39,1,1.8,2.20]){
  const g=makeDressedSkirt(3.66,h,3.14);
  g.computeBoundingBox();
  const want=[-1.83,0,-1.57,1.83,h,1.57];
  A.ok([...g.boundingBox.min,...g.boundingBox.max].every((x,i)=>Math.abs(x-want[i])<1e-6));
  A.ok([...g.getAttribute('position').array].every(Number.isFinite));
  A.ok([...g.getAttribute('normal').array].every(Number.isFinite));
  const z=1.57,P=g.getAttribute('position');
  const sideZ=Array.from({length:P.count},(_,i)=>P.getZ(i)).filter(q=>q>z-.16);
  A.ok(new Set(sideZ.map(q=>q.toFixed(3))).size>=6,'visible front edge, face, joints, bevel and coping must have real depth');
  A.ok(g.index.count<2600,'localized wall geometry only');
 }
 A.equal(makeDressedSkirt(3,.11,3),null);
});
test('each fringe triangle stays outside every legal lane or crossing',()=>{
 const {geometry:g,stats}=hfStreetFringe(roads,halfRoadWidth,(x,z)=>2.6+.025*(x-520)+.018*(z-352));
 A.equal(stats.tri,g.index.count/3);
 A.ok(stats.rings.left>=53&&stats.rings.right>=53);
 // Independent dense subdivision: vertices, triangular edges and centres
 // against exact navigable road widths and a 0.18u reference arc grid.
 const lanes=[];
 for(const [k,{curve,len}] of Object.entries(roads)){
  const n=Math.ceil(len/.18);let prev=curve.getPointAt(0);
  for(let i=1;i<=n;i++){
   const b=curve.getPointAt(i/n*1),dx=b.x-prev.x,dz=b.z-prev.z;
   if(Math.min(prev.x,b.x)<563&&Math.max(prev.x,b.x)>488&&Math.min(prev.z,b.z)<390&&Math.max(prev.z,b.z)>320)
    lanes.push({k,x:prev.x,z:prev.z,dx,dz,den:dx*dx+dz*dz,len,n,i});
   prev=b;
  }
 }
 let gap=Infinity,count=0;
 for(const [x,y,z] of trianglePoints(g)()){
  count++;
  A.ok(Number.isFinite(y));
  for(const c of lanes){
   if(Math.abs(x-c.x)>4.6||Math.abs(z-c.z)>4.6)continue;
   const t=Math.min(1,Math.max(0,((x-c.x)*c.dx+(z-c.z)*c.dz)/c.den));
   const w=halfRoadWidth(c.k,(c.i-1+t)*c.len/c.n);
   gap=Math.min(gap,Math.hypot(x-c.x-t*c.dx,z-c.z-t*c.dz)-w);
  }
 }
 A.ok(count>=6000);
 A.ok(gap>.235,'minimum scene-geometry clearance: '+gap);
});
