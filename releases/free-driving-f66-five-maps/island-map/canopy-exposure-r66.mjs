// Leaf illumination metadata only. The original positions, branch triangles,
// cutout alpha and actual shadow geometry are never edited.
const sat=t=>Math.max(0,Math.min(1,t));
const unit=t=>Math.round(sat(t)*255);
const smooth=t=>{const v=sat(t);return v*v*(3-2*v)};
export const CANOPY_66=Object.freeze({rings:26,outerX:[334,466],outerZ:[200,287]});
export function canopyEnvelope66(pos,isLeaf){
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,zmin=Infinity,zmax=-Infinity,count=0;
 for(let i=0;i<pos.count;i++)if(isLeaf(i)){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);zmin=Math.min(zmin,z);zmax=Math.max(zmax,z);count++;
 }
 const bytes=new Uint8Array(pos.count*4);
 if(!count)return bytes;
 const cx=(xmin+xmax)/2,cz=(zmin+zmax)/2,w=Math.max(.01,(xmax-xmin)*.5),h=Math.max(.02,ymax-ymin),d=Math.max(.01,(zmax-zmin)*.5);
 const R=CANOPY_66.rings-1,rr=new Float32Array(R+1);
 const measures=i=>{const xx=(pos.getX(i)-cx)/w,zz=(pos.getZ(i)-cz)/d,yy=sat((pos.getY(i)-ymin)/h);return [xx,yy,zz,Math.hypot(xx,zz)]};
 for(let i=0;i<pos.count;i++)if(isLeaf(i)){
  const [x,y,z,r]=measures(i),j=Math.round(y*R);
  for(const a of [-1,0,1]){const slot=Math.max(0,Math.min(R,j+a));rr[slot]=Math.max(rr[slot],r*(a===0?1:.96));}
 }
 for(let i=0;i<pos.count;i++)if(isLeaf(i)){
  const [x,y,z,r]=measures(i),j=y*R,j0=Math.floor(j),u=j-j0;
  const span=rr[j0]*(1-u)+rr[Math.min(R,j0+1)]*u;
  const edge=smooth((r/Math.max(.13,span)-.24)/.66);
  const tip=smooth((y-.72)/.245);
  const interior=(1-edge)*(.63+.37*(1-y));
  const thickness=sat(.194+.638*interior-.092*tip);
  const nx=x*.82,nz=z*.82,ny=.36+.58*(2*y-1);
  const n=Math.max(.0001,Math.hypot(nx,ny,nz));
  bytes.set([unit(.5+.5*nx/n),unit(.5+.5*ny/n),unit(.5+.5*nz/n),unit(thickness)],4*i);
 }
 return bytes;
}
