import {concreteBake} from './quay-concrete-r24.generated.mjs'

// All new shell positions lie inside the old opaque box. The two stair
// interfaces retain their old flat mating plane at z=432.50 for every height.
export const QUAY_BODY=Object.freeze({x0:741.5,x1:760.5,y0:0,y1:2.98,z0:419.5,z1:432.5});
export const STAIR_PORTS=Object.freeze([[747.80,750.20],[752.80,755.20]].map(Object.freeze));
export const JOINTS=Object.freeze([743.61,745.89,751.50,756.82,758.71]);
const Y=[0,.16,.38,.67,1.15,1.89,2.50,2.665,2.735,2.905,2.98];
const X=[741.5,741.85,760.15,760.5,...STAIR_PORTS.flatMap(([a,b])=>[a-.25,a,b,b+.25]),...JOINTS.flatMap(x=>[x-.058,x-.022,x+.022,x+.058])].sort((a,b)=>a-b);
const Z=[432.5,432.5,432.377,432.381,432.393,432.393,432.393,432.378,432.496,432.5,432.455];
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const ease=x=>{const k=clamp(x);return k*k*(3-2*k)};
const lerp=(a,b,q)=>a+(b-a)*q;
const insideStair=x=>STAIR_PORTS.some(([lo,hi])=>x>=lo&&x<=hi);
function panelWeight(x){
 return insideStair(x)?0:Math.min(...STAIR_PORTS.map(([a,b])=>ease(Math.min(Math.abs(x-a),Math.abs(x-b))/.25)));
}
export function faceDepth(x,y) {
 const idx=y>=Y.at(-1)?Y.length-2:Math.max(0,Y.findIndex(a=>y<a)-1);
 const base=lerp(Z[idx],Z[idx+1],clamp((y-Y[idx])/(Y[idx+1]-Y[idx])));
 const near=Math.min(...JOINTS.map(q=>Math.abs(x-q)));
 const cut=(1-ease((near-.022)/.036))*.09*ease((y-.16)/.22)*(1-ease((y-2.60)/.18));
 const recessed=base-cut;
 return lerp(QUAY_BODY.z1,recessed,panelWeight(x));
}
// A fixed cosine-weighted hemisphere of rays out of this wall, evaluated at
// mesh construction only. Its underside and aperture dimensions are the
// existing panel's actual geometry, not a painted fake directional shadow.
const RAYS=[];
for(let ring=0;ring<4;ring++)for(let j=0;j<12;j++){
 const u=(ring+.5)/4,a=(j+.5+ring*.315)*Math.PI/6,r=Math.sqrt(u);
 RAYS.push([r*Math.cos(a),r*Math.sin(a),Math.sqrt(1-u)]);
}
export function lipVisibility(x,y,z){
 if(y<2.41||y>=2.735||insideStair(x))return 1;
 let hit=0;
 for(const [dx,dy,dz] of RAYS){
  if(dy<=0)continue;
  const t=(2.735-y)/dy;
  if(t>.88)continue;
  const w=x+dx*t,v=z+dz*t;
  if(w>=QUAY_BODY.x0&&w<=QUAY_BODY.x1&&!insideStair(w)&&v<=faceDepth(w,2.735)&&v>=QUAY_BODY.z0)hit++;
 }
 return 1-hit/RAYS.length;
}
function concreteTone(x,y){
 const j=clamp(Math.round((x-QUAY_BODY.x0)/19*22),0,22);
 const i=clamp(Math.round((1-y/2.98)*8),0,8);
 return 1+concreteBake[i*23+j]*.0065;
}
function vertexFactor(x,y,z){
 const wet=1-ease((y-.14-.045*Math.sin(x*2.1))/.56);
 const contact=lipVisibility(x,y,z);
 const seam=insideStair(x)?0:(1-ease((Math.min(...JOINTS.map(q=>Math.abs(x-q)))-.022)/.035))*ease((y-.17)/.23)*(1-ease((y-2.61)/.16));
 const base=concreteTone(x,y)*(1-.36*wet)*(1-.30*seam)*(1-.55*(1-contact));
 return [base*(1-.12*wet),base*(1-.035*wet),base*(1-.05*wet)];
}
export function makeQuayBody() {
 const {x0,x1,y0,y1,z0}=QUAY_BODY;
 const out=[];
 const v=(x,y,z)=>({p:[x,y,z],t:vertexFactor(x,y,z)});
 const plain=(x,y,z)=>({p:[x,y,z],t:[1,1,1]});
 const front=(x,y)=>{const z=faceDepth(x,y);return v(x,y,z)};
 function tri(a,b,c){out.push(a,b,c)}
 function quad(a,b,c,d){tri(a,b,c);tri(a,c,d);}
 for(let j=0;j<Y.length-1;j++){
  const y=Y[j],h=Y[j+1];
  for(let i=0;i<X.length-1;i++){
   const x=X[i],s=X[i+1];
   quad(front(x,y),front(s,y),front(s,h),front(x,h));
  }
  quad(plain(x0,y,z0),front(x0,y),front(x0,h),plain(x0,h,z0));
  quad(front(x1,y),plain(x1,y,z0),plain(x1,h,z0),front(x1,h));
 }
 for(let i=0;i<X.length-1;i++){
  const a=X[i],b=X[i+1];
  quad(front(a,y1),front(b,y1),plain(b,y1,z0),plain(a,y1,z0));
  quad(plain(a,y0,z0),plain(b,y0,z0),front(b,y0),front(a,y0));
 }
 // Closed rear backing with exact corresponding front/side boundary verts.
 const back=[...X.map(x=>plain(x,y0,z0)),...Y.slice(1).map(y=>plain(x1,y,z0)),...X.slice(0,-1).reverse().map(x=>plain(x,y1,z0)),...Y.slice(1,-1).reverse().map(y=>plain(x0,y,z0))];
 const center=plain((x0+x1)*.5,(y0+y1)*.5,z0);
 for(let i=0;i<back.length;i++)tri(center,back[(i+1)%back.length],back[i]);
 return out;
}
