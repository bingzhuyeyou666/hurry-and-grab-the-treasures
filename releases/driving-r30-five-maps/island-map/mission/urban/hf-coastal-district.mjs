import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import source from './assets/hf-coastal-district.glb';

// Deliberate retained plot positions. No asset enters the original road footprint;
// this is verified against the actual centerline segments at installation.
const plot=new Map([
 [505,350,'workshop',2.65,2.35],[515,340,'warehouse',3.66,3.1],[520,335,'cooperative',3.86,3.5],
 [515,355,'workshop',3.24,2.83],[520,360,'cooperative',3.54,3.44],[525,360,'warehouse',3.75,3.0],
 [530,365,'warehouse',3.74,3.1],[540,355,'office',3.64,3.25],[545,360,'warehouse',3.67,3.12],
 [545,375,'cooperative',3.99,3.20],[550,375,'office',3.91,3.28],[555,360,'cooperative',3.7,3.39],
 [555,365,'office',3.95,3.1],[565,365,'warehouse',3.9,3.35],[565,380,'cooperative',3.96,3.17],
 [570,370,'office',3.53,2.77],[570,385,'workshop',3.9,3.55],[575,385,'warehouse',3.9,3.2]
].map(([x,z,type,w,d])=>[x+':'+z,{x,z,type,w,d}]));
export const coastalLot=(x,z)=>plot.get(x+':'+z);
export const coastDistrictSites=()=>Array.from(plot.values());
function nearest(x,z,roads,width,keys=Object.keys(roads)){
 let dist=Infinity,closest=null,spc=Infinity;
 for(const key of keys){
  const {points:p,len}=roads[key];
  for(let i=1;i<p.length;i++){
   const [a,b]=[p[i-1],p[i]],dx=b.x-a.x,dz=b.z-a.z;
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
   const X=a.x+t*dx,Z=a.z+t*dz,d=Math.hypot(x-X,z-Z);
   if(d<dist){dist=d;closest=[X,Z,key];}
   spc=Math.min(spc,d-Math.max(width(key,(i-1)*len/(p.length-1)),width(key,i*len/(p.length-1))));
  }
 }
 return {dist,closest,spc};
}
function gradeFog(mat,u){
 const fields=['originalHaze','haze','zen','light','sunc','mist','rain','snow','evening'];
 if(!fields.every(k=>u?.[k]))return;
 mat.onBeforeCompile=s=>{
  for(const k of fields)s.uniforms['district_'+k]=u[k];
  s.vertexShader='varying vec3 streetW;\n'+s.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n streetW=(modelMatrix*vec4(transformed,1.)).xyz;');
  // The terrain shader already mixes atmospheric colours in output RGB.
  // Mixing its sRGB haze before the Lambert conversion would double-encode
  // it and turn a block of 18 new buildings milky white in the actual fog.
  s.fragmentShader=`varying vec3 streetW;
   uniform vec3 district_originalHaze,district_haze,district_zen,district_light,district_sunc;
   uniform float district_mist,district_rain,district_snow,district_evening;
   `+s.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
   float streetD=distance(streetW,cameraPosition);
   float nearRho=(.00052+.0025*district_mist+.00085*district_rain+.00078*district_snow)*mix(1.,.46,smoothstep(45.,370.,cameraPosition.y));
   float nearWeight=1.-exp(-pow(streetD*nearRho,1.38));
   float y0=max(0.,cameraPosition.y),y1=max(0.,streetW.y);
   float wet=(exp(-y0*.022)+4.*exp(-(y0+y1)*.011)+exp(-y1*.022))*.166667;
   float farRho=.00078+.00022*district_evening+(.00053+.00304*district_mist)*wet+.00068*district_rain+.00073*district_snow;
   float farWeight=1.-exp(-max(0.,streetD-28.)*farRho);
   float upper=smoothstep(8.,102.,.46*streetW.y+.54*cameraPosition.y)*(.13-.06*district_mist);
   float ray=max(0.,dot(normalize(streetW-cameraPosition),district_light));
   float glow=pow(ray,5.)*(.045+.15*district_evening)*(1.-.70*district_mist);
   vec3 air=mix(district_haze,district_zen,upper)+district_sunc*glow;
   vec3 near=mix(gl_FragColor.rgb,district_originalHaze,nearWeight),far=mix(gl_FragColor.rgb,air,farWeight);
   gl_FragColor.rgb=mix(near,far,smoothstep(30.,116.,streetD));`);
 };
 mat.customProgramCacheKey=()=> 'hf-coastal-lambert-shared-atmosphere-r21';
}
function skirt(x,y,z,w,h,d,a){
 const g=new T.BoxGeometry(w,h,d),u=g.attributes.uv,n=g.attributes.position.count;
 const color=new Float32Array(n*3);
 for(let i=0;i<n;i++){
  // Exact tile number 9 from the committed single atlas.
  u.setXY(i,(512+10.5+491*u.getX(i))/2048,(1024+10.5+491*(1-u.getY(i)))/2048);
  let shade=g.attributes.position.getY(i)>0?.83:.67;
  color.set([shade,.97*shade,.91*shade],i*3)
 }
 g.setAttribute('color',new T.BufferAttribute(color,3));
 g.rotateY(a);g.translate(x,y+h*.5,z);return g;
}
export function installCoastalDistrict(scene,base,surface,old,present,roads,width){
 const original=new T.BufferGeometry();
 for(const [id,d,n]of [['position',old.pos,3],['color',old.col,3],['kind',old.kind,1]])original.setAttribute(id,new T.Float32BufferAttribute(d,n));
 const prior=new T.Mesh(original,base);prior.name='R20 lot shapes, decode fallback only';scene.add(prior);
 const root=new T.Group();root.name='HF salt-air service district';root.visible=false;scene.add(root);
 let status={phase:'preparing',placed:[]};
 const ready=(async()=>{
  const model=(await new GLTFLoader().parseAsync(embeddedBytes(source),'')).scene;
  const geos=[],placed=[],ranges=[];
  let texture=null,triangles=0,indices=0;
  for(const p of [...present].sort((a,b)=>a.x-b.x||a.z-b.z)){
   const m=model.getObjectByName(p.type);
   if(!m?.isMesh||!m.material.map||!m.geometry.getAttribute('color'))throw Error('District material or model missing');
   texture=m.material.map;
   const face=nearest(p.x,p.z,roads,width,['HF','HT']).closest;
   const a=Math.atan2(face[0]-p.x,face[1]-p.z),s=Math.sin(a),c=Math.cos(a);
   const bound=new T.Box3().setFromBufferAttribute(m.geometry.attributes.position);
   const dx=p.w/(bound.max.x-bound.min.x),dz=p.d/(bound.max.z-bound.min.z);
   const shift=(bound.max.z+bound.min.z)/2;
   const radius=Math.hypot(p.w,p.d)/2;
   const clearance=nearest(p.x,p.z,roads,width).spc-radius;
   if(clearance<.75)throw Error('District road clearance @ '+p.x+','+p.z+': '+clearance);
   const footing=[];
   for(const i of [-.5,-.25,0,.25,.5])for(const j of [-.5,-.25,0,.25,.5]){
    const X=i*p.w,Z=j*p.d;footing.push(surface(p.x+X*c+Z*s,p.z+Z*c-X*s));
   }
   const bottom=Math.min(...footing),top=Math.max(...footing);
   if(!Number.isFinite(bottom)||top-bottom>2.15)throw Error('District footprint too steep @'+p.x+','+p.z);
   const total=m.geometry.attributes.position.array.length;
   const buildingBottom=top+.026,visibleHeight=Math.max(2.03,Math.min(7.1,p.h+3.40-buildingBottom));
   const dy=visibleHeight/(bound.max.y-bound.min.y);
   const g=m.geometry.clone();g.translate(0,-bound.min.y,-shift);
   g.scale(dx,dy,dz);g.rotateY(a);g.translate(p.x,buildingBottom,p.z);
   const pad=skirt(p.x,bottom-.088,p.z,p.w-.012,top-bottom+.142,p.d-.014,a);
   g.computeBoundingBox();pad.computeBoundingBox();
   const next=indices+g.index.count+pad.index.count;
   // Every plot is indexed contiguously, with the footing in the same range.
   ranges.push({from:indices,to:next,box:g.boundingBox.clone().union(pad.boundingBox).expandByScalar(.002)});
   geos.push(g,pad);indices=next;triangles=indices/3;
   // Keep only index, position, normal, texcoord and baked occlusion which the
   // single Lambert pass actually uses.
   if(total<100)throw Error('District degenerate source');
   placed.push({x:p.x,z:p.z,angle:a,oldTop:p.h+3.64,bottom,top,newTop:buildingBottom+visibleHeight,width:p.w,depth:p.d,clearance,type:p.type});
  }
  if(placed.length<14||!texture)throw Error('Unexpected generated district lot selection');
  const merged=mergeGeometries(geos,false);
  for(const g of geos)g.dispose();
  if(!merged)throw Error('District geometry merge');
  merged.computeBoundingSphere();
  texture.anisotropy=2;
  const mat=new T.MeshLambertMaterial({map:texture,vertexColors:true,color:0xffffff,side:T.DoubleSide});
  gradeFog(mat,base.uniforms);
  const m=new T.Mesh(merged,mat);m.layers.set(19);m.castShadow=false;m.receiveShadow=false;
  m.name='HF CC0 coastal district one protected main pass';
  // Trim only invisible leading/trailing lots; any gaps between visible lots
  // remain submitted. An AABB is conservative, so no visible face is cut.
  // Vertices/indices remain static and there is still just one draw per view.
  const frustum=new T.Frustum(),clip=new T.Matrix4();
  let submitted=indices;
  m.onBeforeRender=(_,__,camera)=>{
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   frustum.setFromProjectionMatrix(clip,camera.coordinateSystem);
   let from=indices,to=0;
   for(const range of ranges)if(frustum.intersectsBox(range.box)){
    from=Math.min(from,range.from);to=Math.max(to,range.to);
   }
   const n=Math.max(0,to-from);merged.setDrawRange(n?from:0,n);submitted=n;
  };
  root.add(m);root.visible=true;prior.visible=false;
  for(const part of model.children)part.geometry?.dispose();
  status={phase:'ready',placed,triangles,maps:1,layers:19,passes:1,get submittedTriangles(){return submitted/3},atlas:[texture.image.width,texture.image.height]};
  return status;
 })().catch(e=>{root.visible=false;prior.visible=true;status={phase:'fallback',reason:String(e?.message??e),placed:[]};return status;});
 return {ready,stats:()=>status};
}
