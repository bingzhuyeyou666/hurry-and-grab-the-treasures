// Original periodic derivative/grain atlas. CPU-generated once per scene; no network or asset download.
import * as T from 'three'
const size=128,fract=x=>x-Math.floor(x),blend=(a,b,t)=>a+(b-a)*t;
const mod=(x,n)=>(x%n+n)%n;
function corner(x,y,period,seed){
 let h=Math.imul(mod(x,period)+Math.imul(seed,41),0x51d7348d)^Math.imul(mod(y,period)+Math.imul(seed,29),0xa17bb2b9);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(u,v,period,seed){
 const ax=u*period,ay=v*period,x=Math.floor(ax),y=Math.floor(ay);
 let tx=fract(ax),ty=fract(ay);tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty);
 return blend(blend(corner(x,y,period,seed),corner(x+1,y,period,seed),tx),
   blend(corner(x,y+1,period,seed),corner(x+1,y+1,period,seed),tx),ty);
}
export function grainBytes(){
 const h=(u,v)=>.63*noise(u,v,9,1)+.25*noise(u,v,17,5)+.12*noise(u,v,29,11);
 const encode=x=>Math.round(255*Math.min(1,Math.max(0,x)));
 const bytes=new Uint8Array(size*size*4),r=.51/size;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const a=(i+.5)/size,b=(j+.5)/size,k=(i+j*size)*4;
  bytes[k]=encode(.5+(h(a+r,b)-h(a-r,b))*5.2);
  bytes[k+1]=encode(.5+(h(a,b+r)-h(a,b-r))*5.2);
  bytes[k+2]=encode(.60*noise(a,b,5,12)+.40*noise(a,b,13,15));
  bytes[k+3]=encode(.64*noise(a,b,8,21)+.36*noise(a,b,23,25));
 }
 return bytes;
}
export function surfaceGrain(){
 const tex=new T.DataTexture(grainBytes(),size,size,T.RGBAFormat,T.UnsignedByteType);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;
 return tex;
}
