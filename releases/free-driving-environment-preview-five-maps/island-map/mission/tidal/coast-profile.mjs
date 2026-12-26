// Shared original bank coordinates, not a new collision wall.
// The visible triangular bank's inner edge is the piecewise-linear row edge.
export const clamp=x=>Math.max(0,Math.min(1,x))
export const ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,x)=>a+(b-a)*x
export const hash=(i,j)=>{const x=Math.sin(i*124.91+j*978.12+35.9)*43758.5453;return x-Math.floor(x)}
export function noise(u,v){
 const x=Math.floor(u),z=Math.floor(v),a=ease(u-x),b=ease(v-z);
 return mix(mix(hash(x,z),hash(x+1,z),a),mix(hash(x,z+1),hash(x+1,z+1),a),b)
}
export function height(u,v){
 const n=noise(u*.023,v*.025),d=noise(u*.069,v*.063),d2=noise(u*.171,v*.161),d3=noise(u*.33,v*.38);
 const peaks=22+29*n+5*d+12*d2+2*d3+13*Math.sin(v*.061)+13*Math.sin(v*.012);
 const rill=ease((noise(v*.052+u*.019,v*.037-u*.064)-.60)/.25)*ease((u-14)/37)*ease((181-u)/65);
 const terrace=ease((d-.46)/.47)*ease((u-21)/28)*ease((187-u)/31);
 return Math.max(-12,peaks*ease((u-3+9*d+4*n)/81)*ease((210-u)/98)-3.9+1.35*d3-7.2*rill-2.9*terrace)
}
export function bankStart(side,s){
 return (side>0?111:81)+26*noise(12+side,s*.012)+5*noise(4+side,s*.051)+11*Math.sin(s*.031+side*4)
}
export const COAST_ROWS=370;
export const coastStation=row=>row*2.6-245;
export function renderedBankEdge(side,s){
 // Match the actual Float32BufferAttribute vertices on the original
 // inner edge, including their row spacing; not a clearance allowance.
 const station=i=>Math.fround(coastStation(i));
 if(s<station(0)||s>station(COAST_ROWS))return Infinity;
 let lo=0,hi=COAST_ROWS;
 while(hi-lo>1){const k=(lo+hi)>>1;if(s<station(k))hi=k;else lo=k;}
 const a=station(lo),b=station(hi),u=(s-a)/(b-a);
 const x0=Math.fround(bankStart(side,coastStation(lo))),x1=Math.fround(bankStart(side,coastStation(hi)));
 return x0+(x1-x0)*u;
}
