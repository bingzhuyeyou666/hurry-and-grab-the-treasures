import {AIR_STATES} from './weather-atlas.mjs';

export const CONTACT66=Object.freeze({x0:334,x1:456,z0:207,z1:282,nx:224,nz:148});
const sat=u=>Math.max(0,Math.min(1,u)),gate=u=>{u=sat(u);return u*u*(3-2*u);};
const SLOPE=Math.hypot(.79,.66),dx=-.79/SLOPE,dz=.66/SLOPE;
export function buildCanopyContact66(crowns,ground,protectedAt){
 const {x0,x1,z0,z1,nx,nz}=CONTACT66,tex=new Uint8Array(nx*nz*4),sx=(x1-x0)/nx,sz=(z1-z0)/nz;
 const valid=new Uint8Array(nx*nz);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=x0+(i+.5)*sx,z=z0+(j+.5)*sz,h=ground(x,z);
  if(h>2.02&&h<25&&!protectedAt(x,z))valid[j*nx+i]=1;
 }
 function stamp(x,z,a,b,cs,sn,power,channel){
  const minx=Math.max(0,Math.floor((x-x0-Math.max(a,b))/sx)),maxx=Math.min(nx-1,Math.ceil((x-x0+Math.max(a,b))/sx));
  const minz=Math.max(0,Math.floor((z-z0-Math.max(a,b))/sz)),maxz=Math.min(nz-1,Math.ceil((z-z0+Math.max(a,b))/sz));
  for(let j=minz;j<=maxz;j++)for(let i=minx;i<=maxx;i++){
   const q=j*nx+i;if(!valid[q])continue;
   const xx=x0+(i+.5)*sx-x,zz=z0+(j+.5)*sz-z;
   const u=(xx*cs+zz*sn)/a,v=(zz*cs-xx*sn)/b;
   const r=Math.hypot(u,v);
   const sample=power*(1-gate((r-.19)/.79));
   if(sample<=0)continue;
   const idx=q*4+channel,old=tex[idx]/255;
   tex[idx]=Math.round(255*Math.min(.86,1-(1-old)*(1-sample)));
  }
 }
 let roots=0;
 for(const row of crowns){
  const {x,z,xlo,xhi,hlo,hhi,zlo,zhi,needle}=row;
  if(x<x0+.4||x>x1-.4||z<z0+.4||z>z1-.4||protectedAt(x,z))continue;
  const h=hhi-hlo,r=Math.max(.27,Math.min(1.65,.27*((xhi-xlo)+(zhi-zlo))));
  if(h<.62||h>4.8)continue;
  const taper=gate((x-x0)/4)*gate((x1-x)/6)*gate((z-z0)/6)*gate((z1-z)/6);
  if(taper<.01)continue;
  roots++;
  const worldX=(x+xhi+xlo+x)*.25,worldZ=(z+zhi+zlo+z)*.25;
  stamp(worldX,worldZ,r*1.28+.19,r*1.04+.12,1,0,(needle?.41:.49)*taper,0);
  stamp(x,z,r*.60+.12,r*.51+.14,1,0,(needle?.36:.29)*taper,0);
  for(const [i,weather] of [[1,0],[2,1]]){
   const scale=SLOPE/AIR_STATES[weather][4];
   const m=hlo+h*(needle?.62:.73);
   let reach=Math.max(0,Math.min(9.7,(m-ground(worldX,worldZ))*scale));
   for(let k=0;k<2;k++){
    const estimate=Math.max(0,Math.min(9.7,(m-ground(worldX+dx*reach,worldZ+dz*reach))*scale));
    reach=(reach+estimate)*.5;
   }
   if(reach<.13)continue;
   const a=r*(1.15+.088*reach)+.24,b=r*(needle?.77:.94)+.16;
   const strength=(needle?.47:.61)*(1-.23*reach/9.7)*taper;
   stamp(worldX+dx*reach,worldZ+dz*reach,a,b,dx,dz,strength,i);
  }
 }
 let addressed=0,validReceiver=0;
 for(let i=0;i<valid.length;i++){if(valid[i])validReceiver++;if(tex[4*i]||tex[4*i+1]||tex[4*i+2]){addressed++;tex[4*i+3]=255;}}
 return {bytes:tex,stats:{roots,addressed,validReceiver}};
}
