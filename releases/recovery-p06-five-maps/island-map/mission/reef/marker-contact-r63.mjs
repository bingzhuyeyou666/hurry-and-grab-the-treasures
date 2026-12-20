// Original fixture positions and grounding, shared by the draw and optical atlas.
import {axis,pockets,point,width,bed} from './routes.mjs'
export const REEF_MARKER_ATLAS63=Object.freeze({left:-49,near:248,step:.60,width:224,height:416,reach:2.93})
export function reefVisualMarkers63(){
 const out=[]
 for(const id of ['reef','outer']){
  for(let s=255;s<487;s+=id==='reef'?8.85:11.93){
   const hazard=pockets.find(p=>s>p.a&&s<p.d),red=id==='reef'
   for(const side of [-1,1]){
    const p=point(id,s,side*width(id,s)*.96);
    out.push({x:p.x,s,yaw:p.yaw,kind:red?2:1,base:.325})
   }
   if(red&&hazard)out.push({x:axis(id,s)+width(id,s)*.40*hazard.side,s,yaw:0,kind:3,base:.305})
  }
 }
 return out
}
export const reefLighthouses63=Object.freeze([[-38,438,2.05],[87,467,1.47],[48,321,1.35]].map(([x,s,r])=>Object.freeze({x,s,r,y:Math.max(-.23,bed(x,s))})))
export function makeReefMarkerAtlas63(markers=reefVisualMarkers63(),b=REEF_MARKER_ATLAS63){
 const rgba=new Uint8Array(4*b.width*b.height),distance=new Float32Array(b.width*b.height);distance.fill(Infinity)
 const pack=d=>Math.min(255,Math.max(0,Math.round(255*(.5+.5*d/b.reach))))
 for(const m of markers){
  const i0=Math.max(0,Math.floor((m.x-b.reach-b.left)/b.step)), i1=Math.min(b.width-1,Math.floor((m.x+b.reach-b.left)/b.step))
  const j0=Math.max(0,Math.floor((m.s-b.reach-b.near)/b.step)), j1=Math.min(b.height-1,Math.floor((m.s+b.reach-b.near)/b.step))
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const x=m.x-(b.left+(i+.5)*b.step),s=m.s-(b.near+(j+.5)*b.step),dist=x*x+s*s,k=j*b.width+i
   if(dist>b.reach*b.reach||dist>=distance[k])continue
   distance[k]=dist
   rgba[4*k]=pack(x);rgba[4*k+1]=pack(s);rgba[4*k+2]=Math.round(m.base*510);rgba[4*k+3]=m.kind*64
  }
 }
 return rgba
}
