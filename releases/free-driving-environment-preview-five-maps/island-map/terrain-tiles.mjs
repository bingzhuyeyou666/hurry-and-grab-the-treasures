/* Lossless tiles for the authored ravine. Positions, boundary samples, cell mask
 * and a-b-c/a-c-d triangle order are identical to the former row strips. Smaller
 * bounds only change Frustum visibility, never distance, quality or geometry. */
export function refinedTiles({heights,visualHeights=heights,spanX,spanZ,subdiv,originX,originZ,tileX=60,tileZ=48,onPoint,color}){
 const stride=spanX+1,out=[]
 let triangles=0,stored=0,tiles=0;
 for(let z0=0;z0<spanZ;z0+=tileZ)for(let x0=0;x0<spanX;x0+=tileX){
  const w=Math.min(tileX,spanX-x0),h=Math.min(tileZ,spanZ-z0),pitch=w+1;
  const vn=(w+1)*(h+1),values=new Float32Array(vn*3);
  const k=new Float32Array(vn);k.fill(1);
  const rgb=new Float32Array(vn*3),id=new Uint16Array(w*h*6),written=new Uint8Array(vn);let cursor=0;
  if(vn>=65536)throw RangeError('Terrain tile too large for 16-bit geometry')
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const local=i+j*pitch,a=(x0+i)+(z0+j)*stride,g=local*3;
   values[g]=originX+(x0+i)/subdiv;values[g+1]=visualHeights[a];values[g+2]=originZ+(z0+j)/subdiv;
   rgb[g]=color[0];rgb[g+1]=color[1];rgb[g+2]=color[2];
   // A small part of the existing kind channel marks exposed facets.
   if(visualHeights!==heights)k[local]=1+.18*Math.max(0,Math.min(1,(values[g+1]-heights[a]-.10)/.53));
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const a=i+j*pitch,b=a+1,c=b+pitch,d=a+pitch;
   const mask=(x0+i)+(z0+j)*stride;
   if(Math.max(heights[mask],heights[mask+1],heights[mask+stride+1],heights[mask+stride])<0)continue;
   id[cursor++]=a;id[cursor++]=b;id[cursor++]=c;id[cursor++]=a;id[cursor++]=c;id[cursor++]=d;
   written[a]=written[b]=written[c]=written[d]=1;
  }
  if(cursor===0)continue;
  if(onPoint)for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const n=i+j*pitch;
   if(written[n])onPoint(originX+(x0+i)/subdiv,heights[(x0+i)+(z0+j)*stride],originZ+(z0+j)/subdiv)
  }
  out.push({values,rgb,k,id:cursor===id.length?id:id.slice(0,cursor)});
  triangles+=cursor/3;stored+=vn;tiles++;
 }
 return {out,stats:{tiles,triangles,stored,before:triangles*3}};
}
