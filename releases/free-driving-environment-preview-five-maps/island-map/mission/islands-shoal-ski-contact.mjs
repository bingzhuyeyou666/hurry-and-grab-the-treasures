// Physical dry shoreline of the actual two R28 outer-shoal mesh LODs.
// No new terrain or racing boundary: clip their triangles at water level,
// then sweep the measured Tidemark projection against those dry polygons.
// The envelope covers the original presentation's small roll/pitch changes.
import {TIDEMARK_QUAY_OUTLINE as playerHull} from './islands-quay-ski-contact.mjs';
// Opponent water-ski.glb (SHA256 bf284e7edfb8511a7fc1495c12d0981d0f0c7507506d6a5a315788a4b1db0cf4).
// Exact 9618 original model vertices, real .64 fleet scale, full continuous
// projected envelope through the existing visual pitch [-.059,+.059].
// Healthy rival navigation has zero roll; no player Tidemark proxy is reused.
export const RIVAL_SKI_SHOAL_OUTLINE=Object.freeze([
 [-.433919983,-.412754119],[-.433279991,-.442195048],[-.363520012,-.754762147],[-.256000004,-.986988819],
 [-.060799999,-1.114450640],[-.052895999,-1.115290689],[-.034047999,-1.116170743],[0,-1.116330752],
 [.034047999,-1.116170743],[.052895999,-1.115290689],[.060799999,-1.114450640],[.256000004,-.986988819],
 [.363520012,-.754762147],[.433279991,-.442195048],[.433919983,-.412754119],[.433919983,-.394798332],
 [.429440002,-.003860215],[.414720001,.463052914],[.405760002,.727817655],[.325760002,1.017737310],
 [.284799995,1.044248491],[.245119991,1.055369727],[.209315224,1.062252810],[.083875208,1.068644375],
 [-.083875208,1.068644375],[-.209315224,1.062252810],[-.245119991,1.055369727],[-.284799995,1.044248491],
 [-.325760002,1.017737310],[-.405760002,.727817655],[-.414720001,.463052914],[-.429440002,-.003860215],
 [-.433919983,-.394798332]
].map(p=>Object.freeze(p)));
function makeFit(hull){
 const radius=Math.max(...hull.map(([x,z])=>Math.hypot(x,z)));
 const hullAxes=hull.map(([x,z],i)=>{
  const [u,v]=hull[(i+1)%hull.length],n=Math.hypot(v-z,x-u),a=(v-z)/n,b=(x-u)/n;
  let low=Infinity,high=-Infinity;
  for(const [x,z]of hull){const d=a*x+b*z;low=Math.min(low,d);high=Math.max(high,d);}
  return {a,b,low,high};
 });
 return {hull,radius,hullAxes};
}
const playerFit=makeFit(playerHull),rivalFit=makeFit(RIVAL_SKI_SHOAL_OUTLINE);
const skin=.003,rotateSkin=.001,step=.0013;
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
// Clip the real indexed 3D face at y=0, preserving its xz projection.
function dryPolygon(triangle){
 const points=[];
 for(let i=0;i<3;i++){
  const a=triangle[i],b=triangle[(i+1)%3];
  if(a[1]>=0)points.push([a[0],a[2]]);
  if((a[1]<0)!==(b[1]<0)){
   const f=-a[1]/(b[1]-a[1]);points.push([a[0]+(b[0]-a[0])*f,a[2]+(b[2]-a[2])*f]);
  }
 }
 const clean=points.filter((a,i)=>Math.hypot(a[0]-points[(i+points.length-1)%points.length][0],a[1]-points[(i+points.length-1)%points.length][1])>1e-9);
 if(clean.length<3||Math.abs(clean.reduce((s,a,i)=>s+cross(a,clean[(i+1)%clean.length]),0))<1e-8)return null;
 return clean;
}
export function createOuterShoalContact(...meshes){
 const cells=new Map(),polys=[];let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(const geo of meshes){
  const a=geo.attributes.position,index=geo.index;
  for(let i=0;i<index.count;i+=3){
   const tri=[0,1,2].map(j=>{const k=index.getX(i+j);return [a.getX(k),a.getY(k),a.getZ(k)];});
   const polygon=dryPolygon(tri);if(!polygon)continue;
   const x0=Math.min(...polygon.map(q=>q[0])),x1=Math.max(...polygon.map(q=>q[0])),
    z0=Math.min(...polygon.map(q=>q[1])),z1=Math.max(...polygon.map(q=>q[1]));
   const axes=polygon.map(([x,z],i)=>{const [u,v]=polygon[(i+1)%polygon.length],d=Math.hypot(v-z,x-u);return [(v-z)/d,(x-u)/d];});
   const p={polygon,axes,x0,x1,z0,z1};polys.push(p);
   minX=Math.min(minX,x0);maxX=Math.max(maxX,x1);minZ=Math.min(minZ,z0);maxZ=Math.max(maxZ,z1);
   for(let x=Math.floor(x0);x<=Math.floor(x1);x++)for(let z=Math.floor(z0);z<=Math.floor(z1);z++){
    const k=x+':'+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
   }
  }
 }
 function near(x0,x1,z0,z1){
  if(x1<minX||x0>maxX||z1<minZ||z0>maxZ)return [];
  const q=new Set;
  for(let x=Math.floor(Math.max(x0,minX));x<=Math.floor(Math.min(x1,maxX));x++)for(let z=Math.floor(Math.max(z0,minZ));z<=Math.floor(Math.min(z1,maxZ));z++)
   for(const o of cells.get(x+':'+z)||[])if(x0<=o.x1&&x1>=o.x0&&z0<=o.z1&&z1>=o.z0)q.add(o);
  return [...q];
 }
 function distance(x,z,h,nearby,fit){
  const {hull,radius,hullAxes}=fit;
  const c=Math.cos(h+Math.PI),s=Math.sin(h+Math.PI);
  let best=Infinity;
  for(const o of nearby){
   const lo=Math.max(o.x0-x-radius,x-o.x1-radius,o.z0-z-radius,z-o.z1-radius);
   if(lo>best)continue;
   let gap=-Infinity;
   const local=o.polygon.map(([u,v])=>[(u-x)*c-(v-z)*s,(u-x)*s+(v-z)*c]);
   for(const {a,b,low,high}of hullAxes){
    let pl=Infinity,ph=-Infinity;for(const [u,v]of local){const d=u*a+v*b;pl=Math.min(pl,d);ph=Math.max(ph,d);}
    gap=Math.max(gap,pl-high,low-ph);
   }
   for(const [u,v]of o.axes){
    const a=u*c-v*s,b=u*s+v*c;
    let pl=Infinity,ph=-Infinity,hl=Infinity,hh=-Infinity;
    for(const [x,z]of local){const d=a*x+b*z;pl=Math.min(pl,d);ph=Math.max(ph,d);}
    for(const [x,z]of hull){const d=a*x+b*z;hl=Math.min(hl,d);hh=Math.max(hh,d);}
    gap=Math.max(gap,pl-hh,hl-ph);
   }
   best=Math.min(best,gap);
  }
  return best;
 }
 function clearance(x,z,h,fit=playerFit){const m=fit.radius+.04;return distance(x,z,h,near(x-m,x+m,z-m,z+m),fit);}
 function sweep(from,to,fit=playerFit){
  const {radius}=fit;
  const dx=to.x-from.x,dz=to.z-from.z,dh=to.h-from.h,translation=Math.hypot(dx,dz),span=translation+Math.abs(dh)*radius;
  if(span<1e-12)return 1;
  const m=radius+skin;
  const set=near(Math.min(from.x,to.x)-m,Math.max(from.x,to.x)+m,Math.min(from.z,to.z)-m,Math.max(from.z,to.z)+m);
  if(!set.length)return 1;
  const gapAt=t=>distance(from.x+t*dx,from.z+t*dz,from.h+t*dh,set,fit);
  let t=0,gap=gapAt(0);const boundary=Math.min(gap,translation<1e-10?rotateSkin:skin);
  while(t<1){
   if(gap-boundary>span*(1-t))return 1;
   const next=Math.min(1,t+Math.max(step/span,(gap-boundary)*.9/span)),g=gapAt(next);
   if(g<boundary-1e-10){
    let lo=t,hi=next;for(let j=0;j<16;j++){const f=(lo+hi)*.5;if(gapAt(f)>=boundary)lo=f;else hi=f;}return lo;
   }
   t=next;gap=g;
  }
  return 1;
 }
 // The ordinary shoreline aid asks how to leave the real contact. Unlike
 // the centre-only hint, check a feasible turning sweep and a genuinely
 // open two-unit departure, so the cue does not immediately lead back into
 // the same bay face. This computes advice only; never steers or moves.
 function recoveryTurn(water,x,z,h,prefer='left'){
  const from={x,z,h},clear=yaw=>{
   const at={x,z,h:yaw},sx=Math.sin(yaw),cz=Math.cos(yaw);
   for(const d of [.00125,.10,.30,.55,.88,1.18,1.55,1.90,2.2]){
    if(!water(x+sx*d,z+cz*d)||clearance(x+sx*d,z+cz*d,yaw)<skin)return false;
   }
   const to={x:x+sx*2.2,z:z+cz*2.2,h:yaw};
   return sweep(from,at)>1-1e-7&&sweep(at,to)>1-1e-7;
  };
  if(clear(h))return 'forward';
  const sign=prefer==='right'?-1:1;
  for(let n=1;n<8;n++){
   const d=n*Math.PI/8;
   if(clear(h+sign*d))return sign>0?'left':'right';
   if(clear(h-sign*d))return sign>0?'right':'left';
  }
  if(clear(h+sign*Math.PI))return sign>0?'left':'right';
  return 'search';
 }
 return Object.freeze({clearance,sweep,recoveryTurn,
  rivalClearance:(x,z,h)=>clearance(x,z,h,rivalFit),
  rivalSweep:(from,to)=>sweep(from,to,rivalFit),stats:()=>({polygons:polys.length,cells:cells.size,bounds:[minX,minZ,maxX,maxZ]})});
}
