import {meshHeight} from './terrain-data.mjs'
import {V} from './routes.mjs'

// Visual B2 building site. Road, guardrail, boarding spline, sign and boats stay original.
export const lodge=Object.freeze({x:-8.2,y:V+.006,s:137.20,yaw:Math.PI+.183,scaleXZ:.882,scaleY:.704});
export const top=V;
const block=(x,s,w,d,low,high,colour)=>Object.freeze({x,s,w,d,low,high,colour});
const base=-1.7;
export const lodgeBase=Object.freeze([
 block(lodge.x,137.2,7.80,7.72,top-.36,top,0xa49e88),
 block(lodge.x,137.2,7.29,7.31,top-.79,top-.34,0x6b7166),
 block(lodge.x,133.88,6.92,.47,top-1.08,top-.70,0x707568),
 block(lodge.x,140.52,6.92,.47,top-1.08,top-.70,0x707568),
]);
export const lodgeFeet=Object.freeze([-10.96,-5.52].flatMap(x=>[134.20,137.20,140.20].map(s=>{
 const bed=meshHeight(x,s),foundation=Math.min(base,bed-.25);
 return {
  bed,foundation,
  pad:block(x,s,1.17,1.09,foundation,bed+.20,0x5c6056),
  shaft:block(x,s,.66,.72,bed+.10,top-.77,0x878474),
  sleeve:block(x,s,.695,.755,bed+.08,.15,0x50574e),
  padCap:block(x,s,1.03,1.01,top-.97,top-.70,0x6d6d5d)
 };
})))
export const lodgeBounds={minX:lodge.x-3.9,maxX:lodge.x+3.9,minS:133.34,maxS:141.06}
