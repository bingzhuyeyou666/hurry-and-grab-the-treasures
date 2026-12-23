import {apronUnion} from './coastal-aprons.mjs';

// All dimensions are game units. The driving mesh, heightfields and collision never
// read this module. These shapes fill the missing OUTSIDE space between old
// road, narrow R31 edge and the existing dock-district thresholds.
export const COURTS52=Object.freeze({from:5.6,to:72.5,x0:494,x1:560,z0:330,z1:382,guard:.112});
const C=COURTS52;
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const lerp=(a,b,s)=>a+(b-a)*s;
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const limit=(p,k)=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))];
const area=p=>Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0))/2;
const inside=(poly,x,z)=>{
 const p=[x,z],a=poly.map((q,i)=>cross(q,poly[(i+1)%poly.length],p));
 return a.every(q=>q>=-1e-7)||a.every(q=>q<=1e-7);
};
const intersectsRect=(b,x,z,r=0)=>x>=b[0]-r&&x<=b[1]+r&&z>=b[2]-r&&z<=b[3]+r;
const aabb=p=>[...limit(p,0),...limit(p,1)];
function clip(poly,border){
 let p=poly;
 for(let j=0;j<border.length&&p.length;j++){
  const a=border[j],b=border[(j+1)%border.length];const r=[];
  for(let i=0;i<p.length;i++){
   const m=p[i],n=p[(i+1)%p.length],M=cross(a,b,m),N=cross(a,b,n);
   if(M>=-1e-10)r.push(m);
   if((M>1e-10&&N< -1e-10)||(M< -1e-10&&N>1e-10)){
    const t=M/(M-N);r.push([lerp(m[0],n[0],t),lerp(m[1],n[1],t)]);
   }
  }
  p=r;
 }
 return p;
}
function sampleTriangle(tri,u,v){return [0,1].map(i=>tri[0][i]*(1-u-v)+tri[1][i]*u+tri[2][i]*v);}
const coverage=(tri,fn)=>{
 for(let i=0;i<=4;i++)for(let j=0;j<=4-i;j++)if(!fn(...sampleTriangle(tri,i/4,j/4)))return false;
 return true;
};
export function layoutDoorwayCourts52(roads,halfWidth,surface,plots){
 const segments=[];
 for(const [key,{points,len}] of Object.entries(roads)){
  for(let i=1;i<points.length;i++){
   const [a,b]=[points[i-1],points[i]], box=[Math.min(a.x,b.x),Math.max(a.x,b.x),Math.min(a.z,b.z),Math.max(a.z,b.z)];
   if(box[1]<C.x0-16||box[0]>C.x1+16||box[3]<C.z0-16||box[2]>C.z1+16)continue;
   if(a.distanceTo(b)<.0001)continue;
   segments.push({key,a,b,box,len0:(i-1)*len/(points.length-1),len1:i*len/(points.length-1)});
  }
 }
 function trace(x,z,keys=null,R=16){
  let best=null,dist=R,clear=R;
  for(const s of segments){
   if(keys&&!keys.includes(s.key)||!intersectsRect(s.box,x,z,R))continue;
   const {a,b}=s,dx=b.x-a.x,dz=b.z-a.z;
   const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
   const px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(px-x,pz-z),station=lerp(s.len0,s.len1,t);
   const w=halfWidth(s.key,station);clear=Math.min(clear,d-w);
   if(d<dist){best={key:s.key,x:px,z:pz,s:station,w,d};dist=d;}
  }
  return {p:best,clear};
 }
 const lots=plots.map(o=>{
  const p=trace(o.x,o.z,['HF','HT'],24).p;
  if(!p)return null;
  const dx=p.x-o.x,dz=p.z-o.z,g=Math.hypot(dx,dz);
  return {...o,road:p,dx:dx/g,dz:dz/g};
 }).filter(Boolean);
 const nearPlot=(x,z,extra=0)=>{
  for(const o of lots){
   if(Math.abs(x-o.x)>o.w+1||Math.abs(z-o.z)>o.d+1)continue;
   const X=x-o.x,Z=z-o.z,u=X*o.dz-Z*o.dx,v=X*o.dx+Z*o.dz;
   if(Math.abs(u)<o.w*.5+extra&&Math.abs(v)<o.d*.5+extra)return true;
  }
  return false;
 };
 const walk=[],links=[],sealed=[],triangles=[], raw=[];
 const road=roads.HF;
 const footprint=(s,side)=> {
  const p=road.curve.getPointAt(s/road.len),v=road.curve.getTangentAt(s/road.len);
  const fade=ease((s-C.from)/8.0)*ease((C.to-s)/8.3);
  const w=halfWidth('HF',s)+.192;
  const at=q=>[p.x-side*v.z*q,p.z+side*v.x*q];
  return [at(w),at(w+(.93+.36*ease((s-12)/32)+.09*Math.sin(s*.16))*Math.max(.001,fade))];
 };
 for(const side of [-1,1]){
  const n=Math.ceil((C.to-C.from)/.65);
  for(let i=1;i<=n;i++){
   const u=lerp(C.from,C.to,(i-1)/n),v=lerp(C.from,C.to,i/n);
   const [a,b]=footprint(u,side),[c,d]=footprint(v,side);
   if(area([a,b,d,c])>.00003)walk.push([a,b,d,c]);
  }
 }
 // Front access widens as it meets the already present parcel. It is not a new
 // door, façade base, lane or collision. It can only point across pavement into
 // the exact old front setback.
 for(const o of lots){
  const c=trace(o.x,o.z,['HF'],15).p;
  if(!c||c.s<8||c.s>67||c.d<2.1||c.d>9.55||o.road.d+1.08<c.d)continue;
  const far=o.d*.5+.068,near=c.d-c.w-.83;
  if(near<far+.63)continue;
  const U=[o.dz,-o.dx], V=[o.dx,o.dz], A=(u,v)=>[o.x+u*U[0]+v*V[0],o.z+u*U[1]+v*V[1]];
  const a=Math.min(1.17,o.w*.342),b=.67;
  const poly=[A(-a,far),A(a,far),A(b,near),A(-b,near)];
  if(nearPlot(...A(0,near),.018)||trace(...A(0,far)).clear<C.guard)continue;
  const backY=Math.max(...[-.45,0,.45].flatMap(i=>[-.42,0,.42].map(j=>surface(...A(i*o.w,j*o.d))))),endY=surface(...A(0,far));
  if(!Number.isFinite(backY)||backY-endY>.59)continue;
  links.push({room:o.type,lot:[o.x,o.z],station:c.s,poly,box:aabb(poly),normal:V,far,near,backY});
 }
 const measures={totalArea:0,minimumRoadGap:3,lowestLift:1,highestLift:0,trisWalk:0,trisLink:0,partsByLot:{}};
 function linkAt(x,z){return links.find(l=>intersectsRect(l.box,x,z)&&inside(l.poly,x,z));}
 const rail=apronUnion([...walk,...links.map(o=>o.poly)]);
 for(const t of rail){
  // apronUnion partitions the shapes: no coplanar ghost faces where court joins the street.
  if(area(t)<1e-8)continue;
  const tt=cross(t[0],t[1],t[2])>0?t:[t[2],t[1],t[0]];
  const [x0,x1,z0,z1]=aabb(tt);
  for(let x=Math.floor(x0);x<x1;x++)for(let z=Math.floor(z0);z<z1;z++){
   const a=[x,z],b=[x+1,z],c=[x+1,z+1],d=[x,z+1];
   for(const face of [[a,b,c],[a,c,d]]){
    const cells=clip(tt,face);if(cells.length<3||area(cells)<.00003)continue;
    for(let i=1;i<cells.length-1;i++){
     const tri=[cells[0],cells[i],cells[i+1]];
     const A=area(tri);if(A<.00002)continue;
     let min=3;
     if(!coverage(tri,(x,z)=>{
      const q=trace(x,z,null,7);min=Math.min(min,q.clear);
      return q.clear>=C.guard && !nearPlot(x,z,.032);
     }))continue;
     measures.minimumRoadGap=Math.min(measures.minimumRoadGap,min);
     measures.totalArea+=A;
     const midpoint=sampleTriangle(tri,1/3,1/3),L=linkAt(...midpoint);
     if(L){measures.trisLink++;measures.partsByLot[L.lot.join(':')]=(measures.partsByLot[L.lot.join(':')]||0)+1;}
     else measures.trisWalk++;
     const box=aabb(tri);sealed.push({tri,box});
     triangles.push([...tri].reverse().map(([x,z])=>{
      const floor=surface(x,z),link=linkAt(x,z),p=trace(x,z,['HF'],7).p;
      let lift=.023+.003*Math.cos(x*13.3+z*4.87);
      if(p)p.s=Math.round(p.s*64)/64;
      if(link){
       const u=(x-link.lot[0])*link.normal[0]+(z-link.lot[1])*link.normal[1];
       lift+=.095*ease((link.near-u)/Math.max(.1,link.near-link.far));
      } else if(p)lift+=.062*ease((.65-(p.d-p.w))/.46);
      measures.lowestLift=Math.min(measures.lowestLift,lift);
      measures.highestLift=Math.max(measures.highestLift,lift);
      const stair=link?14.24:14.08;
      return {v:[x,floor+lift,z],k:stair};
     }));
    }
   }
  }
 }
 const cells=new Map();
 for(const s of sealed)for(let x=Math.floor(s.box[0]);x<=Math.floor(s.box[1]);x++)
  for(let z=Math.floor(s.box[2]);z<=Math.floor(s.box[3]);z++){
   const k=x+':'+z;(cells.get(k)??cells.set(k,[]).get(k)).push(s);
  }
 function foliageOnCourt(x,z,r=0){
  if(x<C.x0-1.7||x>C.x1+1.7||z<C.z0-1.7||z>C.z1+1.7)return false;
  for(const [dx,dz]of [[0,0],[-r,0],[r,0],[0,-r],[0,r]]){
   const X=x+dx,Z=z+dz,at=cells.get(Math.floor(X)+':'+Math.floor(Z));
   if(at?.some(o=>intersectsRect(o.box,X,Z)&&inside(o.tri,X,Z)))return true;
  }
  return false;
 }
 return {triangles,foliageOnCourt,trace,stats:{...measures,courts:Object.keys(measures.partsByLot).length,pavedTriangles:triangles.length,
  candidateLotIds:links.map(o=>o.lot.join(':')),bounds:[C.x0,C.x1,C.z0,C.z1]}};
}
export const driveway52Fragment=/* glsl */`
 float edgeCourt=step(14.16,k)*(1.-step(14.40,k));
 float shoulder52=step(14.40,k);
 vec2 t=p.xz-vec2(495.,334.);
 vec2 uv=vec2(t.x*.843+t.y*.513,t.y*.843-t.x*.513);
 vec3 grit52=vec3(.54,.48,.42);
 if(runway49Ready>.5)grit52=texture2D(concrete49,uv*vec2(.77,.51)).rgb;
 float row=fract(uv.y/1.78);
 float col=fract((uv.x+.54*step(.50,row))/.98);
 float gap=min(min(row,1.-row)*1.78,min(col,1.-col)*.98);
 float seam=(1.-smoothstep(.005,.021+fwidth(gap)*.5,gap))*(1.-smoothstep(23.,71.,d));
 float rowTone=n(floor(uv*vec2(1.02,.56))+.14);
 float salt=n(uv*.31);
 vec3 stone=mix(vec3(.49,.475,.442),vec3(.57,.535,.444),edgeCourt);
 stone*=.88+.22*rowTone;
 stone*=.78+.33*grit52.r+.08*salt;
 stone*=1.-seam*.25;
 float rimDirt=smoothstep(.36,.77,n(uv*.27+vec2(.5,.06)));
 stone=mix(stone,stone*vec3(.80,.824,.78),rimDirt*.23);
 stone=mix(stone,stone*(.69-.10*rimDirt)+vec3(.040,.045,.054)*pow(1.-abs(v.y),5.),rain*.77);
 // The old roadway shoulder's own fade only changes its visible material.
 float sameStreet=shoulder52>.5?smoothstep(14.42,14.56,k):1.;
 c=mix(c,stone,sameStreet);
 cover=mix(cover,.37+.28*rimDirt,sameStreet);
`;
