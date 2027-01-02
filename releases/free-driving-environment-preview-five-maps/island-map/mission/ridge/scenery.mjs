import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import cliffs64 from './assets/rock-face-02-cc0.glb'
import {course,point,width,ease,clamp,margin} from './routes.mjs'
import {meshHeight,oldMeshHeight,noise,hash} from './terrain-data.mjs'

import {basinRockWeight} from './basin-relief.mjs'
import {ridgeForeshoreHeight62} from './foreshore-r62.mjs'
import {b2ShadowCandidates} from './b2-insolation-r47.mjs'

const routes=['air','switchback','scenic','quiet','rapid'],land=new Set(['switchback','scenic']);
const step=9,buckets=new Map();
const cell=(x,s,k=step)=>Math.floor(x/k)+':'+Math.floor(s/k);
for(const id of routes)for(let d=0;d<=course[id][1];d+=1.1){
 const p=point(id,d),info={id,x:p.x,y:p.y,s:-p.z, w:id==='air'?Math.max(14,margin(id,d)+5.0):width(id,d)+2.1};
 const k=cell(p.x,-p.z);
 if(!buckets.has(k))buckets.set(k,[]);
 buckets.get(k).push(info);
}
export function ridgeMargin(x,s,tip=Infinity,r=0){
 // Fixed protected domains are wider than the physics routes, including markers and camera clearances.
 let min=Infinity;
 if(s>=-81-r&&s<23+r)min=Math.min(min, Math.abs(x)-19-r);
 if(s>=131-r&&s<185+r)min=Math.min(min, Math.abs(x)-16-r);
 const a=Math.floor(x/step),b=Math.floor(s/step),n=Math.ceil((24+r)/step);
 for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++)for(const p of buckets.get(i+':'+j)||[]){
  const w=Math.hypot(x-p.x,s-p.s)-p.w-r;
  if(p.id!=='air'||tip>p.y-13.5)min=Math.min(min,w);
 }
 return min;
}
function tone(x,s,y,slope){
 const s0=noise(x*.036+3,s*.039),s1=noise(x*.127,s*.14),s2=noise(x*.436,s*.415);
 const green=new T.Color(0x7f9161).lerp(new T.Color(0xafb785),ease((s0-.3)*2.2));
 const shale=new T.Color(0xbfb7a3).lerp(new T.Color(0x91877e),s1*.74);
 const rocky=ease((slope-.28)/.64)*(.58+.42*s1);
 return green.lerp(shale,rocky).lerp(new T.Color(0xc5d2cb),ease((y-52)/43)*.64)
  .lerp(new T.Color(0xe6ece8),ease((y-96+11*s0)/26)).multiplyScalar(1.19+s1*.31+s2*.07)
}
export function slopeTone(x,s,y,slope,shade){
 const base=tone(x,s,y,slope),r=basinRockWeight(x,s,y,slope);
 if(r>0)base.lerp(new T.Color(0x8f928c),r);
 return base.lerp(new T.Color(.102,.164,.104),shade*.23).multiplyScalar(1-.32*shade)
}
const crew=Object.freeze([
 {x:-57,s:-242,span:34,fall:16,amp:5.7,key:'Northwest shale'},
 {x:39,s:-153,span:42,fall:24,amp:4.7,key:'Runway shoulder'},
 {x:-60,s:42,span:17,fall:12,amp:3.7,key:'Hairpin slate'},
 {x:-58,s:75,span:21,fall:16,amp:3.1,key:'Lower gully'},
 {x:130,s:79,span:27,fall:19,amp:5.0,key:'East lookout'},
 {x:-89,s:255,span:33,fall:19,amp:4.7,key:'West abutment'}
]);
export const scanSites=crew;
export function ridgeScanGeometry(source,site,display=meshHeight){
 const g=source.clone(),pos=g.getAttribute('position');g.computeBoundingBox();
 const B=g.boundingBox.clone(),dim=B.getSize(new T.Vector3()),col=[],mask=[];
 let min=1e6,above=0;
 for(let i=0;i<pos.count;i++){
  const u=(pos.getX(i)-B.min.x)/dim.x,v=(pos.getY(i)-B.min.y)/dim.y,z=(pos.getZ(i)-B.min.z)/dim.z, sign=Math.sign(site.x);
  const s=site.s-sign*(u-.5)*site.span,x=site.x+sign*v*site.fall;
  const taper=ease(u*6.7)*ease((1-u)*7)*ease(v*7.5)*ease((1-v)*8.1);
  const lift=(.28+z*z*site.amp)*taper-.25*(1-taper),base=display(x,s),y=base+lift;
  const clear=ridgeMargin(x,s,y,0);
  min=Math.min(min,clear);if(lift>.52)above++;
  pos.setXYZ(i,x,y,-s);
  const n=(meshHeight(x+.82,s)-meshHeight(x-.82,s))/1.64;
  const q=tone(x,s,y,Math.abs(n)+.45).multiplyScalar(.92);col.push(q.r,q.g,q.b);mask.push(taper);
 }
 // Keep the duplicated native UVs and sculpted relief; feature geometry outside the closed route only.
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.setAttribute('skirt',new T.Float32BufferAttribute(mask,1));
 g.computeVertexNormals();g.computeBoundingSphere();g.userData.clearance={min,above};
 return g
}
export async function addRidgeScans(scene,display=meshHeight){
 const bytes=Uint8Array.from(atob(cliffs64),c=>c.charCodeAt(0)),data=await new GLTFLoader().parseAsync(bytes.buffer,'');
 let source;data.scene.traverse(m=>{if(m.isMesh&&!source)source=m});
 if(!source)throw Error('Missing CC0 cliff geometry');
 const m=source.material.clone();m.vertexColors=true;m.metalness=0;m.roughness=.96;
 terrainMaterial(m,'stone');m.normalScale.set(.68,.68);m.depthWrite=true;
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float skirt;varying float trim;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\ntrim=skirt;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float trim;')
   .replace('#include <color_fragment>',[
   'float soft=smoothstep(.15,.83,trim);',
   'vec3 rock=diffuseColor.rgb;', 'vec3 cloth=vec3(vColor);',
   'float rockL=dot(rock,vec3(.23,.66,.11));',
   'vec3 walls=cloth*(.67+.79*smoothstep(.019,.39,rockL))+(rock-vec3(rockL))*.37;',
   'diffuseColor.rgb=mix(cloth,max(walls,vec3(.001)),soft);'].join('\n'));
 };
 m.customProgramCacheKey=()=> 'Ridge Reservoir photogrammetric slopes';
 const mesh=[];
 for(const p of crew){
  const g=ridgeScanGeometry(source.geometry,p,display);
  const o=new T.Mesh(g,m);o.receiveShadow=true;o.name='Poly Haven CC0 · '+p.key;scene.add(o);
  mesh.push({o,x:p.x,s:p.s});
 }
 source.geometry.dispose();
 const update=(cam,quality)=>{
  for(const {o,x,s} of mesh)o.visible=Math.hypot(cam.position.x-x,cam.position.z+s)<(quality==='low'?120:165)
 };
 update.surface={map:m.map,normalMap:m.normalMap,roughnessMap:m.roughnessMap};
 return update
}

