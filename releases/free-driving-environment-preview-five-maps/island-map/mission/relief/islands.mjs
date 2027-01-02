import {cinematicOutput,PACKED_TERRAIN_GLSL} from '../../render/cinematic.mjs';
import {coastalLookEnabled} from '../../coastal-look.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import near from './assets/valley-rock-close.glb';
import middle from './assets/valley-rock-mid.glb';
import reliefGrid from './assets/foothills-usgs-grid.json' with {type:'json'};
import {roads} from '../../routes.js';
import {addSierra} from './sierra.mjs';
import {buildHorizon,horizonVertex,horizonFragment} from './coastal-horizon-r39.mjs';
import {atmosphereSharedGLSL} from '../../weather.js';
import {buildHeadlandGeometry,canopyForHeadland,researchHorizonMaterial} from './headland-depth-study.mjs';

export const points=Object.freeze([
 [348,236,6.8,4.2,5.2,-.55],[359,257,7.4,4.5,5.8,2.4],
 [371,233,8.9,6.0,6.1,-.77],[380,263,8.7,4.3,5.4,1.12],
 [392,232,10.4,6.7,6.0,-.26],[403,267,8.4,6.8,5.4,2.93],
 [416,234,11.8,6.8,6.3,.30],[430,274,9.9,5.0,6.5,2.30],[449,241,7.8,5.2,6.1,-.32]]);
const V=(...v)=>new T.Vector3(...v),ease=t=>{const p=Math.max(0,Math.min(1,t));return p*p*(3-2*p);};
async function loadRock(src){
 const doc=await new GLTFLoader().parseAsync(embeddedBytes(src),'');
 doc.scene.updateMatrixWorld(true);
 let best=null;
 doc.scene.traverse(o=>{if(o.isMesh&&(!best||o.geometry.attributes.position.count>best.geometry.attributes.position.count))best=o});
 if(!best)throw Error('CC0 扫描岩体没有几何');
 const g=best.geometry;
 g.applyMatrix4(best.matrixWorld);g.computeBoundingBox();
 const box=g.boundingBox,size=box.getSize(V()),center=box.getCenter(V());
 g.translate(-center.x,-box.min.y,-center.z);g.scale(1/size.x,1/size.y,1/size.z);g.computeBoundingSphere();
 let m=best.material;m=m.isMaterial?m.clone():new T.MeshStandardMaterial();
 m.color.setHex(0xc6d0b6);m.roughness=.92;m.metalness=0;
 return [g,m];
}
function foothills(host){
 const data=buildHorizon(reliefGrid);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(data.position,3));
 g.setAttribute('shoreBand',new T.BufferAttribute(data.band,2));
 g.setIndex(new T.BufferAttribute(data.index,1));g.computeBoundingSphere();
 const mat=new T.ShaderMaterial({name:'R39 distant headlands, shared sky/water atmosphere',
  uniforms:host.uniforms,vertexShader:'varying vec3 p;\n'+horizonVertex,fragmentShader:cinematicOutput(PACKED_TERRAIN_GLSL+atmosphereSharedGLSL+horizonFragment,true)});
 const m=new T.Mesh(g,mat);m.name='R39 headlands, visible-only offshore terrain';m.userData.sample=data.stats;
 m.userData.source=data;
 return m;
}

