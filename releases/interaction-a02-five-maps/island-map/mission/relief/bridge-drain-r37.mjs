// An art-only flume anchored to the measurable low side of the original
// south abutment. Arc distance and lateral offset are the original AS curve.
// The open interior/splash skirt never feeds physics terrain or boat depth.
const {min,max,abs,hypot,floor,ceil,sin,cos,PI}=Math;
const clamp=x=>min(1,max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const points=[
 [355.7,8.5],[358.4,7.9],[361.9,6.85],[365.6,5.82],
 [369.5,5.50],[373.2,5.44],[377.6,5.66],[382.8,6.9]
];
function lateral(station){
 for(let i=1;i<points.length;i++)if(station<=points[i][0]){
  const [a,r]=points[i-1],[b,t]=points[i];
  return mix(r,t,ease((station-a)/(b-a)));
 }
 return points.at(-1)[1];
}
const dark=[0x9c9587,0x6e7369,0x8b8674],flooring=[0x726a58,0x737361,0x605f52,0x84816d];
const caps=[0xbcb4a0,0xb6ac97,0xc1b7a3,0xa8a18a];
const bank=[0x8b866c,0x928472,0x897e6b,0xa88f76,0xaca283,0x877560];
const edgeMin=.027; // visible art grade only, not a hydraulic design standard
export function buildBridgeDrain({section,ground,width,triangle,enabled=true}){
 const a=points[0][0],end=points.at(-1)[0],N=ceil((end-a)/.43),lines=[];
 const stats={triangles:0,channel:0,footing:0,portals:0,apron:0,minClearance:Infinity,
  maxFoundation:0,minGrade:Infinity,rootProofSamples:0,wetWidth:.19,range:[a,end],fall:0,wetNoNetwork:true};
 if(!enabled)return {stats:null,touch:()=>false};
 const world=d=>{const C=section(d),r=lateral(d);return [C.x+C.nx*r,C.z+C.nz*r];};
 function basis(d){
  const c=world(d),l=world(d-.07),r=world(d+.07),dx=r[0]-l[0],dz=r[1]-l[1],n=hypot(dx,dz)||1;
  return {x:c[0],z:c[1],nx:-dz/n,nz:dx/n};
 }
 const out=(q,across,y)=>[q.x+q.nx*across,y,q.z+q.nz*across];
 const g=(q,w)=>ground(q.x+q.nx*w,q.z+q.nz*w);
 const tri=(A,B,C,col,k,type)=>{triangle(A,B,C,col,k);stats[type]++;stats.triangles++;};
 const quad=(A,B,C,D,col,k,type)=>{tri(A,B,C,col,k,type);tri(A,C,D,col,k,type);};
 const oldPalette=[0x776b5e,0x847966,0xa2957c,0xccc0a2];
 for(let i=0;i<=N;i++){
  const t=i/N,d=mix(a,end,t),q=basis(d),prev=lines.at(-1);
  const l=prev?hypot(q.x-prev.q.x,q.z-prev.q.z):0;
  const f=1-.24*ease((t-.89)/.11),f0=.237+.065*(1-ease(t/.21)),floorHalf=f*f0;
  const lip=f*(floorHalf+.126),toe=lip+.094;
  // Floor is strictly downhill toward the true sea. Fit the low-profile
  // prefabricated channel above the support surface, not across thin air.
  const raw=max(g(q,-floorHalf),g(q,0),g(q,floorHalf))-.138;
  const y=max(.118,raw,prev?prev.y+edgeMin*l:-Infinity);
  if(prev)stats.minGrade=min(stats.minGrade,(y-prev.y)/max(l,.001));
  const lipY=y+.227+(1-ease(t/.12))*.038;
  const heel=(w)=>g(q,w)-.142;
  const A=out(q,-toe,heel(-toe)),B=out(q,-lip,lipY-.027),C=out(q,-lip+.088,lipY);
  const D=out(q,-floorHalf,y+.012),E=out(q,floorHalf,y+.012),F=out(q,lip-.088,lipY);
  const G=out(q,lip,lipY-.027),H=out(q,toe,heel(toe));
  const fin=.31+.145*(1-ease((d-a)/2.4));
  const JL=out(q,-toe-fin,g(q,-toe-fin)-.030),JR=out(q,toe+fin,g(q,toe+fin)-.030);
  stats.rootProofSamples+=4;stats.maxFoundation=max(stats.maxFoundation,lipY-A[1],lipY-H[1]);
  stats.minClearance=min(stats.minClearance,lateral(d)-toe-fin-width(d,1));
  lines.push({t,d,q,y,l,xz:[q.x,q.z],p:[JL,A,B,C,D,E,F,G,H,JR],floorHalf,lip,lipY});
 }
 stats.fall=lines.at(-1).y-lines[0].y;
 for(let i=1;i<lines.length;i++){
  const t=lines[i],s=lines[i-1],g=1+(i%8===0?1:0);
  const col=[bank[(i+1)%bank.length],dark[0],caps[floor(i/5)%caps.length],dark[g%3],flooring[floor(i/8)%4],dark[(g+1)%3],caps[(floor(i/5)+1)%caps.length],dark[0],bank[(i+3)%bank.length]];
  const mat=[10.10,10.18,10.14,10.28,10.41,10.31,10.14,10.21,10.10];
  for(let j=1;j<10;j++)quad(s.p[j-1],t.p[j-1],t.p[j],s.p[j],col[j-1],mat[j-1],j===1||j===9?'footing':'channel');
  // A slim, real inset damp invert runs through the channel. It is not a
  // driveable lane or a replacement ocean surface.
  const film=(q,k)=>{const span=(.095+.027*sin(q.d*1.3))*(1.-.16*ease((q.t-.83)/.17));return out(q.q,k*span,q.y+.019);};
  quad(film(s,-1),film(t,-1),film(t,1),film(s,1),0x4f655f,10.82,'channel');
  if(i%8===0&&i>6&&i<N-3){
   const u=lines[i-1],v=t;
   const k=oldPalette[(i>>3)%4];
   // Thin keyed control joint; no continuous paint or a road-like centerline.
   const n0=(q,k,y)=>out(q.q,k,y);
   const left=t.floorHalf;
   const lerp3=(a,b,m)=>a.map((x,j)=>mix(x,b[j],m));
   const j0=n0(u,-left+.012,u.y+.015),j1=n0(u,left-.012,u.y+.015);
   const j2=n0(v,left-.012,v.y+.014),j3=n0(v,-left+.012,v.y+.014);
   quad(lerp3(j0,j3,.80),lerp3(j0,j3,.88),lerp3(j1,j2,.88),lerp3(j1,j2,.80),k,10.68,'channel');
  }
 }
 // Short, properly open rectangular discharge portal. The inner mouth is
 // volume, not a black decal; the lower sill feeds directly into the apron.
 const mouth=lines[2],extension=lines[5], last=lines.at(-1);
 function frame(front,back,span,throat,height,outerKind){
  const rings=[front,back].map(({q,y})=>[
   out(q,-span,y-.12),out(q,-span,y+height+.10),out(q,span,y+height+.10),out(q,span,y-.12),
   out(q,-throat,y+.015),out(q,-throat,y+height-.048),out(q,throat,y+height-.048),out(q,throat,y+.015)
  ]);
  const [A,B]=rings;
  for(let k=0;k<4;k++){
   const j=(k+1)%4;
   quad(A[k],A[j],A[j+4],A[k+4],caps[k],outerKind,'portals');
   quad(B[k],B[j],B[j+4],B[k+4],caps[k],outerKind,'portals');
   quad(A[k],A[j],B[j],B[k],bank[k],10.20,'portals');
   quad(A[k+4],A[j+4],B[j+4],B[k+4],dark[k%3],10.46,'portals');
  }
 }
 frame(mouth,extension,.521,.273,.394,10.20);
 // Intake above the channel is a non-road-accessible shallow trash rack.
 const grate=lines.at(-4),base=last.y+.14;
 for(let i=0;i<8;i++){
  const u=(i-3.5)*.081;
  quad(out(grate.q,u-.019,base-.046),out(grate.q,u+.019,base-.046),out(last.q,u+.019,base+.08),out(last.q,u-.019,base+.08),0x576363,10.53,'portals');
 }
 // A short fanned, fractured rip-rap apron is seated against the original
 // shoreline rather than spanning over water as a flat floating rectangle.
 const rr=[.415,.593,.684], bed=lines[0],steps=[];
 for(let j=0;j<3;j++){
  const d=a-j*.477,q=basis(d),w=rr[j];
  const row=[];
  for(let k=0;k<=9;k++){
   const across=(k/9-.5)*2*w;
   const y=max(g(q,across)-.025,mix(bed.y,.006,j/2)+.020*sin(k*5.2+j)*sin(k/9*PI));
   row.push(out(q,across,y));
  }
  steps.push(row);
 }
 for(let j=1;j<steps.length;j++)for(let k=1;k<steps[j].length;k++){
  const c=bank[(k*3+j)%bank.length],A=steps[j-1],B=steps[j];
  quad(A[k-1],B[k-1],B[k],A[k],c,10.36,'apron');
 }
 const touch=(x,z,padding=0)=>{
  if(x<323.7||x>359||z<249||z>266)return false;
  for(const K of lines)if(hypot(x-K.q.x,z-K.q.z)<K.lip+.08+padding)return true;
  return false;
 };
 // One continuous visual cutting profile keeps the soil below the gutter
 // rim. It is separable from the authoritative terrain and old collisions.
 const bounds={min:[324,250],max:[357,265]};
 const projection=(x,z)=>{
  let nearest=null,ds=Infinity;
  for(let i=1;i<lines.length;i++){
   const a=lines[i-1],b=lines[i],dx=b.q.x-a.q.x,dz=b.q.z-a.q.z;
   const t=clamp(((x-a.q.x)*dx+(z-a.q.z)*dz)/max(dx*dx+dz*dz,.000001));
   const X=a.q.x+dx*t,Z=a.q.z+dz*t;
   const D=(x-X)**2+(z-Z)**2;if(D<ds){ds=D;nearest={a,b,t};}
  }
  const {a,b,t}=nearest;
  return {d:Math.sqrt(ds),floor:mix(a.y,b.y,t),edge:mix(a.floorHalf,b.floorHalf,t),
    bank:mix(a.lip,b.lip,t),arc:mix(a.d,b.d,t)};
 };
 function cut(x,z,h){
  if(x<bounds.min[0]||x>bounds.max[0]||z<bounds.min[1]||z>bounds.max[1])return h;
  const p=projection(x,z);
  const side=1-ease((p.d-p.edge-.021)/max(.01,p.bank+.22-p.edge-.021));
  const tips=ease((p.arc-a)/.46)*ease((end-p.arc)/.68);
  const dy=max(0,h-(p.floor-.057));
  return h-min(.46,dy)*side*tips;
 }
 function intersects(A,B,C){
  const loX=min(A[0],B[0],C[0]),hiX=max(A[0],B[0],C[0]),loZ=min(A[2],B[2],C[2]),hiZ=max(A[2],B[2],C[2]);
  if(hiX<bounds.min[0]||loX>bounds.max[0]||hiZ<bounds.min[1]||loZ>bounds.max[1])return false;
  const x=(loX+hiX)*.5,z=(loZ+hiZ)*.5;
  return projection(x,z).d<=.94+.5*hypot(hiX-loX,hiZ-loZ);
 }
 // The belly of the fan actually descends to the old seabed, so the
 // chipped top of a made shoreline slab cannot hang over a blue gap.
 const foot=(p)=>[p[0],ground(p[0],p[2])-.075,p[2]];
 for(let j=1;j<steps.length;j++)for(const k of [0,9]){
  const A=steps[j-1][k],B=steps[j][k];quad(A,B,foot(B),foot(A),bank[(j+k)%bank.length],10.32,'apron');
 }
 for(let i=1;i<steps.at(-1).length;i++){
  const A=steps.at(-1)[i-1],B=steps.at(-1)[i];quad(A,B,foot(B),foot(A),bank[(i+1)%bank.length],10.32,'apron');
 }
 return {stats,touch,cut,intersects};
}


const halfway=(a,b)=>a.map((x,i)=>(x+b[i])*.5);
function block(plan,A,B,C,depth,put){
 const size=max(hypot(B[0]-A[0],B[2]-A[2]),hypot(C[0]-A[0],C[2]-A[2]),hypot(C[0]-B[0],C[2]-B[2]));
 if(depth>0&&size>.19&&plan.intersects(A,B,C)){
  const D=halfway(A,B),E=halfway(B,C),F=halfway(C,A);
  block(plan,A,D,F,depth-1,put);block(plan,D,B,E,depth-1,put);
  block(plan,F,E,C,depth-1,put);block(plan,D,E,F,depth-1,put);
 }else put(A,B,C);
}
const recess=(plan,p)=>[p[0],plan.cut(p[0],p[2],p[1]),p[2],...p.slice(3)];
export function fitDrainBank(plan,faces){
 const p=[];let edited=0;
 for(const f of faces){
  if(!plan.intersects(f.a,f.b,f.c)){p.push(f);continue;}
  block(plan,f.a,f.b,f.c,3,(a,b,c)=>{
   const a1=recess(plan,a),b1=recess(plan,b),c1=recess(plan,c);
   if(a1[1]!==a[1]||b1[1]!==b[1]||c1[1]!==c[1])edited++;
   p.push({...f,a:a1,b:b1,c:c1});
  });
 }
 return {faces:p,edited};
}
// Pure mesh index replacement. Untouched original vertices/triangles keep
// their original coordinates, colors, kind and index order.
export function cutDrainTile(plan,{position,rgb,kind,index}){
 const extra=[],colors=[],ks=[],out=[],n=position.length/3;let changed=0,active=0;
 const get=(id)=>[position[id*3],position[id*3+1],position[id*3+2],rgb[id*3],rgb[id*3+1],rgb[id*3+2],kind[id]];
 for(let i=0;i<index.length;i+=3){
  const ix=[index[i],index[i+1],index[i+2]], [a,b,c]=ix.map(get);
  if(!plan.intersects(a,b,c)){out.push(...ix);continue;}
  active++;
  block(plan,a,b,c,3,(A,B,C)=>{
   for(const P of [A,B,C]){
    const y=plan.cut(P[0],P[2],P[1]);
    if(y!==P[1])changed++;
    const id=n+extra.length/3;out.push(id);extra.push(P[0],y,P[2]);colors.push(P[3],P[4],P[5]);ks.push(P[6]);
   }
  });
 }
 if(!changed)return null;
 function append(old,add){const a=new Float32Array(old.length+add.length);a.set(old);a.set(add,old.length);return a;}
 return {position:append(position,extra),rgb:append(rgb,colors),kind:append(kind,ks),index:Uint32Array.from(out),
  changed,extra:out.length/3-index.length/3,active};
}
