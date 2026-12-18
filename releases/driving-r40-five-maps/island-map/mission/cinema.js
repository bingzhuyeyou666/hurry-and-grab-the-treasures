import * as T from 'three'
import {startFor,ease,clamp} from './transfer.mjs'
import {dockStart,dockPlankY} from './apron.js'
const V=T.Vector3, Y=new V(0,1,0), PI=Math.PI
export const viewpoint=(out,o,x,y,z)=>out.set(x,y,z).applyQuaternion(o.quaternion).add(o.position)
export const facing=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
const box=(g,n,m,x,y,z,w,h,d)=>{
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.name=n;o.position.set(x,y,z);g.add(o);return o;
};
export function transferScenery(scene,launches,landMat) {
 const paint=(c)=>new T.MeshStandardMaterial({color:c,roughness:.96});
 // Author the short connection in the same world coordinates and shader as
 // the original pier so lighting and surface palette agree in every weather.
 const plank=(g,name,color,x,y,z,w,h,d)=>{
   const geometry=new T.BoxGeometry(w,h,d).translate(x,y,z),n=geometry.attributes.position.count
   const {r,g:green,b}=new T.Color(color);
   const c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=r;c[i*3+1]=green;c[i*3+2]=b}
   geometry.setAttribute('color',new T.BufferAttribute(c,3));geometry.setAttribute('kind',new T.BufferAttribute(new Float32Array(n),1));
   const m=new T.Mesh(geometry,landMat);m.name=name;g.add(m);return m;
 }
 for(const [x,z] of launches){
   const end=z-.99,from=dockStart,span=end-from,center=(end+from)/2;
   if(span<=0)continue;
   const g=new T.Group();g.name='Wooden pier finger';
   const timber=[0xdeaa69,0xe6b271,0xd9a363,0xe9b66c,0xe1ad69];
   plank(g,'Timber footing',0xad6d47,x,.305,center,1.04,.293,span);
   for(let k=0,n=Math.ceil(span/.19);k<n;k++){
     const step=span/n,zz=from+(k+.5)*step,top=dockPlankY(zz,end);
     plank(g,'Continuous pier plank',timber[k%timber.length],x,top-.05,zz,1.09,.093,step-.0045);
     if(k%3===0)for(const side of [-1,1])plank(g,'Recessed dowel',0x805e45,x+side*.441,top-.002,zz,.027,.007,.022);
   }
   for(const side of [-1,1]){
     plank(g,'Side wood trim',0xb88957,x+side*.52,.456,center,.07,.089,span);
     for(let z0=from+.12;z0<end-.09;z0+=.57)plank(g,'Rubber fender',0x58463a,x+side*.545,.368,z0,.051,.154,.127);
   }
   scene.add(g);
 }
 // Thin paved insert: colored to the existing runway rather than a raised green rectangle.
 return [1,2].map(k=>{
   const g=new T.Group();g.name='Roadside boarding paint';
   box(g,'Low asphalt apron edge',paint(0x424958),0,-.019,0,k===2?1.94:1.48,.037,k===2?1.64:1.34);
   box(g,'Flush guide edge',paint(0xb4a678),-.64,.002,0,.019,.005,.98);
   g.visible=false;scene.add(g);return g;
 });
}
export function seatXform(car,seat,scale){
 const q=seat.getWorldQuaternion(new T.Quaternion());
 return {p:seat.getWorldPosition(new V()).add(new V(0,.013,0).applyQuaternion(q)),q,scale};
}
export const seatLocal=(out,s,data)=>out.fromArray(data).multiplyScalar(s.scale).applyQuaternion(s.q).add(s.p);
export const initialBoot=(s,name)=>seatLocal(new V(),s,startFor[name])
export function poseOnSeat(actor,s,name,t){
 actor.position.copy(s.p);actor.quaternion.copy(s.q);actor.scale.setScalar(s.scale)
 actor.clip(name,clamp(t));actor.visible=true;
}
export function walking(actor,from,to,u,q,scale,cadence,{dock=false,dockEnd=0}={}){
 actor.position.lerpVectors(from,to,u);
 if(dock) {
  // Run past the real quay edge, down the 22 wooden steps, then onto the finger.
  const z=actor.position.z, n=Math.round((z-432.6)/.157);
  actor.position.y=z<432.517?2.988:z<435.83?3-clamp(n,0,21)*.113:
   z<dockStart?.481:z<to.z-.14?dockPlankY(z,dockEnd||to.z+.116):to.y
 }
 actor.quaternion.copy(q);actor.scale.setScalar(scale);actor.visible=true;
 // Start and stop on full-foot contacts rather than swapping the stand clip at moving mid-stride.
 actor.clip('ShortRunLoop',cadence%1,1-ease((u-.89)/.11));
}
export function handoverCamera(subject,vehicle,{boat=false,walk=0,settle=0,aim,follow,eye,target}){
 const back=new V(0,0,1).applyQuaternion(vehicle.quaternion).setY(0).normalize()
 const left=new V(-1,0,0).applyQuaternion(vehicle.quaternion).setY(0).normalize()
 const sign=boat?1:1;
 const lens=subject.clone().lerp(aim,boat?.38:.46).add(new V(0,boat?.43:.55,0))
 // Stay to one side and behind the vehicle while tracking the transfer. Ease back
 // to the chase lens through the same rear quadrant, never through the vehicle.
 const e=lens.clone().addScaledVector(left,sign*(boat?2.50:2.75)).addScaledVector(back,boat?2.48:2.72)
 e.y=Math.max((boat?1.48:4.31), lens.y+(boat?.77:.86)+(1-walk)*.29)
 eye.copy(e).lerp(follow,settle);target.copy(lens).lerp(target.clone().copy(follow).addScaledVector(back,-(boat?7.8:7.3)).setY(aim.y-.65),settle)
}
