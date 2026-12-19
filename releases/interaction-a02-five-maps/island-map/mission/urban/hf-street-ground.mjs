// The approved district's original concrete atlas tile, reused in the same
// Lambert mesh. The real wall sections give the sun an undercut and a return,
// rather than adding an ambient-darkening pass.
import * as T from 'three';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const tileX=(x)=>(522.5+491*x)/2048,tileY=(y)=>(1034.5+491*(1-y))/2048;
export const frontTallSites=new Set(['505:350','515:340','515:355','520:335','520:360','525:360','530:365']);
function faceter(){
 const pos=[],col=[],uv=[],idx=[];
 const quad=(a,b,c,d,{shade=.8,u0=.06,v0=.08,u1=.91,v1=.92}={})=>{
  const brightness=Array.isArray(shade)?shade:[shade,shade,shade,shade];
  const i=pos.length/3,tex=[[u0,v1],[u1,v1],[u1,v0],[u0,v0]];
  for(const [j,p] of [a,b,c,d].entries()){
   pos.push(...p);const s=brightness[j];col.push(s,.974*s,.930*s);
   uv.push(tileX(tex[j][0]),tileY(tex[j][1]));
  }
  idx.push(i,i+1,i+2,i,i+2,i+3);
 };
 function finish(){
  const g=new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  // Match the original GLB's ordering for the single merged draw.
  g.computeVertexNormals();
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
 }
 return {quad,finish};
}
export function makeDressedSkirt(w,h,d){
 if(h<.34)return null;
 const {quad,finish}=faceter();
 const x=w*.5,z=d*.5,plinth=Math.min(.25,h*.27),head=Math.min(.17,h*.21);
 const corners=(indent,y)=>[
  [-x+indent,y,z-indent],[x-indent,y,z-indent],[x-indent,y,-z+indent],[-x+indent,y,-z+indent]];
 const ring=(i,y,I,Y,sh)=>{
  const L=corners(i,y),H=corners(I,Y);
  for(let k=0;k<4;k++){const l=(k+1)%4;quad(L[k],L[l],H[l],H[k],{shade:sh});}
 };
 // Original bounding box retained, top is exactly the unchanged building seat.
 ring(0,0,0,plinth-.048,.67); ring(0,plinth-.048,.051,plinth,[.74,.74,.83,.83]);
 ring(.051,plinth,.088,plinth+.092,.75);
 ring(.088,h-head-.052,.025,h-head,[.57,.57,.67,.67]);
 ring(.025,h-head,0,h-head+.046,[.66,.66,.78,.78]);
 ring(0,h-head+.046,0,h-.042,.88);
 ring(0,h-.042,.022,h,.92);
 const H=corners(.022,h),B=corners(0,0);
 quad(H[0],H[1],H[2],H[3],{shade:.90});
 quad(B[3],B[2],B[1],B[0],{shade:.70});
 // Individual precast panels and visible seams have real insets. The wall
 // behind a seam is opaque. No paint band stands in for a geometric recess.
 const floor=plinth+.091,cap=h-head-.051;
 const L=corners(.088,floor),U=corners(.088,cap);
 for(let j=0;j<4;j++){
  const l=(j+1)%4,n=Math.max(2,Math.round((j%2?d:w)/1.10)),
        normal=[[0,1],[1,0],[0,-1],[-1,0]][j];
  const at=(t,yt,offset)=>[
   lerp(L[j][0],L[l][0],t)+normal[0]*offset,yt,lerp(L[j][2],L[l][2],t)+normal[1]*offset];
  quad(at(0,floor,-.018),at(1,floor,-.018),at(1,cap,-.018),at(0,cap,-.018),{shade:.51});
  for(let k=0;k<n;k++){
   const a=k/n,b=(k+1)/n,s=.014+.002*(k%2),v=.01;
   // Beveled returns can be seen on the real cab approach; preserve corners.
   const low=floor+.018,top=cap-.019,extrude=.041;
   const a0=at(a+v,low,-.018),b0=at(b-v,low,-.018);
   const a1=at(a+v,top,-.018),b1=at(b-v,top,-.018);
   const c0=at(a+s+.009,low+.021,extrude),d0=at(b-s-.009,low+.021,extrude);
   const c1=at(a+s+.009,top-.021,extrude),d1=at(b-s-.009,top-.021,extrude);
   const q=.754+.013*((k+2*j)%5);
   quad(c0,d0,d1,c1,{shade:[q*.88,q*.88,q,q],u0:.065+.022*(k%2)});
   quad(a0,b0,d0,c0,{shade:.61});
   quad(a1,c1,d1,b1,{shade:.81});
   quad(a0,c0,c1,a1,{shade:.66});
   quad(d0,b0,b1,d1,{shade:.73});
  }
 }
 return finish();
}

