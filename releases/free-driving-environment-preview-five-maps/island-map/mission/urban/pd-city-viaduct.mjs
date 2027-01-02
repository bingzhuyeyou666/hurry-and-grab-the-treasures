import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three';
import donor from './dordrecht-city-lod22.json';
import skyline from './rotterdam-midrise-silhouettes.json';
import facingColor from './skyline-textures/Diffuse.jpg';
import facingNormal from './skyline-textures/nor_gl.jpg';
import facingRoughness from './skyline-textures/Rough.jpg';
import {applyHFAtmosphere} from './hf-atmosphere.mjs';
const colors=new Map();
const rgb=k=>{if(!colors.has(k))colors.set(k,new T.Color(k));return colors.get(k)};
const noise=(x,z)=>((Math.imul(x,19349663)^Math.imul(z,73856093))>>>0)/4294967296;
function batch(){
 const p=[],c=[],k=[];
 function tri(a,b,d,col){if(typeof col!=='object')col=rgb(col);for(const q of [a,b,d]){p.push(...q);c.push(col.r,col.g,col.b);k.push(5.1);}}
 function quad(a,b,c,d,t){tri(a,b,c,t);tri(a,c,d,t);}
 function box(x,y,z,w,h,l,col,angle=0){
  const C=Math.cos(angle),S=Math.sin(angle),at=(i,j,t)=>[x+i*w*C*.5+j*l*S*.5,y+t*h,z-i*w*S*.5+j*l*C*.5];
  const a=[at(-1,-1,0),at(1,-1,0),at(1,1,0),at(-1,1,0)],b=[at(-1,-1,1),at(1,-1,1),at(1,1,1),at(-1,1,1)];
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(a[j],a[i],b[i],b[j],col);}
  quad(b[0],b[3],b[2],b[1],col);quad(...a,col);
 }
 function add(scene,name,mat){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setAttribute('kind',new T.Float32BufferAttribute(k,1));g.computeBoundingSphere();
  if(mat.isMeshStandardMaterial){
   const uv=new Float32Array(p.length/3*2);
   for(let i=0;i<p.length;i+=9){
    const A=p[i+3]-p[i], B=p[i+4]-p[i+1], C=p[i+5]-p[i+2], X=p[i+6]-p[i], Y=p[i+7]-p[i+1], Z=p[i+8]-p[i+2];
    const normalX=B*Z-C*Y, normalZ=A*Y-B*X;
    for(let w=0;w<3;w++){
     const j=i+3*w,k=(i/3+w)*2;uv[k]=(Math.abs(normalX)>Math.abs(normalZ)?p[j+2]:p[j])*1.31;
     uv[k+1]=p[j+1]*1.31;
    }
   }
   g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeVertexNormals();
  }
  const mesh=new T.Mesh(g,mat);mesh.name=name;scene.add(mesh);
  return {mesh,faces:p.length/9};
 }
 return {tri,quad,box,add};
}
export const oldPDPlot=(x,z,h)=>x>=610&&x<=710&&z>=345&&z<=400&&h>=1;
export const oldSkylinePlot=(x,z,h)=>!oldPDPlot(x,z,h)&&(
  x>=554&&x<=692&&z>=270&&z<=362&&h>=1 || x>=528&&x<=714&&z>=270&&z<=401&&h>=7.1);
