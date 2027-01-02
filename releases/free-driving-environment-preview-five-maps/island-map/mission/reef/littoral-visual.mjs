import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {embeddedBytes} from '../../embedded-assets.mjs'
import {bedAt} from './routes.mjs'
import {reefVisualMarkers63} from './marker-contact-r63.mjs'
import shader from './littoral-world.glsl'
import limestone from '../../coast-study-assets/eroded-limestone.glb'
import sand from '../../coast-study-assets/coast-sand.jpg'
import bump from '../../coast-study-assets/coast-sand-normal.jpg'
const sites=[{x:11.2,s:347,w:3.77,d:4.18,h:.93,yaw:.10},{x:17,s:369.5,w:3.57,d:4.25,h:.91,yaw:-.47}];
const keepout=reefVisualMarkers63();
export function reefLittoral(scene,land){
 const group=new T.Group();group.name='White Reef inner sandbank: exposure-only limestone';group.visible=false;scene.add(group);
 const dummy=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1);
 const uniforms={reefShelfOn:{value:0},reefShelfExtent:{value:new T.Vector4(14.2,356,11,23.5)},reefShelfSand:{value:dummy},reefShelfBump:{value:dummy}};
 const wanted=new URLSearchParams(globalThis.location?.search||'').get('reefCoastalStudy')==='1';
 let requested=wanted,promise=null,ready=false,lastError=null;const samples=[];
 const prior=land.onBeforeCompile.bind(land);
 land.onBeforeCompile=(s,...args)=>{
  prior(s,...args);Object.assign(s.uniforms,uniforms);
  s.vertexShader='varying vec3 reefShelfW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nreefShelfW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 reefShelfW;\n'+shader+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec2 reefP=vec2(reefShelfW.x,-reefShelfW.z);
   const vec3 paleSand=vec3(.57,.53,.405);
   float coastWeight=shelfAt(reefP);
   if(coastWeight>.001){
    vec2 uv=shelfUV(reefP);
    vec3 photo=texture2D(reefShelfSand,uv).rgb;
    float drying=smoothstep(.021,.283,reefShelfW.y-.034*(photo.r-.4));
    float slopeSand=.73+.27*drying;
    // On the real shore, damp sand loses its pale diffuse shoulder.
    vec3 bedColor=mix(vec3(.31,.302,.239),paleSand,drying)+photo*.58;
    diffuseColor.rgb=mix(diffuseColor.rgb,bedColor*slopeSand,coastWeight*.81);
    roughnessFactor=mix(roughnessFactor,mix(.53,.92,drying),coastWeight*.61);
   }`);
 };
 land.customProgramCacheKey=()=> 'reef-local-signed-littoral-standard';
 async function prepare(){
  const tx=new T.TextureLoader();
  const [glb,a,b]=await Promise.all([new GLTFLoader().parseAsync(embeddedBytes(limestone),''),tx.loadAsync(sand),tx.loadAsync(bump)]);
  a.colorSpace=T.SRGBColorSpace;b.colorSpace=T.NoColorSpace;
  for(const t of [a,b])t.wrapS=t.wrapT=T.RepeatWrapping;
  uniforms.reefShelfSand.value=a;uniforms.reefShelfBump.value=b;
  glb.scene.updateMatrixWorld(true);let rock;
  glb.scene.traverse(o=>{if(!rock&&o.isMesh)rock=o;});
  if(!rock?.material?.map)throw Error('Approved erosion scan unavailable');
  const template=rock.geometry.clone().applyMatrix4(rock.matrixWorld);template.computeBoundingBox();
  const ext=template.boundingBox.getSize(new T.Vector3()),c=template.boundingBox.getCenter(new T.Vector3()),y0=template.boundingBox.min.y;
  const m=terrainMaterial(rock.material.clone(),'stone');
  m.roughness=.87;m.metalness=0;m.color.setRGB(1.08,1.09,1.08);m.normalScale?.setScalar(.71);
  // Use the real eroded scan normal/albedo, calibrated to the lagoon's visible limestone.
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float limestoneL=dot(diffuseColor.rgb,vec3(.29,.58,.13));
    vec3 chalk=vec3(.50,.47,.389)*(.71+.29*smoothstep(.08,.47,limestoneL));
    diffuseColor.rgb=mix(diffuseColor.rgb,chalk,.42);
   `);};
  m.customProgramCacheKey=()=>'white-reef-shelf-chalk-scan';
  for(const q of sites){
   let minDry=Infinity,minBuoy=Infinity,minFoot=Infinity,contact=0;
   const g=template.clone(),p=g.attributes.position;
   const co=Math.cos(q.yaw),si=Math.sin(q.yaw);
   for(let i=0;i<p.count;i++){
    const k=(p.getY(i)-y0)/ext.y,dx=(p.getX(i)-c.x)/ext.x*q.w,dz=(p.getZ(i)-c.z)/ext.z*q.d;
    const x=q.x+dx*co+dz*si,s=q.s-dx*si+dz*co;
    const bed=bedAt(x,s),y=bed+k*q.h-.069;
    minDry=Math.min(minDry,bed);
    if(k<.12)minFoot=Math.min(minFoot,y-bed);
    if(Math.abs(y-bed)<.075)contact++;
    for(const marker of keepout) minBuoy=Math.min(minBuoy,Math.hypot(marker.x-x,marker.s-s)-marker.base);
    p.setXYZ(i,x,y,-s);
   }
   if(minDry<.094||minBuoy<.83||!contact||minFoot>0){g.dispose();continue}
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
   samples.push({...q,minDry,minBuoy,minFoot,contact,triangles:(g.index?.count??g.attributes.position.count)/3});
  }
  template.dispose();if(samples.length<2)throw Error('Dry terrain fit or marker clearance failed');
  ready=true;
 }
 const setStudy=on=>{
  requested=!!on;
  if(requested&&!promise)promise=prepare().catch(e=>{lastError=e?.message??String(e)});
  return requested?promise:Promise.resolve();
 };
 if(wanted)void setStudy(true);
 return {uniforms,setStudy,active:()=>group.visible,update(quality){
  group.visible=requested&&ready&&quality!=='low';uniforms.reefShelfOn.value=+group.visible;
 },stats:()=>({active:group.visible,ready,lastError,samples})};
}
