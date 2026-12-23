/** Deterministic offline proof. Same original terrain and exact arc/width are inputs. */
import {buildSync} from 'esbuild';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve('.');
const D=mkdtempSync(join(tmpdir(),'hf-r52-road-audit.'));
const mod=join(D,'audited.mjs');
buildSync({
 stdin:{contents:"export {terrain} from './island-map/land.js';export {roads} from './island-map/routes.js';export {halfRoadWidth} from './island-map/mission/course.mjs';export {coastDistrictSites} from './island-map/mission/urban/hf-coastal-district.mjs';export {layoutDoorwayCourts52,COURTS52} from './island-map/mission/urban/hf-doorway-courts-r52.mjs';",resolveDir:root},
 bundle:true,platform:'node',format:'esm',loader:{'.glb':'base64','.jpg':'dataurl','.png':'dataurl','.glsl':'text'},
 define:{__RELAY_REFERENCE_STARTUP__:'false'},outfile:mod
});
const {terrain,roads,halfRoadWidth,coastDistrictSites,layoutDoorwayCourts52,COURTS52}=await import(pathToFileURL(mod));
function surface(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
 return terrain(i,j)*(1-Math.max(u,v))+terrain(i+1,j+1)*Math.min(u,v)+(u>v?terrain(i+1,j)*(u-v):terrain(i,j+1)*(v-u));
}
const o=layoutDoorwayCourts52(roads,halfRoadWidth,surface,coastDistrictSites()),G={testedSamples:0,max:-9,min:9,road:9,foundWrongHeight:0};
for(const a of o.triangles)for(let i=0;i<=4;i++)for(let j=0;j<=4-i;j++){
 const u=i/4,v=j/4,b=a.map(x=>x.v),p=[0,1,2].map(k=>b[0][k]*(1-u-v)+b[1][k]*u+b[2][k]*v);
 const base=surface(p[0],p[2]),d=p[1]-base;
 if(d<.010||d>.147)G.foundWrongHeight++;
 G.max=Math.max(G.max,d);G.min=Math.min(G.min,d);G.testedSamples++;
 G.road=Math.min(G.road,o.trace(p[0],p[2],null,7).clear);
}
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const inside=(a,b,c,p)=>(cross(a,b,p)>=0&&cross(b,c,p)>=0&&cross(c,a,p)>=0)||(cross(a,b,p)<=0&&cross(b,c,p)<=0&&cross(c,a,p)<=0);
const pair=(p,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],q=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(a[0]+q*dx-p[0],a[1]+q*dz-p[1]);
};
function segment(a,b,c,d){
 if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return 0;
 return Math.min(pair(a,c,d),pair(b,c,d),pair(c,a,b),pair(d,a,b));
}
const edges=Object.entries(roads).flatMap(([key,{points,len}])=>points.slice(1).map((v,i)=>{
 const u=points[i],x=[u.x,v.x],z=[u.z,v.z],N=points.length-1;
 return {a:[u.x,u.z],b:[v.x,v.z],x0:Math.min(...x),x1:Math.max(...x),z0:Math.min(...z),z1:Math.max(...z),
  max:Math.max(...[i,i+.25,i+.50,i+.75,i+1].map(s=>halfRoadWidth(key,s*len/N)))};
}));
let gap=8,insideRoad=0,pairs=0;
for(const mesh of o.triangles){
 const [a,b,c]=mesh.map(({v})=>[v[0],v[2]]),ex=[a[0],b[0],c[0]],ez=[a[1],b[1],c[1]];
 for(const C of edges) {
  if(C.x1+2.2<Math.min(...ex)||C.x0-2.2>Math.max(...ex)||C.z1+2.2<Math.min(...ez)||C.z0-2.2>Math.max(...ez))continue;
  let d=0;if(!inside(a,b,c,C.a)&&!inside(a,b,c,C.b))d=Math.min(segment(a,b,C.a,C.b),segment(b,c,C.a,C.b),segment(c,a,C.a,C.b));
  const actual=d-C.max;if(actual<0)insideRoad++;gap=Math.min(gap,actual);pairs++;
 }
}
const site={scope:COURTS52,actual:o.stats,fit:G};
const analytic={faces:o.triangles.length,nearRoadEdgePairs:pairs,geometricClearance:gap,crossesProtectedRoad:insideRoad,
 proof:'Continuous minimum 2D distance to every nearby segment and worst sampled real edge width.'};
for(const [j,s] of [[2,site],[3,analytic]])if(process.argv[j])writeFileSync(process.argv[j],JSON.stringify(s,null,2)+'\n');
if(G.foundWrongHeight||insideRoad||gap<.105)throw Error('R52 terrain or road proof failed');
console.log(JSON.stringify({site,analytic},null,2));