const floraBucket=13;
function placeTrees(){
 const p=[],shadow=new Map(),occupied=new Map();
 for(let j=0;j<166;j++)for(let i=0;i<81;i++){
  const n=i+83*j, x=-218+i*5.45+hash(n,53)*5.25,s=-329+j*5.43+hash(n,17)*5.05,y=oldMeshHeight(x,s);
  if(y<5.4||y>84.6||x<-238||x>242||s>596)continue;
  const bank=ease((y-5)/26)*(1-ease((y-55)/33)),crease=noise(x*.052,s*.032),cluster=noise(x*.021+17,s*.021),small=noise(x*.131,s*.107);
  const slope=Math.hypot(oldMeshHeight(x+.8,s)-oldMeshHeight(x-.8,s),oldMeshHeight(x,s+.8)-oldMeshHeight(x,s-.8))/1.6;
  const density=(.11+.69*bank)*(.32+.79*ease((cluster-.32)/.46))*(1-.72*ease((slope-.58)/.84));
  if(slope>1.66||hash(n,38)>density||s<-70&&Math.abs(x)<19||crew.some(o=>Math.sign(x)===Math.sign(o.x)&&Math.abs(s-o.s)<o.span*.55&&Math.abs(x-o.x)<o.fall+1.2))continue;
  const rc=hash(n,42),h=2.7+6.5*rc**1.35,z=h*(.27+.19*small),buffer=z*.9+.42;
  if(ridgeMargin(x,s,y+h*1.25,buffer)<1.1)continue;
  const id=cell(x,s,4.5),site=occupied.get(id);
  if(site&&Math.hypot(x-site.x,s-site.s)<3.2)continue;
  const type=crease>.56||y>43?1:0;
  const leaf={x,y:ridgeForeshoreHeight62(x,s)-.14,s,h,radius:z,type,variant:n%3,t:rc};
  occupied.set(id,leaf);p.push(leaf);
  const sh=cell(x,s,floraBucket);
  if(!shadow.has(sh))shadow.set(sh,[]);shadow.get(sh).push(leaf)
 }
 return {p,shadow}
}
export const reservoirForest=placeTrees;
export function foliageShade(cells,x,s,y){
 const a=Math.floor((x-5)/floraBucket),b=Math.floor((s+6)/floraBucket);let shadow=0;
 // Same direction as ridge/environment key with elevated 30-unit lift.
 for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const o of cells.get(i+':'+j)||[]){
  const height=o.y+o.h*.64-y;if(height<-.1||height>o.h*1.67)continue;
  const dx=x-o.x-height*.912,ds=s-o.s+height*1.438;
  const l=Math.hypot((dx*.54-ds*.84)/1.43,dx*.84+ds*.54);
  const contact=1-ease(Math.hypot(x-o.x,s-o.s)/(o.radius*1.14+.3));
  shadow=Math.max(shadow,(1-ease(l/(o.radius+.75)))*.86,contact*.74);
 }
 return shadow;
}
function treeGeom(type,detail){
 const vertices=[],normals=[],colors=[],g=new T.BufferGeometry;
 // Two true 3D species silhouettes. Low detail shares the same footprint and apex.
 const tiers=type?[[.37,.40,.19], [.55,.33,.22], [.71,.26,.23], [.86,.17,.25], [1.01,.08,.17]]:
                 [[.50,.30,.33],[.70,.36,.36],[.89,.22,.26],[.64,.31,.25]];
 const stem=new T.CylinderGeometry(.032,.074,.65,5,1).translate(0,.30,0).toNonIndexed();
 function commit(geo,color){
  const pos=geo.attributes.position,normal=geo.attributes.normal;
  for(let i=0;i<pos.count;i++){
   vertices.push(pos.getX(i),pos.getY(i),pos.getZ(i));normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
   const g=.77+.24*pos.getY(i)+.23*noise(pos.getX(i)*13+2,pos.getZ(i)*19+pos.getY(i)*11);
   colors.push(color.r*g,color.g*g,color.b*g)
  }
  geo.dispose()
 }
 commit(stem,new T.Color(0x6f5b46));
 for(let k=0;k<tiers.length;k++){
  if(detail===0&&k%2&&k<tiers.length-1)continue;
  const [y,r,h]=tiers[k],crown=new T.IcosahedronGeometry(1,detail>1?1:0),pos=crown.attributes.position,n=crown.attributes.normal;
  const a=k*2.38,color=new T.Color(type?0x3b6542:0x5d7941).lerp(new T.Color(type?0x6b8150:0x888653),k/(tiers.length-1)*.70);
  for(let j=0;j<pos.count;j++){
   const x=pos.getX(j),u=pos.getY(j),z=pos.getZ(j),grain=.78+noise(x*5+k*.1,z*8+u*3)*.32;
   const taper=type?1-.52*u:1;
   pos.setXYZ(j,x*r*grain*taper+Math.cos(a)*.029,y+u*h,z*r*grain*taper+Math.sin(a)*.038);
   const nn=Math.hypot(x,u*1.03,z);n.setXYZ(j,x/nn,u*1.03/nn,z/nn)
  }
  commit(crown,color)
 }
 const A=a=>new T.Float32BufferAttribute(a,3);
 g.setAttribute('position',A(vertices));g.setAttribute('normal',A(normals));g.setAttribute('color',A(colors));g.computeBoundingSphere();return g
}
export function forestInstances(scene,list){
 const chunks=new Map(), mat=terrainMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}),'soil'), sets=[[treeGeom(0,0),treeGeom(0,1),treeGeom(0,2)],[treeGeom(1,0),treeGeom(1,1),treeGeom(1,2)]];
 const color=new T.Color(),o=new T.Object3D,rows=[];
 // Release every LOD buffer through the host's scene traversal even if the active mesh changed tiers.
 const reserve=new T.Group();reserve.visible=false;scene.add(reserve);
 for(const q of sets)for(const g of q)reserve.add(new T.Mesh(g,mat));
 for(const item of list){const id=cell(item.x,item.s,105)+':'+item.type;if(!chunks.has(id))chunks.set(id,[]);chunks.get(id).push(item)}

 const casters=b2ShadowCandidates(list);
 for(const cluster of chunks.values()){
  const q=sets[cluster[0].type], only=cluster.filter(a=>casters.has(a)),plain=cluster.filter(a=>!casters.has(a));
  // Splitting a small existing group changes only shadow participation. Use
  // the original entire tile's centre for its unchanged LOD/hysteresis.
  let x=0,s=0;for(const a of cluster){x+=a.x;s+=a.s}
  for(const [group,casts] of [[plain,false],[only,true]]){
   if(!group.length)continue;
   const g=new T.InstancedMesh(q[2],mat,group.length);
   for(let i=0;i<group.length;i++){
    const a=group[i],lat=a.h*(.80+.25*a.t);o.position.set(a.x,a.y,-a.s);o.scale.set(lat,a.h,lat);
    o.rotation.set((a.t-.5)*.09,a.t*6.28318,(a.t-.5)*.081);o.updateMatrix();g.setMatrixAt(i,o.matrix);
    const dist=ease((Math.abs(a.x)-51)/104),root=ease((a.y-22)/50);
    color.setRGB(1.01+a.t*.18-.30*dist,.97+a.t*.17-.18*dist,.81+a.t*.20+.14*dist+.06*root);
    g.setColorAt(i,color)
   }
   g.receiveShadow=true;g.castShadow=casts;
   g.computeBoundingSphere();g.name=casts?'B2 existing forest group · local caster':'云脊树带：次生阔叶与冷杉';scene.add(g);
   rows.push({g,q,x:x/cluster.length,s:s/cluster.length,l:2})
  }
 }
 return (camera,quality)=>{
  const c=camera.position;
  // Fixed-distance, hysteretic per-cell geometry. None of this changes contact or states.
  for(const t of rows){
   const d=Math.hypot(c.x-t.x,c.z+t.s),k=quality!=='low'&&d<(t.l===2?126:112)?2:d<(t.l===1?245:224)?1:0;
   if(k!==t.l){t.g.geometry=t.q[k];t.l=k}
  }
 }
}

