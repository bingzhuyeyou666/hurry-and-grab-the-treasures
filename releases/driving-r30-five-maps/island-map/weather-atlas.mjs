// Local art, no fetched imagery. Each channel is tileable; independent seed
// offsets keep the two cloud decks from appearing as duplicated decals.
const mix=(a,b,t)=>a+(b-a)*t;
const fade=t=>t*t*(3-2*t);
export const AIR_STATES=Object.freeze([
 // zenith, horizon, inscattered terrain, sun, sun height and cloud coverage
 ['387bb5','bacfdb','adcadb','fff0cf',.68,.485],
 ['365b8e','bcaeaa','acb0bd','ffc48b',.145,.510],
 ['71899e','cedbdd','c3d5da','e9edf1',.51,.405],
 ['374d63','9babb8','a2b3bf','c5cdd4',.53,.365],
 ['617fa1','c8d7e3','c9d8e3','e4ecf5',.55,.433]
].map(Object.freeze));
export function cloudAtlas(size=256){
 const out=new Uint8Array(size*size*4);
 function hash(x,y,seed){
  let v=Math.imul(x+41,1376312589)^Math.imul(y+71,1269916969)^Math.imul(seed,15731);
  v=Math.imul(v^(v>>>15),0x45d9f3b); v=Math.imul(v^(v>>>16),0x45d9f3b);
  return ((v^(v>>>16))>>>0)/4294967295;
 }
 const n=(x,y,w,seed)=>{
  const U=x*w,V=y*w,i=Math.floor(U),j=Math.floor(V),s=fade(U-i),t=fade(V-j);
  const f=(a,b)=>hash((a%w+w)%w,(b%w+w)%w,seed);
  return mix(mix(f(i,j),f(i+1,j),s),mix(f(i,j+1),f(i+1,j+1),s),t);
 };
 const oct=(x,y,m,seed)=>.50*n(x,y,m,seed)+.26*n(x,y,m*2,seed+5)+.14*n(x,y,m*4,seed+11)+.07*n(x,y,m*8,seed+19)+.03*n(x,y,m*16,seed+29);
 const quant=x=>Math.round(Math.min(1,Math.max(0,x))*255)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=(i+.5)/size,y=(j+.5)/size;
  const u=x+(n(x,y,5,64)-.5)*.125,v=y+(n(x,y,5,129)-.5)*.125;
  const mass=oct(u,v,5,37),streak=oct(x+.063,y,4,90),detail=.60*n(u,v,22,17)+.40*n(u,v,49,23);
  const cell=.72*mass+.28*n(u,v,8,93);
  const q=4*(i+j*size);
  out[q]=quant((cell-.5)*1.26+.51);
  out[q+1]=quant(streak*.74+oct(x,y,7,31)*.26);
  out[q+2]=quant(detail);out[q+3]=255;
 }
 return out
}
