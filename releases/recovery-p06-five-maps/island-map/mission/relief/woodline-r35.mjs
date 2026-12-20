const {abs,sqrt,min,max,floor,ceil,hypot,sin}=Math;
const sat=x=>min(1,max(0,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x);};
const mix=(a,b,w)=>a+(b-a)*w;
function hash(x,z,s){
 let h=Math.imul(floor(x*149.3)+1399*s,0x45d9f3b)^Math.imul(floor(z*133.21)-3209*s,0x165667b1);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967296;
}
// Sparse maximum-of-triangles query, kept separate from collision terrain and
// the navigable map. Wing faces that are vertical return no support.
export function bridgePlantContacts(tris,base){
 const grid=new Map(),tile=3;
 for(const {a,b,c} of tris){
  const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],den=dx*ez-dz*ex;
  if(abs(den)<.000002)continue;
  const item={a,b,c,dx,dz,ex,ez,inv:1/den};
  for(let i=floor(min(a[0],b[0],c[0])/tile);i<=floor(max(a[0],b[0],c[0])/tile);i++){
   for(let j=floor(min(a[2],b[2],c[2])/tile);j<=floor(max(a[2],b[2],c[2])/tile);j++){
    const k=i*4096+j,v=grid.get(k)||[];v.push(item);grid.set(k,v);
   }
  }
 }
 return (x,z)=>{
  let y=base(x,z);const a=grid.get(floor(x/tile)*4096+floor(z/tile));
  if(!a)return y;
  for(const t of a){
   const dx=x-t.a[0],dz=z-t.a[2],u=(dx*t.ez-dz*t.ex)*t.inv,v=(t.dx*dz-t.dz*dx)*t.inv;
   if(min(u,v)>=-1e-8&&u+v<=1.00000001)y=max(y,t.a[1]+u*(t.b[1]-t.a[1])+v*(t.c[1]-t.a[1]));
  }
  return y;
 };
}
// Geography envelopes picked as stands, not aligned stripes beside the road.
// Each [station, lateral, along falloff, cross falloff] fades independently.
const groves=[[380,16,16,10],[397,28,23,12],[420,17,13,12],[442,29,20,13],
 [392,-27,21,11],[418,-16,12,9],[440,-25,17,12],[448,-44,20,12]];
