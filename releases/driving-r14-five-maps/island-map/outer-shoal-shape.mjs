// Local dry-only ground shape. Collision, waves, and the R28 refraction field
// always keep their original surfaces; only this decorative mesh is displaced.
export const SHOAL=Object.freeze({x0:888,x1:953,z0:494,z1:537,xc:921,zc:515});
export const sat=x=>Math.max(0,Math.min(1,x));
export const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const fract=x=>x-Math.floor(x);
export function duneNoise(x,z,k=0){
 const hash=(i,j)=>fract(Math.sin(i*124.87+j*321.33+k*51.07)*41643.219);
 const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
 return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
}
export const shoalCell=(x,z)=>x>=SHOAL.x0&&x<SHOAL.x1&&z>=SHOAL.z0&&z<SHOAL.z1;
export const rim=(x,z)=>smooth(0,2.4,Math.min(x-SHOAL.x0,SHOAL.x1-x,z-SHOAL.z0,SHOAL.z1-z));
export function bermShape(x,z,base){
 const X=x-SHOAL.xc,Z=z-SHOAL.zc;
 const pocket=duneNoise(.137*X,.194*Z,2),weathered=duneNoise(.44*X,.57*Z,5);
 const curved=.16*X+.24*Z+1.18*duneNoise(.076*X,.143*Z,3);
 const fold=Math.sin(curved*1.54),broad=Math.exp(-((((X+6.)*.078)**2)+(((Z-1.)*.119)**2)));
 const dry=smooth(.075,.50,base)*rim(x,z);
 const hills=broad*(.41+.20*fold+.62*pocket)+.20*pocket+.08*weathered;
 const eroded=.125*(1.-smooth(.26,.49,pocket))+.07*(1.-weathered);
 const delta=dry*Math.max(-.10,Math.min(.88,hills-eroded));
 return {base,y:base+delta,delta,strata:pocket,fold,dry};
}
