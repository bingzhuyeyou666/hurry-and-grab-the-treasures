import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pickupRepairState} from './pickup-repair-motion.mjs';

// A small bed-mounted case reuses the original in-game pickup art. Its
// service latch is a state cue for the game, not a real repair procedure.
export function makePickupRepairMount(truck,movingCase){
 const state=pickupRepairState(),a=new T.Vector3(),b=new T.Vector3(),ray=new T.Raycaster();
 const X=.060,Z=1.842,feet=[];
 truck.updateMatrixWorld(true);
 const hull=(x,z)=>{
  a.set(x,4,z).applyMatrix4(truck.matrixWorld);
  // Axis follows the actual bed, rather than an off-hull point in world space.
  b.set(0,-1,0).transformDirection(truck.matrixWorld);ray.set(a,b);
  const q=ray.intersectObject(truck,true)[0];if(!q)return null;
  return truck.worldToLocal(q.point).y;
 };
 // Bolt narrow shoes to the original tops of the two corrugated steel ribs.
 for(const x of [-.293,.293])for(const z of [-.23,.24]){
  for(const dx of [-.010,0,.010])for(const dz of [-.027,0,.027])feet.push(hull(X+x+dx,Z+z+dz));
 }
 const whole=feet.every(y=>y!==null&&y>.895&&y<.95),floor=whole?Math.max(...feet):null;
 if(!whole||Math.max(...feet)-Math.min(...feet)>.024)
  return {use:()=>false,paint(){},reset(){},debug:()=>({mounted:false})};
 const owner=new T.Group();owner.name='Player pickup: physical repair-case cradle';
 owner.position.set(X,floor,Z);owner.visible=false;truck.add(owner);
 movingCase.scale.setScalar(1.37);movingCase.position.set(0,.049,-.058);owner.add(movingCase);
 const materials=new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.19});
 const build=(name,boxes,g)=>{
  const all=boxes.map(([x,y,z,w,h,d,hex])=>{
   const b=new T.BoxGeometry(w,h,d).translate(x,y,z),c=new T.Color(hex),arr=new Float32Array(b.attributes.position.count*3);
   for(let i=0;i<arr.length;i+=3)c.toArray(arr,i);
   b.setAttribute('color',new T.BufferAttribute(arr,3));return b;
  });
  const mesh=new T.Mesh(mergeGeometries(all),materials);mesh.name=name;g.add(mesh);
  all.forEach(x=>x.dispose());return mesh;
 };
 build('Two grounded cargo rails and bed latch hinges',[
  [-.293,.028,0,.093,.041,.659,0x303b3b],[.293,.028,0,.093,.041,.659,0x303b3b],
  [-.293,.006,-.23,.028,.037,.086,0x667477],[-.293,.006,.24,.028,.037,.086,0x667477],
  [.293,.006,-.23,.028,.037,.086,0x667477],[.293,.006,.24,.028,.037,.086,0x667477],
  [-.265,.238,.312,.115,.500,.071,0x6a7774],[.265,.238,.312,.115,.500,.071,0x6a7774],
  [0,.467,.317,.623,.077,.079,0x29363a]
 ],owner);
 const hinge=new T.Group();hinge.position.set(0,.515,.320);owner.add(hinge);
 build('Case latch flap with pale raised edge',[
  [0,.130,0,.653,.247,.047,0x34474a],[0,.242,.015,.651,.037,.056,0xdfe9d1],
  [-.229,.128,.027,.067,.198,.019,0x97a9a1],[.229,.128,.027,.067,.198,.019,0x97a9a1]
 ],hinge);
 const lightMat=new T.MeshBasicMaterial({color:0x25383a});
 const lamp=new T.Mesh(new T.BoxGeometry(.149,.049,.050),lightMat);lamp.position.set(0,.484,.331);owner.add(lamp);
 const idle=new T.Color(0x315355),live=new T.Color(0xffc15d);
 let shown=null;
 return {
  use:(...v)=>state.use(...v),
  paint({runId,tick,enabled,has,reduced}){
   shown=state.read({runId,at:tick,enabled,has,reduced});
   owner.visible=!!shown;if(!shown)return;
   hinge.rotation.x=shown.tilt;lightMat.color.copy(idle).lerp(live,shown.light);
  },
  reset(){shown=null;owner.visible=false;state.reset();},
  debug:()=>({mounted:true,visible:owner.visible,pose:shown,apronGap:[floor-Math.max(...feet),floor-Math.min(...feet)]})
 };
}