const oldSkylineCore=(x,z)=>x>=568&&x<=681&&z>=286&&z<=351;
function citySurface(base){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:.0,side:T.DoubleSide});
 terrainMaterial(m,"road");
 m.name='Skyline concrete / Poly Haven albedo normal roughness';m.normalScale.set(.46,.46);
 applyHFAtmosphere(m,base.uniforms);
 const loader=new T.TextureLoader();
 const use=(src,space)=>loader.loadAsync(src).then(t=>{
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;t.colorSpace=space;t.needsUpdate=true;return t;
 });
 const ready=Promise.all([use(facingColor,T.SRGBColorSpace),use(facingNormal,T.NoColorSpace),use(facingRoughness,T.NoColorSpace)])
   .then(([map,normalMap,roughnessMap])=>{Object.assign(m,{map,normalMap,roughnessMap});m.needsUpdate=true;return true;}).catch(()=>false);
 return {m,ready};
}
function inside(x,y,poly){
 let toggle=false;
 for(let j=0,i=poly.length-1;j<poly.length;i=j++){
  const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)toggle=!toggle;
 }
 return toggle;
}
const blocks=[
 [0x8c7368,0x737d82,0xc0ad9a],[0x9d8a78,0x576571,0xd0c5ae],[0x9c7c69,0x60696c,0xc1b09a],
 [0x8c7d73,0x566573,0xa7a9a5],[0xa19585,0x6e7881,0xc0b39f],[0x847f76,0x56606a,0xb4a59a]];
// Original fictional blocks: actual separate stories/roof formwork fitted to older fixed parcels.
 // Each tier supports the one above it. Uniform fit, no scaling one of the CityJSON donors up in height.
