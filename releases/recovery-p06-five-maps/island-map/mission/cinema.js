import * as T from 'three'
import {startFor,ease,clamp} from './transfer.mjs'
import {dockStart,dockPlankY} from './apron.js'
import {buildBerth50} from './harbor/berth-waterline-r50.mjs'
import {terrain} from '../land.js'
const V=T.Vector3, Y=new V(0,1,0), PI=Math.PI
export const viewpoint=(out,o,x,y,z)=>out.set(x,y,z).applyQuaternion(o.quaternion).add(o.position)
export const facing=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
const box=(g,n,m,x,y,z,w,h,d)=>{
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.name=n;o.position.set(x,y,z);g.add(o);return o;
};
export function transferScenery(scene,launches,landMat) {
 const paint=(c)=>new T.MeshStandardMaterial({color:c,roughness:.96});
 // Both fixed fingers share the genuine deck elevation used by the old walk
 // and maintain their old end positions. Their underside is art only.
 const pos=[],col=[],kind=[];
 buildBerth50((p,c,k)=>{pos.push(...p);col.push(...c);kind.push(k)},terrain,dockPlankY,true);
 const timber=new T.BufferGeometry();
 for(const [key,v,n] of [['position',pos,3],['color',col,3],['kind',kind,1]])timber.setAttribute(key,new T.Float32BufferAttribute(v,n));
 const finger=new T.Mesh(timber,landMat);finger.name='Two old landing fingers on open timber piles';scene.add(finger);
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
