import * as T from 'three';
const Y0=-.205,Y1=.48;
const parts=new Set(['graphite','slate','ash','basalt']);
const SLICE=[-1.14,-.64,-.20];
const v=(...a)=>new T.Vector3(...a);
function edgesAt(a,b,c,z,emit){
 const p=[a,b,c];const edges=[];
 for(let i=0;i<3;i++){
  const u=p[i],w=p[(i+1)%3];
  if((u.z<z)!==(w.z<z)){
   const d=(z-u.z)/(w.z-u.z);
   edges.push(v(u.x+(w.x-u.x)*d,u.y+(w.y-u.y)*d,z));
  }
 }
 if(edges.length!==2||Math.min(edges[0].y,edges[1].y)>Y1||Math.max(edges[0].y,edges[1].y)<Y0)return;
 emit(edges[0],edges[1]);
}
export function bindSprayShell(root){
 if(!root)return null;
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert(),sections=SLICE.map(z=>({z,edges:[],keys:new Set()}));
 root.traverse(o=>{
  if(!o.isMesh||o.isSkinnedMesh)return;
  const {geometry:g,material:m}=o, mat=Array.isArray(m)?m:[m],pr=g.attributes.position;
  const gidx=g.index,tx=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
  const xyz=(i)=>v().fromBufferAttribute(pr,gidx?gidx.getX(i):i).applyMatrix4(tx);
  for(const w of (g.groups.length?g.groups:[{start:0,count:(gidx?.count??pr.count),materialIndex:0}])){
   if(!parts.has(mat[w.materialIndex]?.name))continue;
   for(let i=w.start;i+2<w.start+w.count;i+=3){
    const a=xyz(i),b=xyz(i+1),c=xyz(i+2),lo=Math.min(a.z,b.z,c.z),hi=Math.max(a.z,b.z,c.z);
    for(const s of sections)if(s.z>=lo&&s.z<=hi)edgesAt(a,b,c,s.z,(a,b)=>{
     const q=[a,b].map(v=>v.toArray().map(x=>Math.round(x*16384)).join(',')).sort().join('/');
     if(!s.keys.has(q)){s.edges.push([a,b]);s.keys.add(q);}
    });
   }
  }
 });
 const A=v(),B=v(),Q=v();
 function probe(world,t,wet,head){
  const own=root.matrixWorld,origin=Q.setFromMatrixPosition(own).clone(),
   rx=Math.cos(head),rz=-Math.sin(head),result=[];
  for(let slice=0;slice<sections.length;slice++){
   let L=null,R=null;
   for(const [a,b] of sections[slice].edges){
    A.copy(a).applyMatrix4(own);B.copy(b).applyMatrix4(own);
    const w0=world(A.x,A.z,t),w1=world(B.x,B.z,t),d0=A.y-w0,d1=B.y-w1;
    if((d0<0)===(d1<0))continue;
    const ratio=d0/(d0-d1),w=Q.copy(A).lerp(B,ratio);
    const lateral=(w.x-origin.x)*rx+(w.z-origin.z)*rz;
    if(lateral<-.08&&(!L||lateral<L.lateral))L={x:w.x,y:w.y,z:w.z,side:-1,slice,lateral};
    if(lateral>.08&&(!R||lateral>R.lateral))R={x:w.x,y:w.y,z:w.z,side:1,slice,lateral};
   }
   if(L)result.push(L);if(R)result.push(R);
  }
  return result;
 }
 return {probe,info:()=>sections.map(s=>[s.z,s.edges.length])};
}
