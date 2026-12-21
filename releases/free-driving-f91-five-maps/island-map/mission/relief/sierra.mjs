// The gameplay and forest ground stay on land.js surface(). A real DEM wedge
// and the exposed parts of its photo scans sit on dead-side scenery only.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import {roads} from '../../routes.js';
import protection from './assets/sierra-approach.json' with {type:'json'};
import grid from './assets/foothills-usgs-grid.json' with {type:'json'};
import mountainside from './assets/mountainside-cc0.glb';
import coast from './assets/coastal-cliff-01-cc0.glb';

const clamp=(n,m=0,M=1)=>Math.max(m,Math.min(M,n));
const ease=n=>{const t=clamp(n);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
const roadsXYZ=Object.values(roads).flatMap(r=>r.points);
const index=new Map();
const cell=(x,z)=>`${x},${z}`;
for(const p of roadsXYZ){
 const key=cell(Math.floor(p.x/16),Math.floor(p.z/16));
 if(!index.has(key))index.set(key,[]);
 index.get(key).push(p);
}
export function nearRoad(x,z){
 const gx=Math.floor(x/16),gz=Math.floor(z/16);
 let best=36**2;
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)
  for(const p of index.get(cell(gx+i,gz+j))||[])best=Math.min(best,(x-p.x)**2+(z-p.z)**2);
 return Math.sqrt(best);
}
const blend=(road)=>ease((road-9.)/7.6);
export function flightCap(x,z){
 const a=protection,U=(x-a.x0)/a.d,V=(z-a.z0)/a.d,i=Math.floor(U),j=Math.floor(V);
 if(i<0||j<0||i>=a.W-1||j>=a.H-1)return 112;
 const n=i+j*a.W,d=a.values,u=U-i,v=V-j;
 const top=lerp(lerp(d[n],d[n+1],u),lerp(d[n+a.W],d[n+a.W+1],u),v)*.5;
 return top;
}
const capped=(ground,raw,x,z)=>{
 const maxRise=flightCap(x,z)-ground;
 if(maxRise<1.7)return Math.min(raw,ground-(1.16*(1-ease(maxRise/1.7))+.16));
 const rise=raw-ground;
 return rise<=0?raw:ground+Math.min(rise,maxRise)*ease(maxRise/1.8);
};
const read=(u,v)=>{
 const x=clamp(u)*(grid.w-1),z=clamp(v)*(grid.h-1),i=Math.min(grid.w-2,Math.floor(x)),j=Math.min(grid.h-2,Math.floor(z));
 const t=x-i,s=z-j,at=(a,b)=>grid.n[a+b*grid.w]/255;
 return lerp(lerp(at(i,j),at(i+1,j),t),lerp(at(i,j+1),at(i+1,j+1),t),s);
};
export const SIDE_PLANS=Object.freeze([
 {name:'USGS shoulder: near fractured spur',x:378,z:217,w:59,d:36,a:.08,height:12.6,dem:[.15,.76,.17,.90],flip:false},
 {name:'USGS shoulder: opposing saddle',x:408,z:218,w:39,d:31,a:.30,height:10.5,dem:[.39,.89,.28,.84],flip:true}
]);
export const FACE_PLANS=Object.freeze([
 {name:'Poly Haven Mountainside: gully wall',asset:'mountain',x:389.4,z:224.1,w:19.4,h:13.0,d:5.1,a:-.53,lean:6.0},
 {name:'Poly Haven Coastal Cliff 01: broken shelf',asset:'coast',x:377.5,z:213.8,w:17.5,h:13.4,d:3.8,a:-.33,lean:6.6}
]);
const frame=(x,z,s)=>{const co=Math.cos(s.a),si=Math.sin(s.a),u=x-s.x,v=z-s.z;return [u*co-v*si,u*si+v*co]};
export function liftAt(x,z,s){
 const r=nearRoad(x,z);if(r<9.001)return 0;
 const [fx,fz]=frame(x,z,s),u=fx/s.w+.5,v=fz/s.d+.5;
 if(u<=0||u>=1||v<=0||v>=1)return 0;
 const shell=ease(u*5.4)*ease((1-u)*5.8)*ease(v*5.1)*ease((1-v)*6.9);
 const [a,b,c,d]=s.dem, U=lerp(a,b,s.flip?1-u:u),V=lerp(c,d,v);
 const elevation=read(U,V);
 const flank=read(clamp(U+.017),clamp(V+.039));
 const gully=Math.max(0,(flank-elevation)*.88);
 return Math.max(0,s.height*shell*blend(r)*(.08+.92*elevation-gully));
}
export function composite(surface,x,z){
 const ground=surface(x,z);return capped(ground,ground+SIDE_PLANS.reduce((a,r)=>Math.max(a,liftAt(x,z,r)),0),x,z);
}
function baseLayer(site,surface,host){
 const N=57,M=43,p=[],k=[],v=[],c=[],i=[],roads=[],co=Math.cos(site.a),si=Math.sin(site.a);
 const low=new T.Color(0x627448),high=new T.Color(0x677785),tone=new T.Color();
 let d=Infinity,maxRise=0;
 for(let j=0;j<M;j++)for(let m=0;m<N;m++){
  const X=m/(N-1),Z=j/(M-1),u=(X-.5)*site.w,t=(Z-.5)*site.d,x=site.x+u*co+t*si,z=site.z-u*si+t*co;
  const keep=nearRoad(x,z),ground=surface(x,z),h=liftAt(x,z,site);
  const bleed=.19+.12*(1-ease(h*.55));
  const top=capped(ground,ground+h-bleed,x,z);p.push(x,top,z);k.push(1);tone.copy(low).lerp(high,ease((ground+h-6.)/29));tone.toArray(c,c.length);
  v.push(h);roads.push(keep);
  if(top>ground){d=Math.min(d,keep);maxRise=Math.max(maxRise,top-ground);}
  if(m&&j){const n=m+j*N;for(const tri of [[n-N-1,n-1,n-N],[n-N,n-1,n]])if(tri.every(v=>roads[v]>10.35))i.push(...tri);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.setAttribute('kind',new T.Float32BufferAttribute(k,1));g.setAttribute('reliefRise',new T.Float32BufferAttribute(v,1));g.setIndex(i);
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 const o=new T.Mesh(g,host);o.name=site.name;o.userData.sierra={minRoad:d,maxRise,kind:'dem'};
 return o;
}
async function load(src){
 const doc=await new GLTFLoader().parseAsync(embeddedBytes(src),'');
 doc.scene.updateMatrixWorld(true);let mesh=null;
 doc.scene.traverse(o=>{if(o.isMesh&&(!mesh||o.geometry.attributes.position.count>mesh.geometry.attributes.position.count))mesh=o});
 if(!mesh||!mesh.material.map)throw Error('地形扫描缺材质映射');
 const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);g.computeBoundingBox();
 return {g,mat:mesh.material,box:g.boundingBox};
}
function roughness(host,mat){
 const vary='varying vec2 scarUv;varying float scarWeight;\n';
 const vertex='attribute float scarEdge;\n'+vary+host.vertexShader
  .replace('p=position;k=kind;rgb=color;','p=position;k=kind;rgb=color;scarUv=uv;scarWeight=scarEdge;');
 const fragment='uniform sampler2D scarAtlas;\n'+vary+host.fragmentShader.replace('cover=max(cover,smoothstep(19.,45.,p.y));',`
  vec3 rockPhoto=texture2D(scarAtlas,scarUv).rgb;
  float mineral=dot(rockPhoto,vec3(.28,.58,.14));
  float show=smoothstep(.10,.88,scarWeight);
  vec3 warmed=c*(.68+.77*smoothstep(.12,.61,mineral))+(rockPhoto-vec3(mineral))*.09;
  c=mix(c,max(vec3(0.),warmed),show*.83);
  cover=max(cover,smoothstep(19.,45.,p.y));
 `);
 return new T.ShaderMaterial({uniforms:{...host.uniforms,scarAtlas:{value:mat.map}},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide});
}
function cliff(source,spec,surface,host){
 const g=source.g.clone(),p=g.attributes.position,idx=g.index,co=Math.cos(spec.a),si=Math.sin(spec.a);
 const {min,max}=source.box,sx=max.x-min.x,sy=max.y-min.y,sz=max.z-min.z;
 const f=(x)=>ease(x*8.5)*ease((1-x)*8.5);
 const color=new T.Color(0x676e57),colors=new Float32Array(3*p.count),kind=new Float32Array(p.count).fill(1),weights=new Float32Array(p.count);
 let minRoad=Infinity,maxAdd=0,anchored=0;
 for(let i=0;i<p.count;i++){
  const u=(p.getX(i)-min.x)/sx,v=(p.getY(i)-min.y)/sy,t=(p.getZ(i)-min.z)/sz;
  const along=(u-.5)*spec.w;
  const forward=(t-.53)*spec.d+(v-.5)*(-spec.lean);
  const x=spec.x+along*co+forward*si,z=spec.z-along*si+forward*co;
  const r=nearRoad(x,z),base=composite(surface,x,z);
  const root=f(u)*f(v)*ease((r-9.8)/7.7);
  // Retains scaled variation in all three dimensions of the original scan.
  // Recesses are allowed, but the border is buried within the DEM shoulder.
  const lift=root*(.28+spec.h*(.071+.074*t+.112*(1-v))) - .48*(1-root) - .26;
  p.setXYZ(i,x,capped(surface(x,z),base+lift,x,z),z);
  colors.set([color.r,color.g,color.b],i*3);weights[i]=root;
  if(lift>0.1)minRoad=Math.min(minRoad,r);else anchored++;
  maxAdd=Math.max(maxAdd,lift);
 }
 p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.setAttribute('kind',new T.BufferAttribute(kind,1));g.setAttribute('scarEdge',new T.BufferAttribute(weights,1));
 const o=new T.Mesh(g,roughness(host,source.mat));o.name=spec.name;o.userData.sierra={triangles:(idx?.count??p.count)/3,minRoad,maxAdd,anchored,kind:'scan'};return o;
}
export async function addSierra(scene,surface,host){
 const [m,c]=await Promise.all([load(mountainside),load(coast)]);
 const scenic=new T.Group(),rows=[...SIDE_PLANS.map(q=>baseLayer(q,surface,host)),
  ...FACE_PLANS.map(q=>cliff(q.asset==='mountain'?m:c,q,surface,host))];
 scenic.name='R27 real elevation and photo scan shoulders – visual only';scenic.add(...rows);scene.add(scenic);
 const sphere=new T.Sphere();
 let latest={};
 function update(camera,quality){
  const range=quality==='low'?233:316;
  for(const o of rows){
   const b=o.geometry.boundingSphere; sphere.copy(b);
   o.visible=sphere.center.distanceTo(camera.position)-sphere.radius<range;
  }
  return latest={visible:rows.filter(p=>p.visible).map(o=>o.name)};
 }
 function snapshot(){return {rows:rows.map(o=>({name:o.name,...o.userData.sierra})),...latest};}
 return {update,snapshot,scenic};
}