const exposed=[[366,-13,15,9],[395,-12,13,10],[420,-20,10,8],[425,21,7,8],[445,10,7,7]];
function envelope(station,lateral,items){
 let best=0;
 for(const [d,r,u,v] of items){
  const q=hypot((station-d)/u,(lateral-r)/v);best=max(best,ease(1.18-q));
 }
 return best;
}
export function makeRoadWoodline({road,ground,visual,contact,noise,dist}){
 const list=[];
 for(let s=345;s<=468;s+=.90){
  const t=s/road.len,P=road.curve.getPointAt(t),V=road.curve.getTangentAt(t);
  list.push({s,x:P.x,z:P.z,dx:V.x,dz:V.z});
 }
 function nearest(x,z){
  let best,goal=Infinity;
  for(const s of list){
   if(abs(s.x-x)>sqrt(goal))continue;
   const r=(s.x-x)**2+(s.z-z)**2;
   if(r<goal){goal=r;best=s}
  }
  const ds=(x-best.x)*best.dx+(z-best.z)*best.dz;
  return {s:best.s+ds,r:(x-best.x)*-best.dz+(z-best.z)*best.dx};
 }
 function contains(x,z){return x>317&&x<444&&z>188&&z<302;}
 function recipe(x,z){
  if(!contains(x,z))return null;
  const {s,r}=nearest(x,z),rr=abs(r);
  const taper=ease((s-352)/14)*ease((465-s)/20)*ease((57-rr)/19);
  if(taper<.012)return null;
  const y=ground(x,z),base=visual(x,z),top=contact(x,z),lift=max(0,top-base);
  const gx=(visual(x+.67,z)-visual(x-.67,z))/1.34,gz=(visual(x,z+.67)-visual(x,z-.67))/1.34;
  const slope=hypot(gx,gz),toward=(gx*.23-gz*.78)/max(.18,slope);
  const basin=(visual(x+2.3,z)+visual(x-2.3,z)+visual(x,z+2.3)+visual(x,z-2.3))/4-base;
  const runoff=ease((basin+.18)/1.02)*(.60+.40*noise(x*.17,z*.22));
  const wet=sat(runoff*.67+.29*ease((4.4-base)/2.2)+.24*ease((.19-slope)/.19));
  const wind=ease((toward+.15)*.65)*ease((slope-.23)/.76);
  const core=envelope(s,r,groves),bare=envelope(s,r,exposed);
  const patch=noise(x*.23+.09*sin(s*.18),z*.21);
  const rock=sat(.51*ease((slope-.31)/.64)+.33*wind+.49*bare+.82*ease((lift-.045)/.42));
  return {s,r,y,base,top,wet,runoff,slope,rock,taper,core,patch,roadDist:dist(x,z)};
 }
 function margin(x,z,width){
  const t=nearest(x,z);
  return abs(t.r)-width(t.s,Math.sign(t.r)||1);
 }
 // Pick real accepted roots, not more points. Along seven irregular lee
 // pockets, choose a few different-width crowns between younger fringe trees.
 // The intervals are the original AS arc and independent left/right sides.
 function cohorts(plants){
  const stands=[[380,12,14,8],[398,-9,10,8],[402,13,13,12],
   [416,9,14,10],[432,-12,12,10],[435,15,17,11],[449,11,12,10]];
  const picks=new Map();
  for(const [index,[s,r,a,b]] of stands.entries()){
   const band=[];
   for(const p of plants){
    if(p.type>=4||p.woodlineHidden)continue;
    const f=p.woodlineAdjusted?.field;
    if(!f||f.top>11.2||f.rock>.64||f.slope>.72||f.roadDist<5.6||f.top-f.base>.28)continue;
    const q=hypot((f.s-s)/a,(f.r-r)/b);
    if(q>.98)continue;
    const seed=hash(p.x,p.z,19+index);
    band.push({p,f,seed,score:1-q+.37*f.wet-.24*f.rock+.17*seed});
   }
   band.sort((a,b)=>b.score-a.score);
   const kept=[];
   for(const q of band){
    if(picks.has(q.p)||kept.some(t=>hypot(t.p.x-q.p.x,t.p.z-q.p.z)<2.35))continue;
    picks.set(q.p,q);kept.push(q);if(kept.length===12)break;
   }
  }
  return [...picks.values()];
 }
 return {contains,recipe,margin,contact,cohorts};
}
export function foliageChoice(p,field,roots){
 if(!field)return null;
 const F=field,type=p.type,size=p.matrix.getMaxScaleOnAxis();
 const a=hash(p.x,p.z,1),b=hash(p.x,p.z,3),c=hash(p.x,p.z,7);
 const remove={skip:true,field:F};
 if(type<4){
  // Bare folded faces or lifted lips have no substantial roots. Preserve the
  // original coastline exclusion and old safety distance for both directions.
  const P=sat((.04+.71*F.rock+.30*(1-F.core)*(1-F.patch)-.23*F.wet-.18*F.core)*F.taper);
  if(F.top-F.base>.24||a<P||(F.roadDist<3.05&&b<F.taper*.48))return remove;
  const adult=ease((F.core+.47*F.wet-.26)*1.6);
  const juvenile=F.roadDist<7?mix(.62,.78,b):mix(.69,.92,b);
  const H=mix(juvenile,mix(.94,1.19,c),adult);
  const recruit=(type<2&&F.roadDist>6&&F.core>.31&&F.rock<.46&&a<(.17+.76*F.core+.20*F.wet)*F.taper);
  const species=type===3&&F.rock>.43?2:recruit?2:type;
  const hy=mix(1,H,F.taper);
  const ratio=mix(1,(type<2?.84:.92)+.13*b+.08*F.wet,F.taper);
  return {field:F,species,y:F.top-roots(p.x,p.z),hy,wx:ratio,wz:ratio*mix(1,.92+.15*c,F.taper),yaw:(b-.5)*.72*F.taper};
 }
 if(type!==6&&type!==7)return null;
 if(F.top-F.base>.18||a<(F.rock*.58+.14*(1-F.core))*(1-F.wet*.88)*F.taper)return remove;
 const sy=mix(1,.64+b*.31+.35*F.wet,F.taper);
 return {field:F,y:F.top-roots(p.x,p.z)-.045*size,hy:sy,wx:mix(1,.78+.40*c,F.taper),wz:mix(1,.76+.38*b,F.taper),yaw:(c-.5)*.36*F.taper};
}
