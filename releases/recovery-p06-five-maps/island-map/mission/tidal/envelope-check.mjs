// Mesh-level fit checks against local closed envelopes. No GLB is modified.
import fs from 'node:fs'
import {strict as A} from 'node:assert'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Race,initPhysics} from './sim.mjs'
import {play} from './pilot.mjs'
import {axis,deck,point,solids,margin,V,ease,flightAttitude} from './routes.mjs'
const load=async name=>(await new GLTFLoader().parseAsync(Uint8Array.from(fs.readFileSync(new URL('../fleet/'+name+'.glb',import.meta.url))).buffer,'')).scene
const calc=async (vehicleName,seatName,scale)=>{
 const truck=await load(vehicleName),hero=await load(seatName);
 truck.scale.setScalar(scale);truck.updateMatrixWorld(true);
 const seat=truck.getObjectByName('seat_driver');
 const anch=seat.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.013,0));
 hero.position.copy(anch);hero.scale.setScalar(scale);hero.quaternion.copy(seat.getWorldQuaternion(new T.Quaternion));
 const water=vehicleName==='water-ski';
 const all=new T.Group();all.add(truck,hero);
 const body=new T.Box3,person=new T.Box3;let samples=0;
 for(let i=-32;i<=32;i++){
  all.rotation.z=water?.1352*i/32:0;
  all.position.y=water?(i%2?.015:-.015):.003;
  if(!water)for(const k of ['frontL','frontR','rearL','rearR'])truck.getObjectByName(k).rotation.x=i*Math.PI/32;
  all.updateMatrixWorld(true);body.expandByObject(truck,true);person.expandByObject(hero,true);samples++
 }
 const half=water?[.46,.49,1.13]:[.536,.46,1.17],off=water?.315:.46;
 const clear={x:half[0]-Math.max(-body.min.x,body.max.x),z:half[2]-Math.max(-body.min.z,body.max.z),top:off+half[1]-body.max.y,bottom:body.min.y-(off-half[1])};
 const rider={x:half[0]-Math.max(-person.min.x,person.max.x),z:half[2]-Math.max(-person.min.z,person.max.z)};
 return {vehicleName,seatName,scale,body,person,samples,clear,rider}
}
const result={profiles:[await calc('pickup-v04','hero-car',.394),await calc('water-ski','hero-ski',.64)]}
const sample=async (kind,side)=>{
 const r=new Race(),sea=kind==='sea';r.reset();r.choose(2);
 let low=Infinity,first=null,samples=0;
 for(let i=0;i<8300&&!r.done;i++){
  if(r.stage==='dock')r.choose(2);
  r.step({gas:true,left:side<0&&r.stage===kind,right:side>0&&r.stage===kind});
  if(!r.collider||r.stage!==kind)continue;
  for(const [handle,o] of r.refs){
   if(!['rail','quay','stack'].includes(o.type)||Math.abs(r.s+o.center.z)>o.half.z+3||Math.abs(r.location.x-o.center.x)>o.half.x+(sea?100:3))continue;
   const contact=r.collider.contactCollider(r.world.getCollider(handle),106);
   if(contact){
    samples++;if(low>contact.distance){low=contact.distance;first={s:r.s,id:o.id}}
   }
  }
 }
 const out={kind,side,samples,low,first,strikes:r.strikes,stage:r.stage};
 r.free();return out
}
await initPhysics()
result.extremes=[];
for(const type of ['land','sea'])for(const x of [-1,1])result.extremes.push(await sample(type,x));

// Sweep the GLB at both control limits through the final approach. The old
// and current visual attitudes use the same geometry and runway coordinates.
const aircraft=await load('air-A');aircraft.scale.setScalar(.78);
const boxes=[[16,-62,7,20],[-16,-34,7,33]].map(([x,s,w,d])=>new T.Box3(new T.Vector3(x-w/2,V,-s-d/2),new T.Vector3(x+w/2,V+4.23,-s+d/2)));
for(const side of [-1,1])for(let i=0;i<9;i++){
 const s=-94+i*10,x=10.75*side;
 boxes.push(new T.Box3(new T.Vector3(x-.085,V,-s-.085),new T.Vector3(x+.085,V+.13,-s+.085)))
}
for(const side of [-1,1])for(let s=-80;s<0;s+=19){
 const x=11.6*side;
 boxes.push(new T.Box3(new T.Vector3(x-.74,V,-s-.11),new T.Vector3(x+.74,V+5.7,-s+.11)))
}
for(const old of [true,false]){
 let min=1e6,at=0,conflict=0,samples=0;
 for(let s=-101;s<=-10;s+=.5)for(const side of [-1,1])for(const stick of [-10,10]){
  const a=point('air',s,side*(old?12*ease((-s-14)/57):margin('air',s)));
  const {pitch,bank}=old?{pitch:-.19*ease((-s-36)/67),bank:-stick*.026*ease((-s-20)/70)}:flightAttitude(s,stick);
  aircraft.position.set(a.x,a.y,a.z);aircraft.rotation.set(pitch,a.yaw,bank,'YXZ');aircraft.updateMatrixWorld(true);
  const bb=new T.Box3().setFromObject(aircraft,true);
  if(min>bb.min.y-V){min=bb.min.y-V;at=s}
  if(boxes.some(b=>bb.intersectsBox(b)))conflict++;
  samples++
 }
 result[old?'before':'after']={samples,worstGearMargin:min,at,approachBoxConflicts:conflict};
}
A.ok(result.after.worstGearMargin>0)
A.equal(result.after.approachBoxConflicts,0)
for(const p of result.profiles)A.ok(Object.values(p.clear).every(n=>n>0))
for(const t of result.extremes)A.ok(t.samples>0&&t.low>0)

fs.writeFileSync('evidence/envelopes.json',JSON.stringify(result,null,2))
console.log(JSON.stringify(result))