// The source is an open cliff scan, not a closed block. Shrink-wrap both real
// LODs onto the exact rendered ground. No detached vertical slice can remain:
// every rendered triangle is checked also at edges and its center, and any
// unsupported span is embedded or left to the original rock underneath.
function conform(source,surface,x,z,w,h,d,theta,ybase){
 const g=source.clone(),p=g.attributes.position,idx=g.index;
 const co=Math.cos(theta),si=Math.sin(theta),damp=new Float32Array(p.count);
 const rimMask=new Float32Array(p.count),baseNormal=new Float32Array(p.count*3),kind=new Float32Array(p.count).fill(1),tint=new Float32Array(p.count*3);
 const ridge=new T.Color(0x708449),normal=V();
 for(let i=0;i<p.count;i++){
  const u=p.getX(i),v=p.getZ(i),tex=p.getY(i),px=u*w*co+v*d*si,pz=-u*w*si+v*d*co;
  const y=surface(x+px,z+pz)-ybase;
  const rim=ease((.5-Math.abs(u))*11)*ease((.5-Math.abs(v))*11);
  const dx=surface(x+px+.24,z+pz)-surface(x+px-.24,z+pz);
  const dz=surface(x+px,z+pz+.24)-surface(x+px,z+pz-.24);
  normal.set(-dx,.48,-dz).normalize().toArray(baseNormal,i*3);
  rimMask[i]=rim;tint.set([ridge.r,ridge.g,ridge.b],i*3);
  p.setXYZ(i,px,y+rim*(.15+tex*Math.min(.52,h*.11))-(1-rim)*.24,pz);
 }
 const tests=[[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]];
 const at=i=>idx?idx.getX(i):i,n=idx?.count??p.count;
 for(let i=0;i<n;i+=3){
  const a=at(i),b=at(i+1),c=at(i+2);
  for(const [U,V,W] of tests){
   const sx=U*p.getX(a)+V*p.getX(b)+W*p.getX(c),sz=U*p.getZ(a)+V*p.getZ(b)+W*p.getZ(c);
   const y=U*p.getY(a)+V*p.getY(b)+W*p.getY(c)+ybase;
   const excess=y-surface(x+sx,z+sz)-.67;
   if(excess>0){damp[a]=Math.max(excess,damp[a]);damp[b]=Math.max(excess,damp[b]);damp[c]=Math.max(excess,damp[c]);}
  }
 }
 for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-damp[i]);
 const tris=[];
 for(let i=0;i<n;i+=3){
  let a=at(i),b=at(i+1),c=at(i+2);
  // Near-vertical slivers cannot contribute to a surface patch.
  const ax=p.getX(b)-p.getX(a),az=p.getZ(b)-p.getZ(a),bx=p.getX(c)-p.getX(a),bz=p.getZ(c)-p.getZ(a);
  const ny=az*bx-ax*bz;if(Math.abs(ny)<.002)continue;
  if(ny<0)[b,c]=[c,b];
  tris.push(a,b,c);
 }
 g.setIndex(tris);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 g.setAttribute('color',new T.BufferAttribute(tint,3));g.setAttribute('kind',new T.BufferAttribute(kind,1));
 g.setAttribute('rimMask',new T.BufferAttribute(rimMask,1));g.setAttribute('hostNormal',new T.BufferAttribute(baseNormal,3));
 return g;
}

