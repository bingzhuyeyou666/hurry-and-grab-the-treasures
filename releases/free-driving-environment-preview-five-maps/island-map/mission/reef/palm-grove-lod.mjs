import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {embeddedBytes} from '../../embedded-assets.mjs'
import {bedAt,width,axis,crossovers} from './routes.mjs'
import christmas from './assets/reef-christmas-palm-study.glb'
import alexander from './assets/reef-alexander-palm-study.glb'
import christmasCanopy from './assets/reef-christmas-distance-crown.png'
import alexanderCanopy from './assets/reef-alexander-distance-crown.png'

const NEAR=22,BLEND=7,IMPOSTOR_START=32,IMPOSTOR_END=43,FAR=188;
const hash=(x,s)=>{const q=Math.sin(x*43.3+s*19.77)*92531.114;return q-Math.floor(q);};
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const material=(base,down,leaf)=>{
 const m=base.clone();
 m.roughness=.84;
 m.color.setRGB(1.04,1.11,.98);
 const id=(down?'far':'near')+(leaf?'-leaf':'-wood'),condition=down?(leaf?'if(ditherGate>=lodMix||ditherGate<imMix)discard;':'if(ditherGate>=lodMix)discard;'):'if(ditherGate<lodMix)discard;';
 // Complementary screen dither across a physical distance band. No new
 // render pass. Stock-tree fallback remains the actual old geometry.
 m.onBeforeCompile=s=>{
  s.vertexShader='varying float palmRange;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   palmRange=length((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz-cameraPosition);
  `);
  s.fragmentShader='varying float palmRange;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
   #include <alphatest_fragment>
   float lodMix=smoothstep(22.,29.,palmRange);
   float imMix=smoothstep(32.,43.,palmRange);
   float ditherGate=fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029)));
   ${condition}
  `);
 };
 m.customProgramCacheKey=()=> 'white-reef-scan-palm-'+id;
 return m;
};
function farCanopy(tex,count){
 tex.colorSpace=T.SRGBColorSpace;
 const g=new T.PlaneGeometry(1,1),data=new Float32Array(Math.max(1,count)*3);
 const slot=new T.InstancedBufferAttribute(data,3);
 g.setAttribute('palmShot',slot);
 const m=new T.MeshBasicMaterial({map:tex,alphaTest:.40,side:T.DoubleSide,color:0xfff9e7,toneMapped:false,depthWrite:true});
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 palmShot;varying vec3 palmViewShot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npalmViewShot=palmShot;');
  s.fragmentShader='varying vec3 palmViewShot;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 pixel=vec2(palmViewShot.x,1.-palmViewShot.y)*168.+4.+clamp(vMapUv,vec2(.003),vec2(.997))*160.;
    diffuseColor*=texture2D(map,pixel/vec2(1344.,336.));
  `).replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    float ditherGate=fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029)));
    if(ditherGate>=smoothstep(32.,43.,palmViewShot.z))discard;
  `);
 };
 m.customProgramCacheKey=()=> 'white-reef-palm-actual-atlas';
 const o=new T.InstancedMesh(g,m,Math.max(1,count));o.count=0;o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);
 o.name='Source palm, angular Blender canopy silhouette';return {o,slot};
}
export async function preparePalmGrove(scene,stockCollection,locations,visualSurface=(x,s,y)=>y){
 const root=new T.Group();root.name='White Reef — existing tree roots / scanned palms';root.visible=false;scene.add(root);
 const wanted=new URLSearchParams(globalThis.location?.search||'').get('reefScannedPalms')==='1';
 let requested=wanted,done=false,pending=null,error=null,near=0,far=0,silhouettes=0;
 const atlas=[],look=new T.Matrix4(),mid=new T.Vector3(),planeUp=new T.Vector3();
 const slots=[];
 const valid=locations.filter(a=>{
  const y=bedAt(a.x,a.s);
  if(y<.2)return false;
  if(a.s>0&&a.s<221&&['sand','bridge',...crossovers.map((_,i)=>'ramp'+i)].some(key=>Math.abs(a.x-axis(key,Math.min(a.s,212)))<width(key,a.s)+2.24))return false;
  return true;
 });
 // This set is also used to pick the stock batches in setup; preserve every
 // root that does not pass the original dry ground / road boundary conditions.
 const ids=new Set(valid.map(a=>a.key));
 // Recover closed silhouettes only in two wind-sheltered dry groves. Keep
 // salt flats sparse, use the real dry height and do not plant a road edge.
 const islands=[
  {x:-64,s:-43,rx:23,rz:33,n:12,y:.61},
  {x:-63,s:304,rx:23,rz:38,n:13,y:.61}
 ];
 const grown=[];
 for(const [z,g] of islands.entries()){
  let n=0;
  for(let i=0;i<360&&n<g.n;i++){
   const a=(i*2.39996322973)+1.59*z,rad=.15+.83*hash(i+1,g.s);
   const x=g.x+Math.cos(a)*g.rx*rad,s=g.s+Math.sin(a)*g.rz*rad,y=bedAt(x,s);
   if(y<g.y||![[-1.35,0],[1.35,0],[0,-1.35],[0,1.35]].every(([u,v])=>bedAt(x+u,s+v)>.47))continue;
   if(!isScannablePalm(x,s)||valid.concat(grown).some(b=>Math.hypot(b.x-x,b.s-s)<2.65))continue;
   if(!valid.some(b=>Math.hypot(b.x-x,b.s-s)<17.))continue;
   grown.push({x,s,y,h:(z===0?2.22:1.92)+hash(x,s)*1.57,lean:hash(s,x)-.5,key:'shelter-'+z+'-'+n++});
  }
 }

 const species=[[],[]];const q=new T.Quaternion(),up=new T.Vector3(0,1,0),matrix=new T.Matrix4;
 const pivot=new T.Vector3,extent=new T.Vector3;
 valid.concat(grown).forEach(a=>{
  const k=hash(a.x,a.s)>.53?1:0,rate=(a.h+.28)/(k?14.1:12.22),y=visualSurface(a.x,a.s,bedAt(a.x,a.s));
  const yaw=hash(a.lean,a.x)*6.2831853;
  q.setFromAxisAngle(up,yaw);pivot.set(a.x,y-.023,-a.s);extent.set(rate,rate,rate);matrix.compose(pivot,q,extent);
  species[k].push({position:pivot.clone(),matrix:matrix.clone(),originalKey:a.key,y,a,actualHeight:a.h+.28});
 });
 async function load(){
  const loader=new GLTFLoader();
  const assets=await Promise.all([christmas,alexander].map(a=>loader.parseAsync(embeddedBytes(a),'').then(a=>a.scene)));
  for(let k=0;k<2;k++){
   const asset=assets[k];asset.updateMatrixWorld(true);
   for(const part of ['w0','l0','w1','l1']){
    const child=asset.getObjectByName(part),lo=part[1]==='1';
    if(!child?.isMesh||!child.material.map||!child.geometry.attributes.uv)throw Error('Missing real palm atlas/geometry '+k+part);
    const shape=child.geometry.clone().applyMatrix4(child.matrixWorld);
    const mat=material(child.material,lo,part[0]==='l');
    if(part[0]==='l'){
     // Stretch around the actual bent crown's stem, not around the root;
     // the narrow bark is untouched. Increase broad feather coverage in LOD1.
     const a=shape.attributes.position,b=shape.attributes.normal;
     const trunk=k?.67:1.95,top=k?11.4:12.22;
     for(let i=0;i<a.count;i++){
      const y=a.getY(i),stem=trunk*Math.pow(clamp(y/top,0,1),1.31),w=1+(lo?.39:.21)*clamp((y/top-.43)/.57,.29,1);
      a.setX(i,stem+(a.getX(i)-stem)*w);a.setZ(i,a.getZ(i)*w);
      const nx=b.getX(i)/w,ny=b.getY(i),nz=b.getZ(i)/w,n=Math.hypot(nx,ny,nz)||1;b.setXYZ(i,nx/n,ny/n,nz/n);
     }
     shape.computeBoundingSphere();mat.alphaTest=.405;
    }
    const mesh=new T.InstancedMesh(shape,mat,Math.max(1,species[k].length));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.frustumCulled=false;
    mesh.name='PlantCatalog '+part;mesh.receiveShadow=true;mesh.castShadow=lo;
    root.add(mesh);slots.push({k,part,lo,mesh});
   }
  }
  const tex=new T.TextureLoader(),textures=await Promise.all([christmasCanopy,alexanderCanopy].map(u=>tex.loadAsync(u)));
  for(let k=0;k<2;k++){const glyph=farCanopy(textures[k],species[k].length);root.add(glyph.o);atlas.push(glyph);}
  done=true;
 }
 const set=on=>{
  requested=!!on;
  if(requested&&!pending)pending=load().catch(e=>{error=e?.message??String(e)});
  return requested?pending:Promise.resolve();
 };
 if(wanted)void set(true);
 return {ids,set,update(camera,quality){
  const active=requested&&done&&quality!=='low';
  root.visible=active;near=far=silhouettes=0;
  for(const o of stockCollection)o.visible=!active;
  if(!active)return;
  const close=[[],[]],stand=[[],[]],stems=[[],[]],views=[[],[]];
  for(let k=0;k<2;k++)for(const a of species[k]){
   const d=a.position.distanceTo(camera.position);
   if(d<NEAR+BLEND)close[k].push(a);
   if(d>NEAR&&d<IMPOSTOR_END)stand[k].push(a);
   if(d>NEAR&&d<FAR)stems[k].push(a);
   if(d>IMPOSTOR_START&&d<FAR)views[k].push({a,d});
  }
  near=close[0].length+close[1].length;far=stand[0].length+stand[1].length;
  for(let k=0;k<2;k++){
   const {o,slot}=atlas[k];o.count=views[k].length;silhouettes+=o.count;
   for(const [i,{a,d}] of views[k].entries()){
    mid.set(a.position.x,a.position.y+a.actualHeight*.48,a.position.z);
    const x=camera.position.x-mid.x,z=camera.position.z-mid.z,yd=camera.position.y-mid.y;
    const raw=Math.atan2(-z,x),col=(Math.round(raw/(Math.PI/4))+8)%8,elevation=Math.atan2(yd,Math.hypot(x,z)),row=elevation>.509?1:0;
    look.lookAt(camera.position,mid,up);q.setFromRotationMatrix(look);
    // Keep the baked projected root at the same location as the 3D trunk
    // when switching the elevation ring. Stems themselves are never billboards.
    const bakedTilt=(row?47:11)*Math.PI/180;
    planeUp.setFromMatrixColumn(look,1);
    mid.addScaledVector(planeUp,a.actualHeight*.48*(Math.cos(bakedTilt)-Math.cos(elevation)));
    extent.set(a.actualHeight*1.16*1.09,a.actualHeight*1.16,1);
    matrix.compose(mid,q,extent);o.setMatrixAt(i,matrix);slot.setXYZ(i,col,row,d);
   }
   o.instanceMatrix.needsUpdate=true;slot.needsUpdate=true;
  }
  for(const {k,part,lo,mesh} of slots){
   const data=lo?(part[0]==='w'?stems[k]:stand[k]):close[k];mesh.count=data.length;mesh.visible=!!mesh.count;
   for(let i=0;i<data.length;i++)mesh.setMatrixAt(i,data[i].matrix);
   mesh.instanceMatrix.needsUpdate=true;
  }
 },stats:()=>({requested,active:root.visible,error,near,far,silhouettes,count:valid.length,additional:grown.length,additionalMin:Math.min(...grown.map(a=>a.y)),minBed:Math.min(...valid.map(a=>bedAt(a.x,a.s))),nearBand:[NEAR,NEAR+BLEND],farLimit:FAR,realStemsAtDistance:true,stemInstances:root.visible?atlas.reduce((n,x)=>n+x.o.count,0):0})};
}
export function isScannablePalm(x,s){
 const y=bedAt(x,s);
 if(y<.2)return false;
 if(s>0&&s<221&&['sand','bridge',...crossovers.map((_,i)=>'ramp'+i)].some(key=>Math.abs(x-axis(key,Math.min(s,212)))<width(key,s)+2.24))return false;
 return true;
}
