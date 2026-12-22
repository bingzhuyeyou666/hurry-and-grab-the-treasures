import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {embeddedBytes} from '../embedded-assets.mjs'
import assets,{fingerprints} from './treasure-assets/catalog.generated.js'

const V=T.Vector3, clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export async function loadSpecimens(){
 const loader=new GLTFLoader(),variants=await Promise.all(Object.entries(assets).map(async ([id,src])=>{
  const gltf=await loader.parseAsync(embeddedBytes(src),'');
  const root=gltf.scene;
  root.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(root,true),size=box.getSize(new V()),center=box.getCenter(new V());
  let meshes=0,triangles=0;
  root.traverse(o=>{if(o.isMesh){meshes++;triangles+=((o.geometry.index?.count??o.geometry.attributes.position.count)/3)|0}});
  const marker=root.getObjectByName('display_anchor');
  if(!marker||!meshes||box.isEmpty()||!Number.isFinite(size.length()))throw Error('追缉实物模型不完整：'+id);
  return [id,{id,root,size,center,base:box.min.y,meshes,triangles,fingerprint:fingerprints[id]}]
 }))
 return new Map(variants)
}
function cloneNormalized(spec,maxSize){
 const group=new T.Group(),model=spec.root.clone(true);
 const scale=maxSize/Math.max(...spec.size.toArray()),a=spec.center;
 group.name='treasure:'+spec.id;group.userData.targetId=spec.id;
 model.scale.setScalar(scale);
 model.position.set(-a.x*scale,-spec.base*scale,-a.z*scale);
 group.add(model)
 return group
}
const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.72,...opts})
const amber=0xffbd66,teal=0x8bded8;
const cargoPlank=mat(0x20333b,{roughness:.48,metalness:.44}),cargoClamp=mat(0x7a5a37,{roughness:.44,metalness:.58})
const unitBox=new T.BoxGeometry(1,1,1);
function box(node,material,x,y,z,w,h,d){
 const o=new T.Mesh(unitBox,material);o.position.set(x,y,z);o.scale.set(w,h,d);node.add(o);return o
}
function cylinder(node,material,top,bottom,height,x,y,z){
 const o=new T.Mesh(new T.CylinderGeometry(top,bottom,height,48),material);
 o.position.set(x,y,z);node.add(o);return o
}
export function makeCargo(specimens){
 const root=new T.Group(),holder=new T.Group();root.name='pursuit-cargo';root.add(holder);root.visible=false;
 box(root,cargoPlank,0,-.064,0,.34,.045,.365);
 for(const x of [-1,1])for(const z of [-1,1]){
  box(root,cargoClamp,.158*x,-.043,.169*z,.052,.085,.047)
 }
 const goods=new Map([...specimens].map(([id,s])=>[id,cloneNormalized(s,.358)]));
 let selected=null;
 function set(id){
  if(id===selected)return;
  selected=goods.has(id)?id:null;holder.clear();
  if(selected){const o=goods.get(selected);o.position.y=-.039;holder.add(o)}
 }
 function snapshot(){
  const a=specimens.get(selected);
  return {id:selected,visible:root.visible&&!!a,meshes:a?.meshes??0,sha256:a?.fingerprint??null,
   position:root.position.toArray().map(x=>+x.toFixed(4)),scale:root.scale.x}
 }
 return {root,set,snapshot}
}
export function makeVault(specimens){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.032,42);
 const dark=0x0e2730;
 scene.background=new T.Color(dark);scene.fog=new T.Fog(dark,10,22);
 const floor=mat(0x223c43,{roughness:.69}),rim=mat(0x25323a,{metalness:.48,roughness:.46}),
 deep=mat(0x112631),patina=mat(0x375358),cream=mat(0x8d8876,{roughness:.54}),
 alloy=mat(0xb28452,{metalness:.62,roughness:.48}),
 warm=mat(amber,{emissive:0xdc8331,emissiveIntensity:.72}),
 cool=mat(teal,{emissive:0x44a297,emissiveIntensity:.51});
 const modelStand=new T.Group(),room=new T.Group();scene.add(room,modelStand);
 // An indoor chart room adjacent to the game dock, not a second navigable map.
 box(room,deep,0,-.11,-.10,11.9,.20,12.1);box(room,floor,0,0,-.1,9.98,.038,11.5);
 box(room,alloy,0,.026,1.70,9.9,.013,.027);box(room,patina,0,.024,2.72,9.92,.012,.019);
 for(const x of [-3.8,3.8]){
  box(room,patina,x,.026,-.54,.024,.011,11);box(room,cream,x+Math.sign(x)*.12,.025,-.54,.017,.012,11);
  box(room,rim,x,2.17,-3.52,.16,4.34,.22);
  box(room,warm,x,.98,-3.38,.026,.38,.021);
 }
 box(room,deep,0,2.38,-3.63,11,4.76,.32);
 for(const x of [-5.03,-2.53,-1.61,1.61,2.53,5.03]){
  box(room,x===-1.61||x===1.61?rim:patina,x,1.98,-3.388,.07,3.81,.27)
 }
 box(room,patina,0,3.93,-3.3,10.1,.13,.33);
 box(room,alloy,0,3.78,-3.29,10.04,.035,.337)
 box(room,cream,0,.52,-3.386,10.04,.036,.23);
 const backdrop=new T.Mesh(new T.PlaneGeometry(3.13,2.62),new T.ShaderMaterial({
  uniforms:{},vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 tex;
   void main(){float h=tex.y, x=tex.x; vec3 c=mix(vec3(.07,.18,.23),vec3(.22,.40,.44),smoothstep(.02,.82,h));
    c=mix(c,vec3(.69,.54,.35),.55*exp(-pow((h-.47)*7.,2.)));
    float ridge=.44+.04*sin(x*14.)+.026*sin(x*29.)+.017*cos(x*46.);
    if(h<ridge)c=mix(c,vec3(.05,.11,.145),.73);
    if(h<.37)c=mix(c,vec3(.19,.34,.37),.38);
    float band=sin(550.*h+25.*x)*sin(x*24.+h*7.);
    c+=vec3(.048,.043,.026)*band*clamp((.39-h)*2.,0.,.5);
    c=mix(c*.79,c,1.-pow(length((tex-.5)*vec2(1.,1.3)),1.4));gl_FragColor=vec4(c,1.);
   }`
 }));
 backdrop.position.set(0,2.15,-3.44);room.add(backdrop)
 for(const x of [-.53,.53])box(room,rim,x,2.15,-3.375,.04,2.655,.045)
 for(const y of [1.21,3.47])box(room,alloy,0,y,-3.352,3.2,.064,.075)
 for(const x of [-2.83,2.83]){
  box(room,deep,x,.34,-3.00,1.48,.62,.92);box(room,patina,x,.69,-3.01,1.51,.07,.95);
  for(let k=0;k<6;k++){
   const xx=x-.46+k*.182;
   box(room,rim,xx,.44,-2.525,.126,.22,.045);
   box(room,alloy,xx,.47,-2.497,.037,.022,.022);
  }
  box(room,cool,x,.739,-2.54,.87,.018,.023)
 }
 // Stepped plinth with a broad, lit rim and a clean silhouette against the window.
 cylinder(room,rim,.91,1.02,.133,0,.081,0);
 cylinder(room,alloy,.87,.91,.037,0,.161,0);
 cylinder(room,deep,.687,.794,.51,0,.422,0);
 cylinder(room,rim,.768,.712,.071,0,.704,0);
 cylinder(room,alloy,.77,.77,.022,0,.754,0);
 cylinder(room,patina,.74,.78,.032,0,.777,0);
 const ring=new T.Mesh(new T.TorusGeometry(.686,.009,6,96),warm);ring.rotation.x=-Math.PI/2;ring.position.y=.798;room.add(ring)
 box(room,deep,0,.386,.697,.33,.118,.057);
 box(room,warm,0,.412,.728,.268,.015,.008);
 box(room,alloy,0,.366,.729,.126,.009,.006);
 modelStand.position.y=.800;
 const displayed=new Map([...specimens].map(([id,s])=>[id,cloneNormalized(s,1.04)]));
 const hemi=new T.HemisphereLight(0xdfedef,0x766454,2.13);
 const key=new T.DirectionalLight(0xffe6bf,2.25);key.position.set(2.4,4.4,3.6);
 const fill=new T.DirectionalLight(0xa5e9f0,1.11);fill.position.set(-2.7,2.1,-2);
 scene.add(hemi,key,fill);
 let selection=null,mode='none';
 function prepare({id,access,orbit=0,width,height,clock=0,reduce=false}){
  mode=access||'none';const wanted=access==='catalog-locked'?null:displayed.has(id)?id:null;
  if(wanted!==selection){selection=wanted;modelStand.clear();if(selection)modelStand.add(displayed.get(selection))}
  const owned=mode==='owned',idle=reduce?0:Math.sin(clock*.31)*.075;
  // Keep the existing exhibit and room framed; turn the displayed object on its own vertical axis.
  modelStand.rotation.y=idle-(owned?orbit:0);
  const a=(owned?0:clamp(orbit,-.96,.96))-.22,r=3.14*Math.max(1,1.55*height/width);
  camera.position.set(Math.sin(a)*r,1.84,Math.cos(a)*r);
  camera.lookAt(0,1.18,0);
  const portrait=width<=600&&height>=width;
  camera.setViewOffset(width,height,portrait?0:-width*.153,height*(portrait?.18:.015),width,height);
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 const clear=()=>{if(selection){selection=null;modelStand.clear()}mode='none'};
 const snapshot=()=>{const a=specimens.get(selection);return {id:selection,mode,visible:!!a,meshes:a?.meshes??0,sha256:a?.fingerprint??null}}
 return {scene,camera,prepare,clear,snapshot,active:()=>mode!=='none'}
}
