import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import {frontTallSites,makeDressedSkirt,hfStreetFringe} from './hf-street-ground.mjs';
import {applyHFAtmosphere} from './hf-atmosphere.mjs';
import source from './assets/hf-coastal-district.glb';
import workshopSource from './assets/hf-service-workshop-study.glb';
import {COURT_LIGHT53,bakeCourtLight53,applyCourtFacade53} from './hf-placed-light-r53.mjs';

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
export function installCoastalDistrict(scene,base,surface,old,present,roads,width,{integratedWalk=false,workshopStudy=false}={}){
 const original=new T.BufferGeometry();
 for(const [id,d,n]of [['position',old.pos,3],['color',old.col,3],['kind',old.kind,1]])original.setAttribute(id,new T.Float32BufferAttribute(d,n));
 const prior=new T.Mesh(original,base);prior.name='R20 lot shapes, decode fallback only';scene.add(prior);
 const root=new T.Group();root.name='HF salt-air service district';root.visible=false;scene.add(root);
 let status={phase:'preparing',placed:[]};
 let toggleWorkshop=()=>false,low=false,requested=workshopStudy;
 const syncWorkshop=()=>toggleWorkshop(requested&&!low);
 const ready=(async()=>{
  const model=(await new GLTFLoader().parseAsync(embeddedBytes(source),'')).scene;
  const geos=[],placed=[],ranges=[];
  let texture=null,triangles=0,indices=0,retainingLots=0;
  let workshopPose=null,workshopOld=null;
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
   const reface=frontTallSites.has(p.x+':'+p.z)&&makeDressedSkirt(p.w-.012,top-bottom+.142,p.d-.014);
   const pad=reface?reface.rotateY(a).translate(p.x,bottom-.088,p.z):
    skirt(p.x,bottom-.088,p.z,p.w-.012,top-bottom+.142,p.d-.014,a);
   if(reface)retainingLots++;
   g.computeBoundingBox();pad.computeBoundingBox();
   // The experiment swaps one building body only, never its footing or physics.
   const selected=workshopStudy&&p.x===525&&p.z===360;
   const next=indices+(selected?0:g.index.count)+pad.index.count;
   ranges.push({from:indices,to:next,box:(selected?pad.boundingBox:g.boundingBox.clone().union(pad.boundingBox)).clone().expandByScalar(.002)});
   if(selected){workshopOld=g;workshopPose={x:p.x,z:p.z,y:buildingBottom,a,w:p.w,h:visibleHeight,d:p.d};}
   else geos.push(g);
   geos.push(pad);indices=next;triangles=indices/3;
   // Keep only index, position, normal, texcoord and baked occlusion which the
   // single Lambert pass actually uses.
   if(total<100)throw Error('District degenerate source');
   placed.push({x:p.x,z:p.z,angle:a,oldTop:p.h+3.64,bottom,top,newTop:buildingBottom+visibleHeight,width:p.w,depth:p.d,clearance,type:p.type});
  }
  if(placed.length<14||!texture)throw Error('Unexpected generated district lot selection');
  // R52 owns the outer walking surface as part of the ordinary land batch.
  // Do not let the old disconnected R31 strip stick through it. All R31
  // foundations, façade materials, mesh transforms and atmosphere stay intact.
  let fringe={stats:{tri:0,integratedWalk:true}};
  if(!integratedWalk){
   fringe=hfStreetFringe(roads,width,surface);const hg=fringe.geometry;
   if(hg.index.count){
    hg.computeBoundingBox();
    ranges.push({from:indices,to:indices+hg.index.count,box:hg.boundingBox.clone().expandByScalar(.002)});
    geos.push(hg);indices+=hg.index.count;triangles=indices/3;
   }else hg.dispose();
  }
  const merged=mergeGeometries(geos,false);
  for(const g of geos)g.dispose();
  if(!merged)throw Error('District geometry merge');
  merged.computeBoundingSphere();
  texture.anisotropy=2;
  const mat=new T.MeshLambertMaterial({map:texture,vertexColors:true,color:0xffffff,side:T.DoubleSide});
  applyHFAtmosphere(mat,base.uniforms);
  const bake53=bakeCourtLight53(placed);
  const lightField53=new T.DataTexture(bake53.data,COURT_LIGHT53.w,COURT_LIGHT53.h*COURT_LIGHT53.y.length,T.RGBAFormat);
  lightField53.name='HF placed district local skylight and sun horizon';
  lightField53.minFilter=lightField53.magFilter=T.LinearFilter;
  lightField53.colorSpace=T.NoColorSpace;lightField53.needsUpdate=true;
  base.uniforms.courtLightField53.value=lightField53;
  base.uniforms.courtLightReady53.value=1;
  applyCourtFacade53(mat,base.uniforms);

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
  root.add(m);
  let workshop={configured:false,active:false};
  if(workshopOld&&workshopPose){
   const oldBody=new T.Mesh(workshopOld,mat);oldBody.layers.set(19);root.add(oldBody);
   try{
    const p=workshopPose,asset=(await new GLTFLoader().parseAsync(embeddedBytes(workshopSource),'')).scene;
    asset.updateMatrixWorld(true);
    const bbox=new T.Box3().setFromObject(asset);
    if(bbox.min.x< -1.62||bbox.max.x>1.62||bbox.min.z< -1.415||bbox.max.z>1.415||bbox.min.y< -.0001||bbox.max.y>2.031)throw Error('Workshop exceeds retained footprint');
    const groups=new Map(),body=new T.Group();body.name='HF one complete coastal service workshop';
    asset.traverse(o=>{
     if(!o.isMesh)return;
     if(Array.isArray(o.material))throw Error('Unexpected merged import material');
     let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
     for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);
     if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
     if(!g.attributes.normal)g.computeVertexNormals();
     g.applyMatrix4(o.matrixWorld);
     if(!groups.has(o.material))groups.set(o.material,[]);
     groups.get(o.material).push(g);
    });
    let tri=0;
    for(const [material,list] of groups){
     const g=mergeGeometries(list,false);list.forEach(x=>x.dispose());
     if(!g)throw Error('Workshop GPU group merge');
     applyHFAtmosphere(material,base.uniforms);applyCourtFacade53(material,base.uniforms);
     material.side=T.FrontSide;
     const sub=new T.Mesh(g,material);sub.layers.set(19);
     sub.castShadow=sub.receiveShadow=false;body.add(sub);tri+=g.attributes.position.count/3;
    }
    body.position.set(p.x,p.y,p.z);body.rotation.y=p.a;
    body.scale.set(p.w/3.24,p.h/2.03,p.d/2.83);
    root.add(body);workshop={configured:true,active:false,plot:[p.x,p.z],bounds:[bbox.min.toArray(),bbox.max.toArray()],triangles:tri,materialGroups:groups.size,replacedTriangles:workshopOld.index.count/3};
    toggleWorkshop=on=>{body.visible=workshop.active=!!on;oldBody.visible=!on;return true;};
    syncWorkshop();
   }catch(e){workshop.reason=String(e?.message??e);}
  }
  root.visible=true;prior.visible=false;
  for(const part of model.children)part.geometry?.dispose();
  status={phase:'ready',placed,triangles,retainingLots,workshop,lightField53:bake53.stats,fringe:fringe.stats,maps:1,layers:19,passes:1,get submittedTriangles(){return submitted/3},atlas:[texture.image.width,texture.image.height]};
  return status;
 })().catch(e=>{root.visible=false;prior.visible=true;status={phase:'fallback',reason:String(e?.message??e),placed:[]};return status;});
 return {ready,stats:()=>status,
  setWorkshopQuality:quality=>{const next=quality==='low';if(next!==low){low=next;syncWorkshop();}},
  setWorkshopStudy:on=>{requested=!!on;return syncWorkshop();}
 };
}
