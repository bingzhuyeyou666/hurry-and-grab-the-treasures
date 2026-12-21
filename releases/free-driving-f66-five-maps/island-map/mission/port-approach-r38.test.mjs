import {test} from 'node:test'
import assert from 'node:assert/strict'
import {QUAY_BODY,makeQuayBody} from './harbor/quay-wall-r24.mjs'
import {APPROACH,integratePortApproach,writeYard} from './harbor/port-approach-r38.mjs'
import {roads} from '../routes.js'
import {halfRoadWidth} from './course.mjs'
const old=makeQuayBody()
const box=(x,y,z)=>x>=QUAY_BODY.x0-1e-8&&x<=QUAY_BODY.x1+1e-8&&y>=QUAY_BODY.y0&&z>=QUAY_BODY.z0-1e-8&&z<=QUAY_BODY.z1+1e-8
const clearance=(x,z)=>{
 const ps=roads.PD.points;let best=Infinity;
 for(let i=1;i<ps.length;i++){
  const a=ps[i-1],b=ps[i],ux=b.x-a.x,uz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((x-a.x)*ux+(z-a.z)*uz)/(ux*ux+uz*uz)));
  best=Math.min(best,Math.hypot(x-a.x-ux*t,z-a.z-uz*t)-halfRoadWidth('PD',(i-1+t)*roads.PD.len/(ps.length-1)));
 }
 return best;
};
test('north and west facing shell held inside the old quay, front and stairs byte-matched, no water depth or road height writes',()=>{
 const {vertices,removed,panels}=integratePortApproach(old);
 assert.ok(removed>40&&panels>2000&&panels<6500);assert.ok(vertices.every(v=>box(...v.p)&&v.p[1]<=2.98))
 const originalFront=old.filter(v=>v.p[2]>432.34).map(v=>JSON.stringify(v));
 const afterFront=vertices.filter(v=>v.p[2]>432.34).map(v=>JSON.stringify(v));
 for(const a of originalFront)assert.ok(afterFront.includes(a));
 for(let i=0;i<vertices.length;i+=3){
  const [a,b,c]=vertices.slice(i,i+3).map(v=>v.p);const X=b.map((x,i)=>x-a[i]),Y=c.map((x,i)=>x-a[i]);
  assert.ok(Math.hypot(X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0])>1e-9);
 }
});
test('new port service area and scanned barrier footprints clear the physical PD road and remain on the old loaded quay',()=>{
 let min=Infinity;
 const r=writeYard(([x,y,z],col)=>{
  assert.ok(box(x,y,z)&&y>=2.98&&y<3.51);assert.ok(col.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  min=Math.min(min,clearance(x,z))
 });
 assert.equal(r.scans,5);assert.ok(r.scanTriangles<8500&&r.scanTriangles>1200);
 for(const {x0,x1,z0,z1} of APPROACH.pavement)
  for(let x=x0;x<=x1+.001;x+=.1)for(let z=z0;z<=z1+.001;z+=.1)min=Math.min(min,clearance(x,z));
 for(const {x,z,w,l,yaw} of APPROACH.additions)
  for(let i=-.5;i<=.501;i+=.05)for(let j=-.5;j<=.501;j+=.05)min=Math.min(min,clearance(x+Math.cos(yaw)*w*i+Math.sin(yaw)*l*j,z-Math.sin(yaw)*w*i+Math.cos(yaw)*l*j))
 console.info('R38 measured minor footprint-to-original-PD-edge clearance u',min);
 assert.ok(min>.50,'unsafe overlap '+min);
});