function authoredProfile(id,units){
 const w=Math.max(...units.map(q=>q[0]+2*Math.abs(q[4]))),d=Math.max(...units.map(q=>q[1]+2*Math.abs(q[5]))),h=units.at(-1)[3];
 const v=[],f=[];
 for(const [X,Z,y0,y1,dx,dz] of units){
  const j=v.length;
  const b=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(const y of [y0,y1])for(const [u,k] of b)v.push([.5+(dx+u*X/2)/w,y/h,.5+(dz+k*Z/2)/d]);
  for(let k=0;k<4;k++){const l=(k+1)%4;f.push(['WallSurface',[[j+k,j+l,j+4+l,j+4+k]]]);}
  f.push(['RoofSurface',[[j+4,j+7,j+6,j+5]]]);
 }
 return {source:'authored-'+id,metres:[w,d,h],v,f};
}
const authored=Object.freeze([
 authoredProfile('concrete-setback-offices',[[3.02,2.89,0,1.48,0,0],[2.45,2.52,1.48,5.52,.09,-.02],[1.95,2.06,5.52,7.22,.09,-.02],[1.22,1.54,7.22,7.88,.11,-.01]]),
 authoredProfile('paired-midrise-podium',[[3.02,2.97,0,1.41,0,0],[2.62,2.53,1.41,5.69,-.05,.03],[2.20,2.12,5.69,7.43,-.11,.03],[1.17,1.38,7.43,7.97,-.07,.04]]),
 authoredProfile('terraced-corner-block',[[2.99,2.82,0,1.56,0,0],[2.66,2.48,1.56,3.93,-.08,-.03],[2.34,1.99,3.93,5.31,-.08,.05],[1.53,1.13,5.31,5.84,-.11,.09]])
]);
export function installPDCity(scene,mat,plots,surface,writeVisualShadow){
 const rows=new Map(),log=[];const stone=plots.some(({x,z,h})=>oldSkylinePlot(x,z,h))?citySurface(mat):null;
 for(const {x,z,h} of plots){
  const tile=Math.floor(x/21)+':'+Math.floor(z/21);
  if(!rows.has(tile))rows.set(tile,{shell:batch(),facing:batch(),windows:batch(),urban:0});
  
  const row=rows.get(tile),b=row.shell,rnd=noise(x,z),urbanCore=oldSkylinePlot(x,z,h);
  if(urbanCore)row.urban++;
  const form=(id)=>skyline.find(o=>o.design===id);
  // Native center/slope/shore positions remain fixed, only silhouettes are rezoned.
  // Transition starts as podiums and steps up in two distinct groups near the original skyline.
  const e=Math.max(0,1-Math.hypot((x-611)/36,(z-312)/28)),w=Math.max(0,1-Math.hypot((x-640)/29,(z-329)/23));
  const center=oldSkylineCore(x,z)?Math.max(e,w):0;
  const useAuthored=urbanCore&&h>=4.7&&(center>.15&&(h>6.9||rnd>.51)||h>=9.8);
  const choice=center>.21 ? (rnd<.47?'stepped':'column') :
    (rnd<.55?'mid-rise':rnd<.76?'wide-mid-rise':'podium');
  const p=useAuthored?authored[center>.31?(rnd<.57?0:1):2]:
   urbanCore?form(choice):donor[Math.floor(rnd*donor.length)];
  // Supply real albedo with a mostly neutral tint; do not multiply scanned concrete by dark painted glass.
  const palette=urbanCore?(rnd<.32?[0xe3e5de,0x646c73,0xb8bdb8]:rnd<.65?[0xd8d2c7,0x696e73,0xb9b3a4]:[0xe1dfd0,0x546472,0xb9bcb3]):blocks[Math.floor(noise(z,x)*blocks.length)];
  
  const [wall,roof,mortar]=palette.map(rgb);
  const base=Math.max(2.66,Math.min(3.15,surface(x,z)+.018));
  // Preserve the donor's building proportions, not the old unrealistically stretched painted towers.
  // Only this seafront district is low/mid-rise; higher unchanged blocks behind still read as city.
  const proportion=p.metres[2]/Math.sqrt(p.metres[0]*p.metres[1]);
  const roofCap=Math.min(5.1,Math.max(2.0,1.28+proportion*3.1+(1-noise(z,x))*1.63));
  const footprintScale=Math.min(3.02/p.metres[0],3.02/p.metres[1],
    (Math.min(h+3.04,11.15)-base)/p.metres[2]);
  const height=urbanCore?p.metres[2]*footprintScale:Math.max(.55,Math.min(h+3.04-base,roofCap));
  const a=(x+z)%10===0?1:-1;
  const w0=urbanCore?p.metres[0]*footprintScale:3.02, d0=urbanCore?p.metres[1]*footprintScale:3.02;
  const points=p.v.map(([u,v,w])=>new T.Vector3(x+a*(w-.5)*d0,base+height*v,z-a*(u-.5)*w0));
  const safe=(q)=>Math.abs(q[0]-x)<=1.675&&Math.abs(q[2]-z)<=1.65;
  let faces=0,windows=0,roofPanels=0;
  // Existing pad and raster stay; new pad arris is inside the old 3.25 x 3.20 shell.
  b.box(x,2.62,z,3.12,Math.max(.065,base-2.62),3.11,wall.clone().multiplyScalar(.64));
  for(const [type,polys] of p.f){
   const A=points[polys[0][0]], head=polys[0].map(i=>points[i]),normal=new T.Vector3();
   for(let i=0;i<head.length;i++)normal.add(head[i].clone().sub(A).cross(head[(i+1)%head.length].clone().sub(A)));
   if(normal.lengthSq()<1e-13)continue;
   normal.normalize();
   if(type==='RoofSurface'&&normal.y<0)normal.negate();
   if(type==='WallSurface'&&normal.dot(A.clone().sub(new T.Vector3(x,A.y,z)))<0)normal.negate();
   const U=(Math.abs(normal.y)>.8?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).cross(normal).normalize(),V=normal.clone().cross(U).normalize();
   const flat=polys.map(poly=>poly.map(j=>{const d=points[j].clone().sub(A);return new T.Vector2(d.dot(U),d.dot(V));}));
   const pack=flat.map(poly=>poly.map(v=>v.toArray())),list=polys.flat().map(j=>points[j]);
   for(const ids of T.ShapeUtils.triangulateShape(flat[0],flat.slice(1))){
    let [from,mid,end]=ids.map(j=>list[j]);
    if(mid.clone().sub(from).cross(end.clone().sub(from)).dot(normal)<0)[mid,end]=[end,mid];
    const coat=(type==='RoofSurface'?roof:wall).clone().multiplyScalar(.86+.05*Math.sin(A.x*2+A.y*3+A.z*5)+.09*normal.y);
    (urbanCore&&type==='WallSurface'?row.facing:b).tri(from.toArray(),mid.toArray(),end.toArray(),coat);faces++;if(type==='RoofSurface')roofPanels++;
   }
   if(type!=='WallSurface'||Math.abs(normal.y)>.06||V.y<.93)continue;
   const coords=pack[0],xs=coords.map(q=>q[0]),ys=coords.map(q=>q[1]);
   const left=Math.min(...xs),right=Math.max(...xs),span=right-left,floor=base-A.y,visible=Math.max(...ys)-floor;
   const pt=(u,v,d)=>A.clone().addScaledVector(U,u).addScaledVector(V,v).addScaledVector(normal,d).toArray();
   const pad=(u,v,w,h,d,col)=>{
    const b=urbanCore?row.windows:row.shell;
    const e=u-w/2,f=u+w/2,g=v-h/2,j=v+h/2;
    b.quad(pt(e,g,d),pt(f,g,d),pt(f,j,d),pt(e,j,d),col);
    if(d>.016){
     b.quad(pt(e,g,0),pt(e,g,d),pt(e,j,d),pt(e,j,0),mortar);
     b.quad(pt(f,g,d),pt(f,g,0),pt(f,j,0),pt(f,j,d),mortar);
     b.quad(pt(e,j,0),pt(e,j,d),pt(f,j,d),pt(f,j,0),mortar);
    }
   };
   const legal=(u,v,w,h)=>[-1,1].every(s=>[-1,1].every(t=>{
    const c=u+s*w*.55,d=v+t*h*.55;
    return inside(c,d,coords)&&!pack.slice(1).some(r=>inside(c,d,r))&&safe(pt(c,d,.042));
   }));
   for(let j=.58;j<visible-.12;j+=visible>4.9?.89:.76){
    const v=j+floor,columns=Math.floor(span/.64);
    for(let i=0;i<columns;i++){
     const u=left+span*((i+.5)/columns);
     if(!legal(u,v,.43,.575))continue;
     pad(u,v,.37,.52,.018,mortar);pad(u,v,.31,.445,.025,0x405562);
     pad(u,v,.023,.445,.032,mortar);pad(u,v-.271,.42,.029,.041,mortar);
     windows++;
    }
   }
  }
  log.push({x,z,height,shape:p.source,faces,roofPanels,windows,originGroup:urbanCore?'prototype urban core':'verified PD neighbourhood',worldWidth:w0,worldDepth:d0,donor:p.metres,visualTop:base+height,oldLotTop:h+3.04});
 }
 let triangleCount=0;const meshes=[];
 const lod=[];
 for(const [r,row] of rows){
  const entries=[row.shell.add(scene,'PD real CityJSON shell and modeled façade '+r,mat)];
  if(row.urban){
   entries.push(row.facing.add(scene,'Skyline physical concrete wall '+r,stone.m));
   const extras=row.windows.add(scene,'Skyline jamb, glazing and deep sill LOD '+r,mat);
   const g=extras.mesh.geometry;
   g.computeBoundingBox();
   const p=new T.Vector3(),world=new T.Box3();
   const update=(camera)=>{
    if(!camera.isPerspectiveCamera)return;
    camera.getWorldPosition(p);
    world.copy(g.boundingBox).applyMatrix4(extras.mesh.matrixWorld);
    const distance=world.distanceToPoint(p),shown=distance<=86;
    g.setDrawRange(0,shown?g.attributes.position.count:0);
    return {distance,shown};
   };
   extras.mesh.onBeforeRender=(_r,_s,camera)=>update(camera);
   extras.mesh.userData.skylineTestLod=update;
   lod.push(extras.mesh);
   entries.push(extras);
  }
  for(const o of entries){
   triangleCount+=o.faces;meshes.push(o.mesh);
   const g=o.mesh.geometry.attributes.position;
   for(let j=0;j<g.count;j++)writeVisualShadow(g.getX(j),g.getY(j),g.getZ(j));
  }
 }
 const stats={type:'district',retainedPlotCount:log.length,triangleCount,windows:log.reduce((t,x)=>t+x.windows,0),plots:log,farFacadeDetailOffBeyond:86,lodTiles:lod.length};
 if(meshes.length)meshes[0].userData.viaductAudit=stats;
 return {ready:stone?.ready??Promise.resolve(true),lod};
}
export function installPDViaduct(scene,mat,spans,supports,terrain){
 const b=batch(),caps=batch(),l=(v,w,t,y)=>[v[0]+(w[0]-v[0])*t,y,v[2]+(w[2]-v[2])*t];
 for(const {before:[a,d],after:[e,h]} of spans){
  for(const [lo,hi] of [[.064,.22],[.31,.45],[.55,.69],[.78,.936]]){
   const m=(lo+hi)/2;
   for(const [f,g,y0,y1,col] of [[lo,hi,2.328,2.414,0x5f777d],[m-.022,m+.022,2.414,2.586,0x405761],
     [lo+.022,hi-.022,2.586,2.671,0x62757b]]){
    const A=l(a,d,f,y0),B=l(a,d,g,y0),C=l(e,h,g,y0),D=l(e,h,f,y0);
    b.quad(A,B,C,D,col);
    b.quad(A,D,l(e,h,f,y1),l(a,d,f,y1),col);b.quad(B,l(a,d,g,y1),l(e,h,g,y1),C,col);
   }
  }
  for(const s of [0,1]){
   const p=l(a,d,s,2.567),q=l(e,h,s,2.567),A=l(a,d,s,2.878),B=l(e,h,s,2.878),t=s===0?.055:.945;
   b.quad(p,q,B,A,0x9a9e9a);b.quad(p,l(a,d,t,2.535),l(e,h,t,2.535),q,0x777e7e);
   b.quad(A,B,l(e,h,s,3),l(a,d,s,3),0xb2b1a5);
  }
 }
 const fit=[];
 for(const {x,z,h} of supports){
  const C=Math.cos(h),S=Math.sin(h),off=(u,v)=>[x+u*C+v*S,z-u*S+v*C];
  const zMax=Math.max(...[-1.125,1.125].flatMap(u=>[-.425,.425].map(v=>off(u,v)[1])));
  if(zMax>=430)throw Error('PD support inside playable sea rectangle');
  const bed=Math.min(-.53,...[-.66,.66].flatMap(u=>[-.329,.329].map(v=>terrain(...off(u,v))-.037)));
  fit.push({x,z,bed,maxZ:zMax});
  for(const u of [-.376,.376]){
   const [X,Z]=off(u,0);
   caps.box(X,bed,Z,.569,2.26-bed,.651,0x8e9793,h);
   caps.box(X,Math.max(bed,.08),Z,.574,.49,.659,0x76877c,h);
  }
  const lo=[[-.751,-.352],[.751,-.352],[.751,.352],[-.751,.352]].map(([u,v])=>off(u,v));
  const hi=[[-1.125,-.415],[1.125,-.415],[1.125,.415],[-1.125,.415]].map(([u,v])=>off(u,v));
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   caps.quad([lo[i][0],2.239,lo[i][1]],[lo[j][0],2.239,lo[j][1]],[hi[j][0],2.434,hi[j][1]],[hi[i][0],2.434,hi[i][1]],0x919994);
  }
  caps.box(x,2.434,z,2.25,.205,.83,0xa7aba3,h);
  for(const u of [-.797,-.287,.287,.797]){const [X,Z]=off(u,0);caps.box(X,2.638,Z,.278,.043,.372,0x424546,h);}
 }
 const superS=b.add(scene,'PD exact deck span, distinct steel girders and fascia',mat),sub=caps.add(scene,'PD original support station split piers and cap',mat);
 superS.mesh.userData.viaductAudit={type:'bridge',spans:spans.length,piers:supports.length,faces:[superS.faces,sub.faces],
  maxPierZ:Math.max(...fit.map(v=>v.maxZ)),minimumFooting:Math.min(...fit.map(v=>v.bed)),lowestGirderY:2.328,fit};
}