function scanMaterial(host,source,active){
 // The rock geometry is already conformal. Give its surfaces the same
 // light, rock palette, and fog as the ravine, not a separate glTF key light.
 const support='varying vec2 lithoUV;varying float lithoRim;varying vec3 lithoNormal;\n';
 const vertex='attribute float rimMask;attribute vec3 hostNormal;\n'+support+
  host.vertexShader.replace('p=position;k=kind;rgb=color;','p=(modelMatrix*vec4(position,1.)).xyz;k=kind;rgb=color;lithoUV=uv;lithoRim=rimMask;lithoNormal=hostNormal;');
 const fragment=support+'uniform sampler2D lithoAlbedo;uniform float lithoActive;\n'+
  host.fragmentShader.replace('vec3 normal=normalize(cross(dFdx(p),dFdy(p)));',
   'vec3 normal=normalize(mix(lithoNormal,normalize(cross(dFdx(p),dFdy(p))),.10+.51*smoothstep(.14,.91,lithoRim)));').replace(
    'cover=max(cover,smoothstep(19.,45.,p.y));',`
     if(lithoRim>.03&&lithoActive>.0){
      vec3 tex=sqrt(max(vec3(0.),texture2D(lithoAlbedo,lithoUV).rgb));
      float stoneSignal=dot(tex,vec3(.29,.60,.11));
      float blend=smoothstep(.05,.90,lithoRim)*lithoActive;
      c*=mix(1.,.90+.17*stoneSignal,blend);
     }
     cover=max(cover,smoothstep(19.,45.,p.y));
    `);
 return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{...host.uniforms,
  lithoAlbedo:{value:source.map??host.uniforms.cliff.value},lithoActive:{value:active}},side:host.side});
}
const allRoads=Object.values(roads).flatMap(r=>r.points);
export function siteDistance(x,z){return Math.sqrt(allRoads.reduce((a,b)=>Math.min(a,(x-b.x)**2+(z-b.z)**2),Infinity))}
export async function dressIslands(scene,surface,host){
 const [full,lod,sierra]=await Promise.all([loadRock(near),loadRock(middle),host?addSierra(scene,surface,host):null]);
 const hiMat=host?scanMaterial(host,full[1],.92):full[1],loMat=host?scanMaterial(host,lod[1],.48):lod[1];
 const set=[],group=new T.Group();group.name='Three Islands - rooted scans and distant shore';scene.add(group);
 let min=Infinity;
 for(const [x,z,w,h,d,theta] of points){
  const ground=surface(x,z),margin=siteDistance(x,z)-.5*Math.hypot(w,d);
  if(!Number.isFinite(ground)||ground<2||margin<5.6)continue;
  const hi=conform(full[0],surface,x,z,w,h,d,theta,ground),lo=conform(lod[0],surface,x,z,w,h,d,theta,ground);
  const o=new T.Mesh(hi,hiMat);o.position.set(x,ground,z);min=Math.min(min,margin);group.add(o);set.push({o,hi,lo});
 }
 const far=host?foothills(host):null;if(far)group.add(far);
 let last={near:0,mid:0,far:0};
 const baselineFar=far?{geometry:far.geometry,material:far.material}:null;
 let headlandOpt=coastalLookEnabled(),headland=null;
 function checkHeadland(quality){
  if(!far)return;
  const enable=headlandOpt&&quality!=='low';
  if(enable&&!headland){
   const summary=buildHeadlandGeometry(far.userData.source,reliefGrid);
   const plants=canopyForHeadland(host,summary.shape);
   const material=researchHorizonMaterial(host,horizonVertex,horizonFragment);
   far.add(plants.row);
   headland={...summary,...plants,material,canopy:plants.stats,stats:summary.stats};
  }
  if(!headland)return;
  far.geometry=enable?headland.geo:baselineFar.geometry;
  far.material=enable?headland.material:baselineFar.material;
  headland.row.visible=enable;
 }
 function update(camera,quality){
  let a=0,b=0;for(const {o,hi,lo} of set){
   const d=o.position.distanceTo(camera.position);o.visible=d<(quality==='low'?63:130);if(!o.visible)continue;
   const high=d<(quality==='low'?12:40);[o.geometry,o.material]=high?[hi,hiMat]:[lo,loMat];if(high)a++;else b++;
  }
  // Frustum = only coarse gating; retain the actual shore silhouette across distance.
  checkHeadland(quality);sierra?.update(camera,quality);return last={near:a,mid:b,far:Number(far?.visible||false)};
 }
 return {update,setHeadland(on){if(typeof on==='boolean')headlandOpt=on;return headlandOpt;},headland(){return {requested:headlandOpt,active:!!headland?.row.visible,terrain:headland?.stats,canopy:headland?.canopy};},snapshot:()=>({...last,total:set.length,minRoadGap:min,sierra:sierra?.snapshot()??null,farLoaded:Boolean(far),horizon:far?.userData.sample??null,surfaceBound:true,unifiedSlopeLight:Boolean(host),
  sharpFaces:(full[0].index?.count??full[0].attributes.position.count)/3,
  broadFaces:(lod[0].index?.count??lod[0].attributes.position.count)/3})};
}
