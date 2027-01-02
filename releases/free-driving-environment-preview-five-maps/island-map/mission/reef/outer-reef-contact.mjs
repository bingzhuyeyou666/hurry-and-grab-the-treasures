import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {embeddedBytes} from '../../embedded-assets.mjs'
import rock from '../relief/assets/valley-rock-mid.glb'
import {contacts,contactFit} from './outer-reef-contact-layout.mjs'
import {boulderBanks55,blockFit55} from './cape-blocks-r55.mjs'
import {buildCastWater56} from './reef-cast-water-r56.mjs'

export async function addOuterReefContact(scene, beforeDispose=null){
 const g=(await new GLTFLoader().parseAsync(embeddedBytes(rock),'')).scene;
 let source;
 g.traverse(m=>{if(m.isMesh&&!source)source=m});
 if(!source)throw Error('Missing existing CC0 raised reef');
 const geo=source.geometry;geo.computeBoundingBox();
 const origin=geo.attributes.position,min=geo.boundingBox.min,size=geo.boundingBox.getSize(new T.Vector3());
 const finished=[];
 for(const site of contacts){
  const copy=geo.clone(),pos=copy.attributes.position;
  for(let i=0;i<pos.count;i++){
   const u=(origin.getX(i)-min.x)/size.x,v=(origin.getY(i)-min.y)/size.y,w=(origin.getZ(i)-min.z)/size.z;
   const p=contactFit(site,u,v,w);
   pos.setXYZ(i,p.x,p.y,-p.s)
  }
  if(site.flip){
   const a=copy.index.array;
   for(let i=0;i<a.length;i+=3){const j=a[i+1];a[i+1]=a[i+2];a[i+2]=j;}
  }
  copy.deleteAttribute('tangent');copy.computeVertexNormals();finished.push(copy)
 }
 const joined=mergeGeometries(finished);for(const f of finished)f.dispose();
 if(!joined)throw Error('Raised reef scan join failed');
 joined.computeBoundingSphere();
 // The donor has already been decoded by the existing reef contact.
 // Vary physical bodies, do not project or duplicate the photo textures.
 const shells=[[],[]];
 for(const o of boulderBanks55){
  const fit=new T.BufferGeometry();
  const p=new Float32Array(origin.count*3);
  for(let i=0;i<origin.count;i++){
   const u=(origin.getX(i)-min.x)/size.x,v=(origin.getY(i)-min.y)/size.y,w=(origin.getZ(i)-min.z)/size.z;
   const q=blockFit55(o,u,v,w);p.set([q.x,q.y,-q.s],i*3);
  }
  fit.setAttribute('position',new T.BufferAttribute(p,3));
  fit.setAttribute('uv',geo.attributes.uv.clone());
  fit.setIndex(geo.index.clone());fit.computeVertexNormals();
  shells[o[0]>0?0:1].push(fit);
 }
 const banks=shells.map(group=>{
  const g=mergeGeometries(group);for(const geom of group)geom.dispose();
  if(!g)throw Error('Original read-only CC0 cay source could not be joined');
  g.computeBoundingSphere();return g;
 });
 const mat=terrainMaterial(source.material.clone(),'stone');mat.side=T.DoubleSide;mat.metalness=0;mat.roughness=.93;mat.normalScale.set(.62,.62);
 mat.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wetRock42;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nwetRock42=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wetRock42;')
   .replace('#include <map_fragment>',[
    '#include <map_fragment>',
    'float shade=dot(diffuseColor.rgb,vec3(.23,.66,.11));',
    'float strata=.87+.13*smoothstep(.10,.31,shade);',
    'vec3 limestone=mix(vec3(.37,.374,.295),vec3(.81,.748,.551),smoothstep(.018,.29,shade))*strata;',
    'float wet=1.-smoothstep(.072,.53+.12*sin(wetRock42.x*3.1+wetRock42.z*2.72),wetRock42.y);',
    'diffuseColor.rgb=limestone*mix(vec3(1.),vec3(.56,.62,.49),wet);'
   ].join('\n'))
 };
 mat.customProgramCacheKey=()=> 'real outer reef rock with wetted original waterline 42';
 const m=new T.Mesh(joined,mat);m.name='Existing reef-352 · Rock Face 02 true scan / Poly Haven CC0';
 m.receiveShadow=true;m.castShadow=false;scene.add(m);
 for(const [i,g] of banks.entries()){
  const o=new T.Mesh(g,mat);o.name='Reef outer chalk backs '+i+' · same real Rock Face 02 CC0';
  o.receiveShadow=true;scene.add(o);
 }
 if(beforeDispose)await beforeDispose(source);
 geo.dispose();
 return buildCastWater56([joined,banks[0]]);
}
