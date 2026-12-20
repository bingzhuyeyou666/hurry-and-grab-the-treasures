// One local art field from existing occluders. Never read by the waterbed,
// collisions, lantern/markers, target direction or handling.
import {bedAt} from './routes.mjs';
export const CONTACT56=Object.freeze({left:73,near:334,dx:.23,width:286,height:279,cut:0,fuzz:1.61});
export const REEF_SUN56=Object.freeze([-.44,.61,-.54]);
const clip=(tri,y)=>{
 const out=[];
 for(let i=0;i<tri.length;i++){
  const a=tri[i],b=tri[(i+1)%tri.length],A=a[1]>=y,B=b[1]>=y;
  if(A)out.push(a);
  if(A!==B){
   const k=(y-a[1])/(b[1]-a[1]);out.push([a[0]+k*(b[0]-a[0]),y,a[2]+k*(b[2]-a[2])]);
  }
 }
 return out;
};
const segDistance=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[2]-a[2],D=dx*dx+dz*dz;
 const k=D>1e-9?Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[2])*dz)/D)):0;
 return Math.hypot(x-(a[0]+k*dx),z-(a[2]+k*dz));
};
export function buildCastWater56(meshes,q=CONTACT56,light=REEF_SUN56){
 const {left,near,dx,width:W,height:H,cut:Y,fuzz:R}=q;
 const cast=new Float32Array(W*H),roof=new Float32Array(W*H),dist=new Float32Array(W*H).fill(R),surf=new Uint8Array(W*H*4);
 const edge=(X,Z,d=0)=>[
  Math.max(0,Math.floor((X[0]-left-d)/dx)),Math.min(W-1,Math.ceil((X[1]-left+d)/dx)),
  Math.max(0,Math.floor((Z[0]-near-d)/dx)),Math.min(H-1,Math.ceil((Z[1]-near+d)/dx))
 ];
 const X=k=>left+(k+.5)*dx,Z=j=>near+(j+.5)*dx;
 const range=a=>[Math.min(...a),Math.max(...a)];
 const ax=light[0]/light[1],az=-light[2]/light[1];
 let triCount=0,waterCuts=0,shadowSamples=0;
 for(const g of meshes){
  const p=g.attributes.position,I=g.index;
  for(let i=0;i<I.count;i+=3){
   let T=[0,1,2].map(k=>{const n=I.getX(i+k);return [p.getX(n),p.getY(n),-p.getZ(n)]});
   const poly=clip(T,Y);if(poly.length<3)continue;
   const cut=poly.filter(a=>Math.abs(a[1]-Y)<1e-6);
   if(cut.length===2){
    waterCuts++;
    const [a,b]=cut,[l,r,n,m]=edge(range([a[0],b[0]]),range([a[2],b[2]]),R);
    for(let z=n;z<=m;z++)for(let x=l;x<=r;x++){
     const j=x+z*W,d=segDistance(X(x),Z(z),a,b);
     dist[j]=Math.min(d,dist[j]);
    }
   }
   triCount++;
   for(const [uv,Hfield,stat] of [[poly,roof,false],[poly.map(([x,y,z])=>[x-(y-Y)*ax,y,z-(y-Y)*az]),cast,true]])
   for(let t=1;t<uv.length-1;t++){
    const a=uv[0],b=uv[t],c=uv[t+1];
    const [l,r,n,m]=edge(range([a[0],b[0],c[0]]),range([a[2],b[2],c[2]]));
    const u=b[0]-a[0],v=b[2]-a[2],i=c[0]-a[0],j=c[2]-a[2],d=u*j-i*v;
    if(Math.abs(d)<1e-8)continue;
    for(let z=n;z<=m;z++)for(let x=l;x<=r;x++){
     const xx=X(x)-a[0],zz=Z(z)-a[2],k=(j*xx-i*zz)/d,f=(u*zz-v*xx)/d;
     if(k<0||f<0||k+f>1)continue;
     const idx=x+W*z,val=(a[1]+k*(b[1]-a[1])+f*(c[1]-a[1]))-Y;
     Hfield[idx]=Math.max(Hfield[idx],val);if(stat)shadowSamples++;
    }
   }
  }
 }
 const planar=(x,z)=>cast[Math.max(0,Math.min(x,W-1))+W*Math.max(0,Math.min(z,H-1))];
 const roofAt=(x,z)=>roof[Math.max(0,Math.min(x,W-1))+W*Math.max(0,Math.min(z,H-1))];
 let wetTexels=0,shadeTexels=0;
 for(let z=0;z<H;z++)for(let x=0;x<W;x++){
  const k=x+z*W,prior=planar(x,z),f=[prior,prior,planar(x-1,z),planar(x+1,z),planar(x,z-1),planar(x,z+1)];
  const Yreal=bedAt(X(x),Z(z));
  const opacity=Yreal>Y+.04?0:f.reduce((a,b)=>a+Math.min(1,b/.55),0)/f.length;
  const depth=Y-Yreal;
  const bank=depth>-.026?Math.max(0,Math.min(1,Math.min(x,W-1-x,z,H-1-z)/4)):0;
  if(dist[k]<R&&bank>0)wetTexels++;
  if(opacity>.08)shadeTexels++;
  surf[k*4]=Math.round(255*(1.-dist[k]/R)*bank);
  surf[k*4+1]=Math.round(255*opacity*bank);
  // The vertical envelope is from the actual triangle projection, independent
  // of the sun. Only its height is needed for a one-pass reflected ray.
  const lowPass=(roof[k]*4+2*(roofAt(x-1,z)+roofAt(x+1,z)+roofAt(x,z-1)+roofAt(x,z+1))
    +roofAt(x-1,z-1)+roofAt(x-1,z+1)+roofAt(x+1,z-1)+roofAt(x+1,z+1))/16.;
  surf[k*4+2]=Math.round(255*Math.min(1,lowPass/11.5));
  surf[k*4+3]=255;
 }
 return {data:surf,stats:{triCount,waterCuts,shadowSamples,wetTexels,shadeTexels},bounds:q};
}
