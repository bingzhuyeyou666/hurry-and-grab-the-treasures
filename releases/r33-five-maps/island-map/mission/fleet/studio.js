import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import air from './air-A.glb'
import moto from './road-moto.glb'
import truck from './pickup-v04.glb'
import ski from './water-ski.glb'
const files=[air,truck,moto,ski],title=['01　云隼飞行器','02　敞篷皮卡','03　公路摩托','04　单人摩托艇'];
const canvas=document.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96
const glTF=new GLTFLoader()
const views=[]
let theta=0,pitch=0,drag=null
async function start(){
 const loaded=await Promise.all(files.map(data=>glTF.parseAsync(Uint8Array.from(atob(data),v=>v.charCodeAt(0)).buffer,'')));
 for(let j=0;j<loaded.length;j++){
  const model=loaded[j].scene,scene=new T.Scene();
  const b=new T.Box3().setFromObject(model),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3())
  const m=new T.Group();m.add(model);model.position.sub(center);scene.add(m)
  const hemi=new T.HemisphereLight(0xfff0e3,0xd4e3f9,2.0);scene.add(hemi);
  for(let [c,e,x,y,z] of [[0xfff2dd,2.75,8,11,-7],[0xe0f0ff,1.7,-9,5,3],[0xe9ebfe,.85,-4,2,-13]]){const d=new T.DirectionalLight(c,e);d.position.set(x,y,z);scene.add(d);}
  const dx=Math.max(size.x,size.z),camera=new T.PerspectiveCamera(38,1,.024,200)
  const shadow=new T.Mesh(new T.CircleGeometry(dx*.77,64),new T.MeshBasicMaterial({color:0x202430,opacity:.065,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-size.y*.5+.014;shadow.scale.y=.47;scene.add(shadow)
  scene.background=new T.Color(0xd3c8c5)
  views.push({model:m,scene,camera,dx,label:title[j]});
 }
 document.querySelector('#state').textContent='拖动查看四种模型 · 双击回到初始视角'
 document.querySelectorAll('label').forEach((l,j)=>l.textContent=views[j].label)
 fit()
 document.body.dataset.ready='true'
}
function fit(){
 const w=innerWidth,h=innerHeight-60;renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(w,h);renderer.setScissorTest(true)
 views.forEach(({model,scene,camera,dx},i)=>{
  const col=i%2,row=i<2?1:0,gap=2,sw=w/2-gap,sh=h/2-gap
  model.rotation.y=theta;model.rotation.x=pitch*.16
  camera.aspect=sw/sh
  const loc=[[-1.15,.88,-1.25],[-1.37,.44,-.94],[-1.50,.38,-.65],[-1.48,.38,-.71]][i];
  camera.position.set(...loc.map(n=>n*dx))
  camera.lookAt(0,0,0);camera.updateProjectionMatrix()
  renderer.setViewport(col*w/2+1,row*h/2+1,sw,sh);
  renderer.setScissor(col*w/2+1,row*h/2+1,sw,sh);renderer.render(scene,camera)
 })
}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]})
canvas.addEventListener('pointermove',e=>{if(drag){theta+=(e.clientX-drag[0])*.009;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-drag[1])*.009));drag=[e.clientX,e.clientY];fit()}})
for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>drag=null)
canvas.addEventListener('dblclick',()=>{theta=pitch=0;fit()})
addEventListener('resize',fit)
start().catch(e=>{document.querySelector('#state').textContent=e.message;console.error(e)})
