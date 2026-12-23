import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

// Original density sculpture for the existing coastal route; coordinates
// are in game space, not mapped from the private reference or another game.
const min=[94,24,155], max=[1490,205,877], size=[108,57,87];
const lobes=[
 // Headland-side long bank with slanted rising shoulders.
 [387,57,364,107,23,53,.91],[437,66,361,121,27,66,.96],[515,64,327,108,26,63,.65],
 [499,88,369,111,43,53,.93],[483,110,352,65,43,41,.82],[559,98,322,78,42,48,.81],
 [568,112,308,54,49,35,.77],[626,78,262,114,24,70,.72],[638,99,260,64,33,46,.59],
 [471,116,359,43,52,28,.78],[539,132,337,34,37,34,.60],[585,132,290,36,49,31,.73],
 [460,49,409,115,15,60,.50],[549,57,415,108,17,43,.56],
 // Separate channel and a distinct seaward cloud group.
 [708,83,618,109,29,76,.87],[773,95,640,143,36,83,.94],[807,124,648,86,52,70,.97],
 [858,149,680,57,39,53,.83],[897,98,682,104,33,86,.87],[969,137,700,78,39,65,.58],
 [923,170,659,56,27,47,.62],[933,98,545,85,30,67,.62],[988,115,522,83,38,57,.75],
 [792,151,672,53,49,43,.92],[845,167,704,40,42,32,.73],[916,146,708,56,45,41,.83],
 // A broken far tier that never becomes a full-width white wall.
 [1035,112,263,155,40,68,.76],[1124,137,263,85,55,55,.89],[1193,144,322,90,48,72,.72],
 [1236,104,325,115,34,81,.74],[1333,124,428,94,36,55,.64],[1371,111,572,79,39,68,.69],
];
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const hash=(i,j,k)=>{let t=Math.imul(i,19990303)^Math.imul(j,8085113)^Math.imul(k,7909721);t=Math.imul(t^t>>>15,0x4ab32b11);return ((t^t>>>15)>>>0)/4294967295};
const lerp=(a,b,t)=>a+(b-a)*t;
function val(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),a=ease(x-i),b=ease(y-j),c=ease(z-k);
 const slice=h=>lerp(lerp(hash(i,j,h),hash(i+1,j,h),a),lerp(hash(i,j+1,h),hash(i+1,j+1,h),a),b);
 return lerp(slice(k),slice(k+1),c);
}
function density(x,y,z){
 let smooth=0;
 for(const [a,b,c,rx,ry,rz,amp] of lobes){
  const yy=(y-b)/ry;
  if(Math.abs(yy)>1)continue;
  const xx=(x-a-yy*rx*.21)/rx,zz=(z-c+yy*rz*.17)/rz;
  const v=(xx*xx+zz*zz+yy*yy);
  if(v>=1.)continue;
  const w=ease((1.-v)*1.15)*amp;
  smooth=1.-(1.-smooth)*(1.-w);
 }
 if(smooth<.015)return 0;
 const broad=val(x*.021-.19,y*.037+.13,z*.023+.49);
 const detail=val(x*.054+1.1,y*.078+.79,z*.058+.43);
 const floor=ease((y-29.)/35.);
 const fine=val(x*.079+8.71,y*.122-.24,z*.083+14.3);
 const breaks=.72*(broad-.52)+.33*(detail-.51)+.13*(fine-.50);
 const thickness=ease((smooth+breaks-.15)/.62);
 return Math.min(1.,thickness*floor*.97);
}
const n=size.reduce((a,b)=>a*b,1),data=new Uint8Array(n);
let m=0,count=0;
for(let k=0;k<size[2];k++)for(let j=0;j<size[1];j++)for(let i=0;i<size[0];i++){
 const [x,y,z]=[i,j,k].map((u,a)=>min[a]+(max[a]-min[a])*(u+.5)/size[a]);
 const border=(i<2||j<2||k<2||i>=size[0]-2||j>=size[1]-2||k>=size[2]-2);
 const alpha=border?0:Math.round(density(x,y,z)*255);
 data[m++]=alpha;if(alpha)count++;
}
const rle=[];
for(let i=0;i<n;){
 if(!data[i]){
  let m=i+1;while(m<n&&m-i<127&&!data[m])m++;
  rle.push(128|m-i);i=m;
 }else{
  let m=i+1;while(m<n&&m-i<127&&data[m])m++;
  rle.push(m-i,...data.subarray(i,m));i=m;
 }
}
// Conservatively bound occupied 3D bricks. One whole texel of padding
// on all axes also covers a texel's linear filtering footprint.
const blocks=[];
for(let bz=0;bz<3;bz++)for(let bx=0;bx<4;bx++){
 const ax=Math.floor(bx*size[0]/4),ex=Math.floor((bx+1)*size[0]/4);
 const az=Math.floor(bz*size[2]/3),ez=Math.floor((bz+1)*size[2]/3);
 let lo=[Infinity,Infinity,Infinity],hi=[-1,-1,-1];
 for(let zz=az;zz<ez;zz++)for(let yy=0;yy<size[1];yy++)for(let xx=ax;xx<ex;xx++){
  if(!data[(zz*size[1]+yy)*size[0]+xx])continue;
  const v=[xx,yy,zz];lo=lo.map((x,i)=>Math.min(x,v[i]));hi=hi.map((x,i)=>Math.max(x,v[i]));
 }
 if(hi[0]<0)continue;
 const coord=(x,i)=>min[i]+(max[i]-min[i])*Math.max(0,Math.min(size[i],x))/size[i];
 blocks.push([lo.map((x,i)=>coord(x-1,i)),hi.map((x,i)=>coord(x+2,i))]);
}
const compressed=Buffer.from(rle).toString('base64');
const dst=resolve(process.argv[2]||'island-map/mission/relief/coastal-cloud-r61.generated.mjs');
writeFileSync(dst,'// Original authored coastal volume; reproducible via tools/r61-cloud/bake.mjs.\n'+
  'export const coastCloudSpec='+JSON.stringify({min,max,size,blocks})+';\n'+
  'export const coastCloudRle='+JSON.stringify(compressed)+';\n');
console.log(JSON.stringify({bounds:[min,max],grid:size,blocks:blocks.length,voxels:n,filled:count,stored:rle.length,base64Bytes:compressed.length}));
