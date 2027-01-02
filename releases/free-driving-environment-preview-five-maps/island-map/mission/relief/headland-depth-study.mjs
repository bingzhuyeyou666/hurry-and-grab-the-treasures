import {cinematicOutput,PACKED_TERRAIN_GLSL} from '../../render/cinematic.mjs';
import * as T from 'three';
import valley from '../../assets/valley.json';
import {embeddedBytes} from '../../embedded-assets.mjs';
import {sampleHorizon} from './coastal-horizon-r39.mjs';
import {atmosphereSharedGLSL} from '../../weather.js';

const NX=52, NZ=63, BASE_X=1126, BASE_Z=-255, DX=492/(NX-1), DZ=1180/(NZ-1);
const range={i0:2,i1:28,j0:29,j1:50};
export const area=Object.freeze({
 x0:BASE_X+range.i0*DX,x1:BASE_X+range.i1*DX,z0:BASE_Z+range.j0*DZ,z1:BASE_Z+range.j1*DZ
});
const mix=(a,b,u)=>a+(b-a)*u;
const sat=n=>Math.max(0,Math.min(n,1));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const fract=n=>n-Math.floor(n);
const hash=(x,z,i=2)=>fract(Math.sin(x*93.213+z*218.113+i*63.25)*43537.63);
function relief(grid,x,z){
 const u=sat(x),v=sat(z),X=u*(grid.w-1.00001),Z=v*(grid.h-1.00001);
 const i=Math.floor(X),j=Math.floor(Z),s=X-i,t=Z-j,k=i+j*grid.w,w=grid.w,n=grid.n;
 return mix(mix(n[k],n[k+1],s),mix(n[k+w],n[k+w+1],s),t)/255;
}
export function createHeadlandSample(old,grid){
 const val=(k,i,j)=>k===0?old.position[(i+j*NX)*3+1]:old.band[(i+j*NX)*2+k-1];
 const sample=(x,z,k=0)=>{
  const U=Math.max(0,Math.min(NX-1.000001,(x-BASE_X)/DX)), V=Math.max(0,Math.min(NZ-1.000001,(z-BASE_Z)/DZ)),
   i=Math.floor(U),j=Math.floor(V),u=U-i,v=V-j;
  const a=val(k,i,j),b=val(k,i+1,j),c=val(k,i,j+1),d=val(k,i+1,j+1);
  // Original R39 uses cross-axis diagonal, not bilinear ground.
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
 };
 function terrain(x,z){
  const oldY=sample(x,z),distance=Math.min(x-area.x0,area.x1-x,z-area.z0,area.z1-z);
  // The actual sea world ends at x=1149 and the actual air world
  // at x=1068. Keep all new relief/vegetation beyond both, and taper
  // high land away from any triangulated near-zero edge.
  const look=smooth(0,35,distance)*smooth(1.1,12.8,oldY)*smooth(1150,1166,x);
  if(look<=0)return {y:oldY,oldY,support:0,look:0,gully:0,forest:0,erosion:0};
  let protectedY=oldY;
  for(const xx of [-DX*.40,0,DX*.40])for(const zz of [-DZ*.40,0,DZ*.40])protectedY=Math.min(protectedY,sample(x+xx,z+zz));
  const support=smooth(0,49,distance)*smooth(9,26,protectedY)*smooth(1150,1166,x);

  const u=(x-area.x0)/(area.x1-area.x0),v=(z-area.z0)/(area.z1-area.z0);
  const U=.08+.79*u+.062*v,V=.196+.74*v-.081*u;
  const h=relief(grid,U,V),a=relief(grid,U-.087,V),b=relief(grid,U+.087,V),
   c=relief(grid,U,V-.105),e=relief(grid,U,V+.105);
  const mid=(a+b+c+e)/4,detail=h-mid;
  // Data drives coherent uphill/downhill relief, not high-frequency grain.
  const existing=sampleHorizon(grid,x,z)[0],curved=2.0*detail,
   raw=(existing-oldY)*.86+49*detail+11*(h-.52);
  const delta=Math.max(-12,Math.min(17,raw))*support;
  const y=oldY+delta,gully=1-smooth(-.24,.060,curved),erosion=smooth(-.025,.25,curved);
  const forest=smooth(.088,.50,gully+.14*(1-h))*smooth(12,31,y);
  return {y,oldY,support,look,gully,forest,erosion};
 }
 return {terrain,sample};
}
export function buildHeadlandGeometry(old,grid){
 const shape=createHeadlandSample(old,grid),{terrain,sample}=shape,position=[],baseHeights=[],band=[],normal=[],variety=[],index=[];
 const stats={bounds:area,originalTriangles:old.index.length/3,wetSamples:0,wetChanged:0,shoreMax:0,changed:0,maxRise:0,maxCut:0,farEdgesMax:0,minChangedX:Infinity,maxSeaCrossDelta:0,seaCrossChecked:0};
 function vertex(x,z){
  const u=terrain(x,z),oldY=u.oldY;
  const difference=Math.abs(u.y-oldY);
  if(oldY<=0){stats.wetSamples++;if(difference>1e-7)stats.wetChanged++}
  if(oldY<=9)stats.shoreMax=Math.max(stats.shoreMax,difference);
  if(difference>.005){
   stats.changed++;stats.minChangedX=Math.min(stats.minChangedX,x);stats.maxRise=Math.max(stats.maxRise,u.y-oldY);stats.maxCut=Math.min(stats.maxCut,u.y-oldY);
  }
  if(x<=area.x0||x>=area.x1||z<=area.z0||z>=area.z1)stats.farEdgesMax=Math.max(stats.farEdgesMax,difference);
  const n=position.length/3;
  position.push(x,u.y,z);baseHeights.push(oldY);
  band.push(sample(x,z,1),sample(x,z,2));
  const x1=terrain(x+1.62,z),x0=terrain(x-1.62,z),z1=terrain(x,z+1.62),z0=terrain(x,z-1.62);
  const visualNormal=(v,X,Z)=>mix(sampleHorizon(grid,X,Z)[0],v.y,v.support);
  const dx=visualNormal(x1,x+1.62,z)-visualNormal(x0,x-1.62,z),
   dz=visualNormal(z1,x,z+1.62)-visualNormal(z0,x,z-1.62),
   inv=1/Math.hypot(dx,3.24,dz);
  normal.push(-dx*inv,3.24*inv,-dz*inv);
  variety.push(u.look,u.gully,u.forest,u.erosion);
  return n;
 }
 for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++){
  const sub=i>=range.i0&&i<range.i1&&j>=range.j0&&j<range.j1?3:1,W=sub+1,first=position.length/3;
  for(let v=0;v<=sub;v++)for(let u=0;u<=sub;u++){
   vertex(BASE_X+(i+u/sub)*DX,BASE_Z+(j+v/sub)*DZ);
   if(u&&v){
    const a=first+v*W+u;index.push(a-W-1,a-1,a-W,a-W,a-1,a);
   }
  }
 }
 for(let j=0;j<index.length;j+=3){
  const tri=[index[j],index[j+1],index[j+2]];
  for(let k=0;k<3;k++){
   const i=tri[k],l=tri[(k+1)%3],a=baseHeights[i],b=baseHeights[l];
   if((a<=0&&b>0)||(b<=0&&a>0)){
    const u=-a/(b-a);
    stats.seaCrossChecked++;
    stats.maxSeaCrossDelta=Math.max(stats.maxSeaCrossDelta,Math.abs(mix(position[i*3+1],position[l*3+1],u)));
   }
  }
 }
 const geo=new T.BufferGeometry();
 for(const [k,v,n] of [['position',position,3],['shoreBand',band,2],['ridgeNormal',normal,3],['ridgeLayers',variety,4]])geo.setAttribute(k,new T.Float32BufferAttribute(v,n));
 geo.setIndex(index);geo.computeBoundingSphere();
 return {geo,shape,stats:{...stats,triangles:index.length/3,vertices:position.length/3}};
}
const crownVertex=`
 varying vec3 p,N;varying float fill;
 void main(){
  vec4 wp=instanceMatrix*vec4(position,1.);
  p=(modelMatrix*wp).xyz;
  N=normalize(mat3(modelMatrix*instanceMatrix)*normal);
  fill=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
const crownFragment=atmosphereSharedGLSL+`
 varying vec3 N;varying float fill;
 void main(){
  vec3 normal=normalize(N);float d=distance(cameraPosition,p);
  float daylight=max(dot(normal,normalize(light)),0.);
  vec3 deep=vec3(.111,.180,.146),lit=vec3(.344,.428,.267);
  vec3 fol=mix(deep,lit,(.23+.59*daylight)*(.66+.34*fill));
  fol*=mix(vec3(1.),vec3(1.1,.93,.78),evening)*(1.-.15*rain);
  vec3 haze=airColor(normalize(p-cameraPosition),.46*p.y+.54*cameraPosition.y);
  gl_FragColor=vec4(mix(fol,haze,airAmount(p,d)),1.);
 }`;
function scanEnvelope(){
 const row=valley.meshes.island_tree_02[0];
 const donor=row.find(p=>p[0].includes('leaves'));
 if(!donor)throw Error('Source Island Tree 02 leaf mesh unavailable');
 const input=new Float32Array(embeddedBytes(donor[1]));
 const box=new T.Box3(),q=new T.Vector3();
 for(let i=0;i<input.length;i+=8)box.expandByPoint(q.set(input[i],input[i+1],input[i+2]));
 const m=box.getCenter(new T.Vector3()),span=box.getSize(new T.Vector3()),y=box.min.y;
 const levels=[.29,.45,.62,.79,.90],seg=9,bins=levels.map(()=>Array.from({length:seg},()=>[]));
 for(let i=0;i<input.length;i+=8){
  const x=(input[i]-m.x)/span.y,z=(input[i+2]-m.z)/span.y,H=(input[i+1]-y)/span.y;
  const angle=(Math.atan2(z,x)+Math.PI*2)%(Math.PI*2),a=Math.min(seg-1,Math.floor(angle*seg/(Math.PI*2)));
  for(const [j,h] of levels.entries())if(Math.abs(H-h)<.17)bins[j][a].push(Math.hypot(x,z));
 }
 const positions=[],ix=[];
 for(const [j,h] of levels.entries())for(let a=0;a<seg;a++){
  const bin=bins[j][a].sort((a,b)=>a-b),t=(a+.5)*2*Math.PI/seg;
  const rad=bin[Math.floor(bin.length*.84)]??(.19-(j/levels.length)*.11);
  positions.push(Math.cos(t)*rad,.33+h*.64,Math.sin(t)*rad);
  if(j){const v=j*seg+a,n=j*seg+(a+1)%seg;ix.push(v-seg,v,n-seg,n-seg,v,n);}
 }
 const top=positions.length/3;positions.push(.014,1,-.010);
 for(let a=0;a<seg;a++)ix.push(top-seg+a,top,top-seg+(a+1)%seg);
 const base=positions.length/3;
 for(let a=0;a<5;a++){
  const t=a*2*Math.PI/5;positions.push(.029*Math.cos(t),-.13,.029*Math.sin(t));
 }
 positions.push(0,.57,0);
 for(let a=0;a<5;a++)ix.push(base+a,base+5,base+(a+1)%5);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(ix);g.computeVertexNormals();
 return {geometry:g,scanLeaves:input.length/8,meshTriangles:ix.length/3};
}
export function canopyForHeadland(host,shape){
 const {geometry,scanLeaves,meshTriangles}=scanEnvelope(),{terrain}=shape,trees=[];
 for(let j=0;j<30;j++)for(let i=0;i<34;i++){
  const x=mix(area.x0,area.x1,(i+.16+.68*hash(i,j,4))/34),z=mix(area.z0,area.z1,(j+.16+.68*hash(i,j,9))/30),u=terrain(x,z);
  if(u.y<16||u.support<.23||u.forest<.28)continue;
  const sx=(terrain(x+1.5,z).y-terrain(x-1.5,z).y)/3,
   sz=(terrain(x,z+1.5).y-terrain(x,z-1.5).y)/3;
  const slope=Math.hypot(sx,sz);
  if(slope>1.10||hash(i,j,13)>.19+u.forest*.81)continue;
  const k=1.56+2.64*hash(i,j,12);
  trees.push({x,y:u.y-.055,z,k,spin:6.28*hash(i,j,2),slope});
 }
 const mat=new T.ShaderMaterial({uniforms:host.uniforms,vertexShader:crownVertex,fragmentShader:crownFragment,side:T.DoubleSide});
 const row=new T.InstancedMesh(geometry,mat,trees.length);row.name='CC0 Island Tree 02 measured far-crest crown envelopes';
 for(const [i,g] of trees.entries()){
  const x=new T.Matrix4().makeRotationY(g.spin).scale(new T.Vector3(g.k,g.k,g.k));x.setPosition(g.x,g.y,g.z);row.setMatrixAt(i,x);
 }
 row.instanceMatrix.needsUpdate=true;row.computeBoundingSphere();
 return {row,stats:{instances:trees.length,scanVertices:scanLeaves,triangles:meshTriangles*trees.length,
   maxSlope:Math.max(0,...trees.map(o=>o.slope)),minBase:Math.min(...trees.map(o=>o.y)),minX:Math.min(...trees.map(o=>o.x)),rootEmbedded:.055}};
}
export function researchHorizonMaterial(host,oldVertex,oldFragment){
 const vp='attribute vec3 ridgeNormal;attribute vec4 ridgeLayers;varying vec3 interpN;varying vec4 layer;\n'+oldVertex
   .replace('p=position;bands=shoreBand;','p=position;bands=shoreBand;interpN=ridgeNormal;layer=ridgeLayers;');
 const fp='varying vec3 interpN;varying vec4 layer;\n'+oldFragment.replace('float air=airAmount(p,d);',`
  if(layer.x>0.){
   vec3 nn=normalize(mix(n3,normalize(interpN),smoothstep(.01,.56,layer.x)));
   float bank=smoothstep(.38,.83,nn.y);
   float ridge=max(dot(nn,normalize(light)),0.);
   float moss=bank*(.34+.66*layer.z);
   vec3 shale=mix(vec3(.257,.280,.293),vec3(.467,.424,.348),layer.w);
   vec3 foliage=mix(vec3(.199,.251,.175),vec3(.298,.370,.250),bank*.61+.39*layer.z);
   float tidalFace=(1.-smoothstep(3.4,14.,p.y))*(1.-bank*.55);
   vec3 relief=mix(mix(shale,foliage,moss),vec3(.305,.307,.277),tidalFace*.44);
   relief*=mix(vec3(.67,.77,.86),vec3(1.15,1.10,1.0),.15+.85*ridge);
   relief*=1.-layer.y*.16*layer.x;
   relief*=mix(vec3(1.),vec3(1.10,.90,.78),evening)*(1.-rain*.12);
   s=mix(s,relief,smoothstep(.04,.70,layer.x));
  }
  float air=airAmount(p,d);`);
 return new T.ShaderMaterial({uniforms:host.uniforms,vertexShader:'varying vec3 p;\n'+vp,fragmentShader:cinematicOutput(PACKED_TERRAIN_GLSL+atmosphereSharedGLSL+fp,true)});
}
