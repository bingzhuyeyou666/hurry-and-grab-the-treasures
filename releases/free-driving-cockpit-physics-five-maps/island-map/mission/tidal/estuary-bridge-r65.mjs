// Artist-local meshes only. Original water/Land OBBs and guidance never see these.
export const ESTUARY_R65=Object.freeze({station:532,edge:89.5,deckTop:10.035,quayTop:1.585,
 quayFront:559,segments:46,portalS:581.4,maxSpan:5.7});
const mix=(a,b,t)=>a+t*(b-a),clamp=x=>Math.max(0,Math.min(1,x));
const controls={
 '-1':[[89.47,532],[122.3,532],[136.7,548.8],[136.7,578.2]],
 '1':[[89.47,532],[123.5,532],[140.4,549.3],[140.4,578.2]]
};
export function approach(side,t){
 const [a,b,c,d]=controls[String(side)];t=clamp(t);const u=1-t;
 const p=(j)=>u**3*a[j]+3*u*u*t*b[j]+3*u*t*t*c[j]+t**3*d[j];
 const deriv=(j)=>3*u*u*(b[j]-a[j])+6*u*t*(c[j]-b[j])+3*t*t*(d[j]-c[j]);
 const dx=side*deriv(0),ds=deriv(1),n=Math.hypot(dx,ds);
 const y=mix(ESTUARY_R65.deckTop,1.621,t*t*(3-2*t));
 return {x:side*p(0),s:p(1),y,nx:-ds/n,ns:dx/n,dx:dx/n,ds:ds/n}
}
const at=(p,l=0,dy=0,along=0)=>[p.x+p.nx*l+p.dx*along,p.y+dy,-(p.s+p.ns*l+p.ds*along)];
const codes={top:0x515d60,cap:0xa9a499,fascia:0x929088,lip:0x797f7c,web:0x565e5d,base:0x58625e,
 wet:0x485451,stone:0x818583,dust:0xa09e90,curb:0xb3a99a,paint:0xc3b99d,asphalt:0x646867,flange:0x85786a,drain:0x424d52,panel:0x777f83,joint:0x696e69};
