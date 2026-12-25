// Geometry-only contact for the original fictional game's White Tower slab.
// The real visible stock GLB triangles are cached once; no art, body pose,
// player input, drive force or flight parameters are manufactured here.
import {Matrix4,Vector3} from 'three';
import {whiteTowerRunwayTop} from './relief/airfield-apron-r49.mjs';
const [a,,b]=whiteTowerRunwayTop(),Y=a[1],loX=a[0],hiX=b[0],loZ=a[2],hiZ=b[2];
const sides=[q=>q[0]-loX,q=>hiX-q[0],q=>q[2]-loZ,q=>hiZ-q[2]];
const mask=q=>(q[0]<loX?1:0)|(q[0]>hiX?2:0)|(q[2]<loZ?4:0)|(q[2]>hiZ?8:0);
function clip(poly,edge){
 let out=[],a=poly.at(-1),va=edge(a);
 for(const b of poly){const vb=edge(b);
  if((va>=0)!==(vb>=0)){const t=va/(va-vb);out.push(a.map((x,i)=>x+(b[i]-x)*t));}
  if(vb>=0)out.push(b);a=b;va=vb;
 }
 return out;
}
function localParts(root){
 if(!root?.gear)throw Error('White Tower stock gear is unavailable');
 root.updateMatrixWorld(true);
 const inverse=new Matrix4().copy(root.matrixWorld).invert(),rel=new Matrix4(),v=new Vector3(),parts=[];
 const scale=root.scale;
 root.traverse(node=>{
  if(!node.isMesh||!node.geometry?.attributes.position)return;
  // Only shell/visible rigid art. The existing tyre contact remains separate.
  for(let o=node;o&&o!==root;o=o.parent)if(o===root.gear||o.visible===false)return;
  rel.multiplyMatrices(inverse,node.matrixWorld);
  const attr=node.geometry.attributes.position,xyz=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<attr.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(rel).multiply(scale);const p=v.toArray();xyz.push(p);
   for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j]);}
  }
  const index=node.geometry.index,ids=index?index.array:Array.from({length:attr.count},(_,i)=>i);
  if(ids.length%3)throw Error('White Tower non-triangle stock shell');
  parts.push({name:node.name,xyz,ids,min,max});
 });
 if(parts.length<10)throw Error('White Tower stock shell is incomplete');
 return parts;
}
const rotate=(p,[c,s,cp,sp,cy,sy],v)=>{
 const x=v[0]*c-v[1]*s,y=v[0]*s+v[1]*c,z=y*sp+v[2]*cp;
 return [p.x+x*cy+z*sy,p.y+y*cp-v[2]*sp,p.z-x*sy+z*cy];
};
export function makeWhiteTowerRunwayShell(root){
 const parts=localParts(root),radius=Math.max(...parts.map(o=>Math.hypot(...o.min.map((v,i)=>Math.max(Math.abs(v),Math.abs(o.max[i]))))));
 // AABB broad phase includes every possible triangle; exact projected
 // clipping then keeps the finite slab (wing overhang does not hit an
 // infinite plane). Its result is a real stock mesh point on/below top.
 return Object.freeze({parts:parts.length,vertices:parts.reduce((n,p)=>n+p.xyz.length,0),
  query(p){
   if(p.y-radius>Y||p.x+radius<loX||p.x-radius>hiX||p.z+radius<loZ||p.z-radius>hiZ)return null;
   const rot=[Math.cos(p.bank),Math.sin(p.bank),Math.cos(p.pitch),Math.sin(p.pitch),Math.cos(p.h+Math.PI),Math.sin(p.h+Math.PI)];
   let best=null;
   for(const part of parts){
    const ext=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
    for(const x of [part.min[0],part.max[0]])for(const y of [part.min[1],part.max[1]])for(const z of [part.min[2],part.max[2]]){
     const q=rotate(p,rot,[x,y,z]);for(let i=0;i<3;i++){ext[i]=Math.min(ext[i],q[i]);high[i]=Math.max(high[i],q[i]);}
    }
    if(ext[1]>Y||ext[0]>hiX||high[0]<loX||ext[2]>hiZ||high[2]<loZ)continue;
    const pts=part.xyz.map(v=>rotate(p,rot,v)),out=pts.map(mask);
    const take=v=>{if(v[1]<=Y&&(!best||v[1]<best.point[1]))best={part:part.name,point:v,gap:v[1]-Y};};
    for(let i=0;i<pts.length;i++)if(!out[i])take(pts[i]);
    const idx=part.ids;
    for(let j=0;j<idx.length;j+=3){
     const i=idx[j],k=idx[j+1],l=idx[j+2],mi=out[i],mk=out[k],ml=out[l];
     if((mi&mk&ml)||!(mi|mk|ml)||Math.min(pts[i][1],pts[k][1],pts[l][1])>Y)continue;
     let tri=[pts[i],pts[k],pts[l]];
     for(const side of sides){tri=clip(tri,side);if(!tri.length)break;}
     for(const v of tri)take(v);
    }
   }
   return best;
  }});
}
