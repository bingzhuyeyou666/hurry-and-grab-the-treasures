import {test} from 'node:test';
import A from 'node:assert/strict';
import {roads} from '../routes.js';
import {halfRoadWidth} from './course.mjs';
import {highwayRailFace} from './as-highway.mjs';
import {buildBridgeDrain} from './relief/bridge-drain-r37.mjs';
const {curve,len}=roads.AS;
function section(s){
 const u=s/len,p=curve.getPointAt(u),q=curve.getTangentAt(u);
 return {s,x:p.x,z:p.z,nx:-q.z,nz:q.x};
}
const knownGround=(x,z)=>.119*(x-327)+.10*Math.sin(z*1.15);
test('open channel falls to the seaward end; every section has support and the finished profile is well outside rail and pavement',()=>{
 const p=[];
 const plan=buildBridgeDrain({section,ground:knownGround,width:(s,d)=>halfRoadWidth('AS',s,d),triangle:(...args)=>p.push(args)});
 A.ok(plan.stats.fall>2.1&&plan.stats.fall<6.5);
 A.ok(plan.stats.minGrade>.025&&plan.stats.minClearance>1.7);
 A.ok(plan.stats.portals>20&&plan.stats.apron>35&&plan.stats.rootProofSamples>=p.length/8);
 A.ok(plan.stats.wetWidth<.26);
 A.ok(p.length===plan.stats.triangles&&p.length<1900&&p.length>700);
 const sections=Array.from({length:810},(_,i)=>section(340+i*.064));
 let clear=Infinity,belowGround=0;
 for(const [a,b,c] of p){
  for(const [u,v] of [[0,0],[.5,0],[0,.5],[.5,.5],[1,0],[0,1],[1/3,1/3]]){
   const pick=k=>a[k]+u*(b[k]-a[k])+v*(c[k]-a[k]), x=pick(0),y=pick(1),z=pick(2);
   let best,dd=Infinity;
   for(const P of sections){
    const r=(x-P.x)**2+(z-P.z)**2;
    if(r<dd){dd=r;best=P;}
   }
   const side=Math.sign((x-best.x)*best.nx+(z-best.z)*best.nz)||1;
   clear=Math.min(clear,Math.sqrt(dd)-highwayRailFace(best.s,side));
   if(y<knownGround(x,z)-.024)belowGround++;
  }
 }
 A.ok(clear>1.39,`minimum sampled structure-to-original-rail distance ${clear}`);
 A.ok(belowGround>100);
 const c=section(372),X=c.x+c.nx*5.44,Z=c.z+c.nz*5.44;
 const H=knownGround(X,Z);
 A.ok(plan.cut(X,Z,H)<H-.08);
 A.equal(plan.cut(c.x,c.z,knownGround(c.x,c.z)),knownGround(c.x,c.z));
 A.equal(plan.cut(480,340,21.7),21.7);
 console.log('south outlet support proof',JSON.stringify({minimumRail:clear,subsurfaceSupportSamples:belowGround,...plan.stats}));
 A.equal(buildBridgeDrain({section,ground:knownGround,width:(s,d)=>halfRoadWidth('AS',s,d),triangle:()=>A.fail(),enabled:false}).stats,null);
});