// Reserve the entire old physical verge. Clearance checks use real centerline
// segments of *every* road and the actual edge width, not a painted line.
export function hfStreetFringe(roads,halfWidth,surface){
 const hf=roads.HF,[lo,hi]=[9.8,62.4];
 const fr=faceter(), faces=[], min={other:Infinity,own:Infinity}, rings={left:0,right:0};
 const segments=Object.entries(roads).flatMap(([key,{points,len}])=>
  points.slice(1).map((b,i)=>[key,points[i],b,len,i,points.length-1]).filter(([,a,b])=>
   Math.max(a.x,b.x)>488&&Math.min(a.x,b.x)<560&&Math.max(a.z,b.z)>329&&Math.min(a.z,b.z)<384));
 const space=(x,z,own)=>{
  let best=Infinity;
  for(const [k,a,b,len,i,N] of segments){
   if((k==='HF')!==own)continue;
   const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
   best=Math.min(best,Math.hypot(x-a.x-t*dx,z-a.z-t*dz)-halfWidth(k,(i+t)*len/N));
  }
  return best;
 };
 const params=(s,sign)=>{
  const p=hf.curve.getPointAt(s/hf.len),t=hf.curve.getTangentAt(s/hf.len);
  const edge=halfWidth('HF',s)+.35;
  const fade=Math.max(.04,Math.min(1,(s-lo)/1.5,(hi-s)/1.5)),
        depth=(.60+.065*Math.sin(s*.25)+.037*Math.sin(s*.87))*fade;
  const sample=(w,dy)=>{
   const x=p.x-t.z*sign*(edge+w),z=p.z+t.x*sign*(edge+w);
   return [x,surface(x,z)+dy,z];
  };
  return [sample(0,-.016),sample(depth*.11,.079),sample(depth*.26,.121),
   sample(depth*.83,.130),sample(depth*.94,.083),sample(depth,-.034)];
 };
 let tri=0;
 for(const sign of [-1,1]){
  const N=Math.ceil((hi-lo)/.60);
  let prev=null;
  for(let i=0;i<=N;i++){
   const s=lerp(lo,hi,i/N),ring=params(s,sign);
   if(prev){
    const check=[...prev.ring,...ring,...ring.map((v,j)=>v.map((k,m)=>(k+prev.ring[j][m])*.5))];
    const gap=Math.min(...check.map(([x,,z])=>space(x,z,false)));
    const ownGap=Math.min(...check.map(([x,,z])=>space(x,z,true)));
    if(gap>=.24&&ownGap>=.27){
     // Alternating independent slab ends create genuine contact edges. All
     // are outside the road and overlay the old ground without writing it.
     const seams=i%3===0, tones=[.53,1.12,seams?1.08:1.32,1.05,.72];
     for(let j=0;j<ring.length-1;j++){
      const a=prev.ring[j],b=ring[j],c=ring[j+1],d=prev.ring[j+1];
      const args=sign>0?[b,a,d,c]:[a,b,c,d];
      fr.quad(...args,{shade:tones[j],u0:.09+.09*(i%5),u1:.48+.09*(i%5),v1:.67});tri+=2;
     }
     min.other=Math.min(min.other,gap);
     min.own=Math.min(min.own,ownGap);
     rings[sign>0?'right':'left']++;
     faces.push({from:prev.s,to:s,side:sign,gap,ownGap});
    }
   }
   prev={s,ring};
  }
 }
 return {geometry:fr.finish(),stats:{tri,clearance:min,rings,faces}};
}
