import {barrierVertices,barrierIndices} from './port-barrier-r38.generated.mjs'

// Landward return of the existing quay: all new vertices remain in the
// recorded apron volume, neither the old driving raster nor the shore-depth
// atlas sees this mesh. The old front (stairs and R24 panels) is untouched.
const H=2.98;
const Y=Object.freeze([0,.19,.39,.63,.77,1.08,1.52,1.98,2.39,2.51,2.64,2.73,2.86,H]);
const unit=(x)=>Math.max(0,Math.min(1,x));
const smooth=x=>{let a=unit(x);return a*a*(3-2*a)};
const basins={
 north:{name:'north',length:19,gates:[[1.50,5.90]],bays:[.85,6.65,9.65,12.65,15.65,18.15],post:[6.65,9.65,12.65,15.65,18.15]},
 west:{name:'west',length:13,gates:[[.0,.95]],bays:[1.55,4.04,6.53,9.02,11.51],post:[1.55,4.04,6.53,9.02,11.51]}
};
export const APPROACH=Object.freeze({
 bodies:Object.values(basins), additions:[
 {x:754.7,z:420.29,w:1.58,h:.52,l:.43,yaw:.03},
 {x:757.0,z:420.29,w:1.58,h:.52,l:.43,yaw:-.04},
 {x:759.3,z:420.29,w:1.58,h:.52,l:.43,yaw:.025},
 {x:742.20,z:423.37,w:1.58,h:.52,l:.43,yaw:Math.PI/2},
 {x:742.20,z:425.67,w:1.58,h:.52,l:.43,yaw:Math.PI/2}
 ],
 pavement:[
  {x0:753.72,x1:760.05,z0:420.03,z1:424.16},
  {x0:741.85,x1:744.63,z0:423.00,z1:429.49}
 ]
});
function band(s,k){
 const throat=Math.min(1,...k.gates.map(([a,b])=>s>=a&&s<=b?0:smooth(Math.min(Math.abs(s-a),Math.abs(s-b))/.40)));
 return smooth(s/.61)*smooth((k.length-s)/.61)*throat;
}
function depthAt(s,j,k){
 const v=[.015,.030,.035,.046,.096,.125,.131,.135,.135,.135,.112,.019,.020,0][j];
 const q=Math.min(...k.bays.map(b=>Math.abs(s-b)));
 const expansion=(1-smooth((q-.025)/.045))*(v>.09?.051:v>.02?.021:0);
 const support=Math.min(...k.post.map(b=>Math.abs(s-b-1.10)));
 const pier=(1-smooth((support-.122)/.085))*smooth((Y[j]-.02)/.39)*smooth((2.73-Y[j])/.28);
 return (v+expansion)*(1-.89*pier)*band(s,k);
}
function shade(s,j,k){
 const f=band(s,k),seam=1-smooth((Math.min(...k.bays.map(b=>Math.abs(s-b)))-.017)/.046);
 const pier=(1-smooth((Math.min(...k.post.map(b=>Math.abs(s-b-1.10)))-.14)/.049))*smooth((2.74-Y[j])/.23)*smooth(Y[j]/.25);
 const base=[.43,.50,.59,.69,.79,.80,.87,.90,.91,.84,.62,.91,1.024,1][j];
 const tint=1+.039*Math.cos(Math.floor(s/.403)*2.39996)+.021*Math.cos(s*14.7+Y[j]*1.6);
 const n=1-f*(1-base*tint*(1-.30*seam)*(1-.29*pier));
 const humidity=(1-smooth((Y[j]-.10)/.65))*f;
 return [n*(1-.130*humidity),n*(1-.041*humidity),n*(1-.005*humidity)];
}
export function approachSide(k){
 const positions=[0,k.length,...k.gates.flatMap(([a,b])=>[a-.45,a,a+.03,b-.03,b,b+.45]),...k.bays.flatMap(b=>[b-.072,b-.026,b+.026,b+.072]),...k.post.flatMap(b=>[b+.89,b+.96,b+1.24,b+1.31]),...Array.from({length:Math.ceil(k.length/.38)},(_,j)=>j*.38)];
 const S=[...new Set(positions.filter(s=>s>=0&&s<=k.length).map(s=>+s.toFixed(4)))].sort((a,b)=>a-b);
 const vertex=(s,j)=>{
  const d=depthAt(s,j,k),y=Y[j];
  return {p:k.name==='north'?[741.5+s,y,419.5+d]:[741.5+d,y,432.5-s],t:shade(s,j,k)};
 };
 const out=[];
 for(let i=1;i<S.length;i++)for(let j=1;j<Y.length;j++){
  const a=vertex(S[i-1],j-1),b=vertex(S[i],j-1),c=vertex(S[i],j),d=vertex(S[i-1],j);
  // The north and west tangents are west-to-east and south-to-north.
  // Their top row points map to the original 2.98u deck plane.
  out.push(a,c,b,a,d,c);
 }
 return out;
}
export function integratePortApproach(old){
 // Remove just the two landward constant planes. Their entire perimeter is
 // identical to the incoming quay planes, including old y=0 and y=2.98.
 const out=[];let removed=0;
 for(let i=0;i<old.length;i+=3){
  const [a,b,c]=old.slice(i,i+3),T=[a,b,c];
  if(T.every(v=>v.p[2]===419.5)||T.every(v=>v.p[0]===741.5)){removed++;continue}
  out.push(...T);
 }
 const north=approachSide(basins.north),west=approachSide(basins.west);
 out.push(...north,...west);
 return {vertices:out,removed,panels:(north.length+west.length)/3};
}
const rgb=(v)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export function writeYard(append){
 const q=(a,b,c,d,rgb)=>{append(a,rgb);append(b,rgb);append(c,rgb);append(a,rgb);append(c,rgb);append(d,rgb);};
 const g=(x,y,z)=>[x,y,z];
 function plane(x0,z0,x1,z1,y,col){
  q(g(x0,y,z0),g(x0,y,z1),g(x1,y,z1),g(x1,y,z0),col);
 }
 const coal=[.126,.132,.139],lane=[.455,.308,.083],union=[.091,.100,.108];
 for(const {x0,x1,z0,z1} of APPROACH.pavement){
  plane(x0,z0,x1,z1,2.984,coal);
  plane(x0,z1-.035,x1,z1+.013,2.989,union);
  plane(x1-.028,z0,x1+.02,z1,2.989,union);
  for(let x=x0+.19;x<x1-.32;x+=.70)
   plane(x,z1-.19,Math.min(x+.30,x1-.2),z1-.132,2.994,lane);
 }
 for(const {x,z,w,h,l,yaw} of APPROACH.additions){
  const v=Math.sin(yaw),u=Math.cos(yaw);
  const atr=barrierVertices.map(([X,Y,Z,r,g,b])=>{
   const ox=X*w*.0001,oz=Z*l*.0001;
   const depth=.70+.30*smooth(Y/4200);
   const color=[r,g,b].map(n=>rgb(n/255)*depth);
   return [[x+u*ox+v*oz,H+Y*h*.0001,z-v*ox+u*oz],color]
  });
  for(const i of barrierIndices)append(...atr[i]);
 }
 return {scans:APPROACH.additions.length,scanTriangles:APPROACH.additions.length*barrierIndices.length/3};
}
