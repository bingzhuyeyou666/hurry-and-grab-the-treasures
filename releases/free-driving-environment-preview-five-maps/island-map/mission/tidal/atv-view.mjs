import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import high from './assets/trail-atv.glb'
import hero from './assets/hero-atv.glb'
import {SCALE,WHEEL_NAMES} from './atv-physics.mjs'
import {V} from './routes.mjs'
import {bindATVCluster} from './atv-physical-cluster.mjs'
import {trialSolids,GATE_S,SLOT_X,TRIAL_DETOUR_X,ATV_GATE_GUIDE} from './atv-course.mjs'
const v=(...a)=>new T.Vector3(...a);
const paint=(color,roughness=.66)=>new T.MeshStandardMaterial({color,roughness});
export async function bindATV(scene,unpack=x=>x.buffer){
 const loader=new GLTFLoader;
 const [machine,rider]=await Promise.all([high,hero].map(p=>loader.parseAsync(unpack(p),'').then(g=>g.scene)));
 for(const o of [machine,rider]){
  scene.add(o);o.visible=false;o.scale.setScalar(SCALE);
  o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}})
 }
 const get=n=>machine.getObjectByName(n);
 const wheels=WHEEL_NAMES.map(get), origins=wheels.map(w=>w.position.clone()),saddle=get('seat_driver');
 const instrument=bindATVCluster(machine);
 const q=new T.Quaternion;
 function seat(){
  saddle.getWorldQuaternion(q);
  return {p:saddle.getWorldPosition(v()).add(v(0,.013,0).applyQuaternion(q)),q:q.clone(),scale:SCALE}
 }
 return {
  machine,rider,seat,instrument,
  hide(){machine.visible=rider.visible=false},
  place(p,atv=null,mounted=false){
   machine.visible=true;machine.position.set(p.x,p.y,p.z);
   machine.rotation.set(0,p.yaw??0,0,'YXZ');
   wheels.forEach((o,i)=>{
    o.position.copy(origins[i]);o.position.y+=(atv?.support?.[i]?.travel??0)/SCALE;
    o.rotation.set(-(atv?.spin??0),i<2?atv?.turn??0:0,0,'YXZ')
   });
   machine.updateMatrixWorld(true);
   rider.visible=mounted;
   if(mounted){const s=seat();rider.position.copy(s.p);rider.quaternion.copy(s.q);rider.updateMatrixWorld(true)}
  }
 }
}
export function buildTrialGate(scene){
 const group=new T.Group;scene.add(group);
 const rust=paint(0xb84930),cream=paint(0xffecb2),charcoal=paint(0x28383b),teal=paint(0x236a6c);
 function block(w,h,d,x,y,z,mat,receive=true){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=receive;mesh.receiveShadow=receive;group.add(mesh);return mesh}
 for(const o of trialSolids){
  const c=o.center,h=o.half;
  block(h.x*2,h.y*2,h.z*2,c.x,c.y,c.z,o.id.endsWith('lintel')?teal:rust);
 }
 // All overlaid markings are decals or thin trims outside the playable opening.
 const front=-GATE_S+1.209;
 function label(x,y,z,w,h,word,sub,bg){
  const canvas=document.createElement('canvas');canvas.width=420;canvas.height=170;
  const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,420,170);
  c.strokeStyle='#fff5d7';c.lineWidth=8;c.strokeRect(9,9,402,152);
  c.fillStyle='#fff6d7';c.font='900 75px sans-serif';c.textAlign='center';c.fillText(word,210,89);
  c.font='700 40px sans-serif';c.fillText(sub,210,141);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  panel.position.set(x,y,z);group.add(panel)
 }
 label(SLOT_X,V+1.364,front,1.02,.125,'ATV','左 · 窄道','#1b5c62');
 label(-8.27,V+.75,front,.81,.36,'→','皮卡绕行','#793521');
 for(const [x,sgn,mat] of [[SLOT_X,-1,cream],[TRIAL_DETOUR_X,1,teal]]){
  for(let k=0;k<4;k++){
   const z=-GATE_S+3.4+k*1.25;
   block(.32,.006,.11,x,V+.005,z,mat,false);
   const l=block(.18,.006,.10,x-.055,V+.006,z-.054,mat,false);l.rotation.y=.67;
   const r=block(.18,.006,.10,x+.055,V+.006,z-.054,mat,false);r.rotation.y=-.67
  }
  const y=V+.018;
  for(const d of [-ATV_GATE_GUIDE.half,ATV_GATE_GUIDE.half])block(.022,.008,ATV_GATE_GUIDE.length,x+d,y,-ATV_GATE_GUIDE.s,charcoal,false)
 }
 return group
}
