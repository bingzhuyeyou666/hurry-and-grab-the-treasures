import {meshHeight} from './terrain-data.mjs';

export const BANK_OPTICS_R64=Object.freeze({samples:113,first:100,last:604,crestReach:34});
const byte=(u,max)=>Math.max(0,Math.min(255,Math.round(255*u/max)));

// Survey unchanged triangulated terrain, not steering/sea collision or an authored reflection stripe.
// RGBA is the left/right profile: crest X magnitude and crest height.
export function packFjordBankOptics(sample=meshHeight){
 const {samples,first,last,crestReach}=BANK_OPTICS_R64,bytes=new Uint8Array(samples*4);
 for(let j=0;j<samples;j++){
  const s=first+(last-first)*j/(samples-1);
  let k=j*4;
  for(const side of [-1,1]){
   let bank=33;
   while(bank<149&&sample(side*bank,s)<.25)bank+=1;
   let crestX=bank+11,crestY=0,best=0;
   for(let x=bank+8;x<=bank+crestReach;x+=2){
    const h=Math.max(0,sample(side*x,s)),metric=h/(x-bank+16);
    if(metric>best){best=metric;crestX=x;crestY=h;}
   }
   bytes[k++]=byte(crestX,192);bytes[k++]=byte(crestY,104);
  }
 }
 return bytes;
}