export function estuaryBridgeGeometry(){
 const position=[],color=[],uv=[],parts={};
 const add=(name,quad,key)=>{
  const face=codes[key]??key,h=(face>>16&255)/255,s=(face>>8&255)/255,b=(face&255)/255;
  const lin=k=>k<=.04045?k/12.92:((k+.055)/1.055)**2.4;
  for(const j of (quad.length===3?[0,1,2]:[0,1,2,0,2,3])){
   const p=quad[j];position.push(...p);color.push(lin(h),lin(s),lin(b));
   uv.push((p[0]+.41*p[2]+.19*p[1])*.36,(p[2]-.18*p[0]+.79*p[1])*.41)
  }
  parts[name]=(parts[name]??0)+(quad.length===3?1:2);
 }
 // Cross-section ring, clockwise in the span frame; keep top/bottom faceted not flat boxes.
 const slab=[[-2.85,0],[2.85,0],[2.85,-.23],[2.59,-.35],[2.48,-.52],[1.74,-.83],[-1.74,-.83],[-2.48,-.52],[-2.59,-.35],[-2.85,-.23]];
 const slabColors=['top','fascia','flange','drain','panel','web','panel','drain','flange','fascia'];
 const parapet=side=>[[-.17,-.013],[.17,-.013],[.13,.40],[.08,.49],[-.099,.49],[-.158,.40]].map(([x,y])=>[side*2.68+x,y]).reverse();
 const topCap=(side)=>{const q=approach(side,1);return {...q,y:1.614}};
 const sweep=(name,positions,section,palette)=>{
  for(let j=1;j<positions.length;j++)for(let k=0;k<section.length;k++){
   const a=positions[j-1],b=positions[j],q=section[k],r=section[(k+1)%section.length];
   add(name,[at(a,...q),at(b,...q),at(b,...r),at(a,...r)],palette[k%palette.length]);
  }
 }
 function footing(name,p,w,d,y0,y1,upper=1,C=['base','stone','dust','stone']){
  const ring=(h,ratio)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>at(p,a*w*.5*ratio,h-p.y,b*d*.5*ratio));
  const A=ring(y0,1),B=ring(y1,upper);
  for(let i=0;i<4;i++){const j=(i+1)%4;add(name,[A[j],A[i],B[i],B[j]],C[i]);}
  add(name,[B[3],B[2],B[1],B[0]],C[2]);
  add(name,[A[0],A[1],A[2],A[3]],C[0]);
 }
 // Original central span mesh (was a flat topped box): same carriageway, towers,
 // cables and overall width. Expose real fascias, underside and the landmark's
 // tidal collars, with a deeper box-section at the original load points.
 function bridgeSupport(x){
  const p={x,s:ESTUARY_R65.station,y:0,ns:1,nx:0,dx:1,ds:0};
  const ring=(y,w,d,c)=>[[-d/2+c,-w/2],[-d/2,-w/2+c],[-d/2,w/2-c],[-d/2+c,w/2],
   [d/2-c,w/2],[d/2,w/2-c],[d/2,-w/2+c],[d/2-c,-w/2]].map(([l,j])=>at(p,l,y,j));
  const levels=[
   [-1.45,5.48,10.65,.51,'wet'],[.22,5.48,10.65,.51,'wet'],
   [.48,5.25,10.38,.54,'joint'],[.60,5.11,10.18,.51,'stone'],
   [1.75,5.11,10.18,.51,'stone'],[2.04,5.00,9.94,.51,'fascia'],
   [2.24,5.00,9.94,.51,'dust']
  ];
  for(let z=1;z<levels.length;z++){
   const a=ring(...levels[z-1].slice(0,4)),b=ring(...levels[z].slice(0,4));
   for(let i=0;i<8;i++){const j=(i+1)%8;add('sculptedTowerWaterline',[a[i],a[j],b[j],b[i]],levels[z][4]);}
  }
  const top=ring(...levels.at(-1).slice(0,4));
  const center=at(p,0,2.24,0);
  for(let i=0;i<8;i++)add('towerPedestalCap',[center,top[i],top[(i+1)%8]],'dust');
 }
 const central=Array.from({length:73},(_,i)=>({x:mix(-89.48,89.48,i/72),s:ESTUARY_R65.station,y:ESTUARY_R65.deckTop,nx:0,ns:1,dx:1,ds:0}));
 const section=(q,[u,v])=>{
  const support=Math.exp(-(((Math.abs(q.x)-33)/15)**2));
  return at(q,u,v-(v<-.49?.53*support:0))
 };
 for(let i=1;i<central.length;i++)for(let j=0;j<slab.length;j++){
  const a=central[i-1],b=central[i],u=slab[j],v=slab[(j+1)%slab.length];
  add('mainBoxGirder',[section(a,u),section(b,u),section(b,v),section(a,v)],slabColors[j]);
 }
 for(const edge of [-1,1]){
  const P=parapet(edge);
  sweep('mainGuardwall',central,P,['curb','cap','lip','fascia','fascia','web']);
  bridgeSupport(edge*33);
 }
 for(const side of [-1,1]){
  const n=ESTUARY_R65.segments,seq=Array.from({length:n+1},(_,i)=>approach(side,i/n));
  sweep('curvedBoxGirder',seq,slab,slabColors);
  for(const edge of [-1,1])sweep('structuralParapets',seq,parapet(edge),['curb','cap','lip','fascia','fascia','web']);
  for(const t of [.15,.35,.56,.73]){
   const p=approach(side,t), y=p.y;
   footing('pileShoe',p,4.4,2.55,-2.8,.37,.88,['wet','wet','base','wet']);
   footing('splayedStem',p,2.33,1.80,.20,y-1.53,1.35);
   footing('pierHammerhead',p,3.00,2.18,y-1.65,y-.66,1.66,['web','stone','dust','stone']);
   for(const l of [-1.32,1.32]){
    const a=at(p,l,y-p.y-.83),q={...p,x:a[0],s:-a[2]};
    footing('pierBearing',q,.66,1.51,y-.84,y-.64,.95,['web','web','lip','web']);
   }
  }
  const last=topCap(side), pAbut=approach(side,.86);
  footing('buriedAbutment',pAbut,5.48,4.6,.82,pAbut.y-.30,1.045,['wet','stone','dust','stone']);
  for(const edge of [-1,1]){
   const u=at(pAbut,edge*2.64,-.86,1.1);
   const q={...pAbut,x:u[0],s:-u[2]};
   footing('retainingWingWall',q,.34,7.2,1.08,pAbut.y-.37,1.12,['wet','stone','dust','stone']);
  }
  const end={...last,s:ESTUARY_R65.portalS};
  const pad=at(end),seq2=[last,{...end,x:pad[0]}];
  sweep('terminalPaving',seq2,[[-2.85,0],[2.85,0],[2.85,-.023],[-2.85,-.023]],['asphalt']);
  for(let k=0;k<2;k++){
   const a={...last,s:last.s+.41+k*1.49,y:last.y+.012}, b={...last,s:last.s+1.33+k*1.49,y:last.y+.012};
   add('laneContinuation',[at(a,-.055),at(b,-.055),at(b,.055),at(a,.055)],'paint');
  }
  for(const side of [-1,1])for(const x of [.84,2.51]){
   const a=at(last,x*side,0,1.85),p={...last,x:a[0],s:-a[2]};
   footing('closedTerminalBollards',p,.26,.27,last.y,last.y+.46,.94,['base','lip','dust','base']);
  }
 }
 return {position:new Float32Array(position),color:new Float32Array(color),uv:new Float32Array(uv),parts}
}
