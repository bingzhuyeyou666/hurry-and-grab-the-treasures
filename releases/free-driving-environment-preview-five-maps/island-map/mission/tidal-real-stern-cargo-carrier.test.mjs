import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {bindMeasuredStockSternCarrier} from './tidal/stock-stern-cargo-carrier.mjs';
globalThis.self=globalThis;globalThis.ProgressEvent??=class extends Event{};
const load=async file=>{const b=readFileSync(new URL(file,import.meta.url));return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
const V=(...x)=>new T.Vector3(...x);
const meshes=root=>{const out=[];root.traverse(o=>{if(o.isMesh)out.push(o)});return out};
function triangles(ms){
 const a=[];for(const m of ms){const g=m.geometry,p=g.attributes.position,ix=g.index;for(let i=0;i+2<(ix?.count??p.count);i+=3){
  const v=[0,1,2].map(j=>m.getVertexPosition(ix?ix.getX(i+j):i+j,V()).applyMatrix4(m.matrixWorld));
  a.push({v,box:new T.Box3().setFromPoints(v)});
 }}return a;
}
const ray=new T.Ray(),delta=V(),cross=V();
function triangleHit(a,b){
 for(let i=0;i<3;i++){delta.subVectors(a[(i+1)%3],a[i]);const len=delta.length();if(len<1e-9)continue;
  ray.set(a[i],delta.multiplyScalar(1/len));const h=ray.intersectTriangle(...b,false,cross);if(h&&h.distanceToSquared(a[i])<=len*len+1e-10)return h.clone();
 }return null;
}
function nonPlanarIntersections(a,b,y=Infinity){
 const box=new T.Box3();for(const t of a)box.union(t.box);const near=b.filter(t=>t.box.intersectsBox(box));let count=0;
 for(const x of a)for(const z of near)if(x.box.intersectsBox(z.box)){
  const h=triangleHit(x.v,z.v)||triangleHit(z.v,x.v);
  if(h&&Math.abs(h.y-y)>.00008)count++;
 }return count;
}
test('all original Tide cargo meshes stand on a real plate supported by the original stern deck, without new hull or rider penetration',async()=>{
 const boat=await load('./fleet/water-ski.glb'),rider=await load('./fleet/hero-ski.glb');
 boat.scale.setScalar(.64);boat.updateMatrixWorld(true);
 const original=meshes(boat),bodyBounds=new T.Box3().setFromObject(boat,true),bt=triangles(original),seat=boat.getObjectByName('seat_driver'),q=seat.getWorldQuaternion(new T.Quaternion());
 rider.position.copy(seat.getWorldPosition(V()).add(V(0,.013,0).applyQuaternion(q)));rider.quaternion.copy(q);rider.scale.setScalar(.64);rider.updateMatrixWorld(true);const pt=triangles(meshes(rider));
 const carrier=bindMeasuredStockSternCarrier(boat);assert(carrier);const tray=boat.getObjectByName('Stock stern / actual supported cargo tray');assert(tray&&!tray.visible);
 boat.updateMatrixWorld(true);
 const t=new T.Box3().setFromObject(tray,true),tt=triangles([tray]);assert(bodyBounds.containsBox(t));assert.equal(nonPlanarIntersections(tt,bt,t.min.y),0);assert.equal(nonPlanarIntersections(tt,pt),0);
 const down=new T.Raycaster();const contact=[0,0,0,0];
 for(let x=-.18;x<=.18;x+=.012)for(let z=.814;z<=1.016;z+=.012){
  down.set(V(x,2,z),V(0,-1,0));down.far=3;const h=down.intersectObjects(original,false)[0];assert(h);assert(h.point.y<=t.min.y+.00008);
  if(Math.abs(h.point.y-t.min.y)<.00008)contact[(x>0?1:0)+(z>.915?2:0)]++;
 }
 assert(contact.every(n=>n>2),contact);
 for(const id of ['tide_compass','star_chart','obsidian_core','coral_casket','bridge_plaque','fog_beacon']){
  const cargo=await load('./treasure-assets/'+id+'.glb');assert(carrier.place(cargo,id));assert(tray.visible);assert.deepEqual(cargo.scale.toArray(),[.46,.46,.46]);
  const ox=triangles(meshes(cargo)),bounds=new T.Box3().setFromObject(cargo,true);
  assert(Math.abs(bounds.min.y-t.max.y)<1e-6,id);assert(bodyBounds.containsBox(bounds),id);
  for(const tri of ox)for(const p of tri.v)if(p.y<=bounds.min.y+.00095){
   assert(p.x>=t.min.x&&p.x<=t.max.x&&p.z>=t.min.z&&p.z<=t.max.z,id);
   down.set(V(p.x,2,p.z),V(0,-1,0));const support=down.intersectObject(tray,false)[0];assert(support&&Math.abs(support.point.y-t.max.y)<1e-6,id);
  }
  assert.equal(nonPlanarIntersections(ox,bt),0,id);assert.equal(nonPlanarIntersections(ox,pt),0,id);assert.equal(nonPlanarIntersections(ox,tt,t.max.y),0,id);
 }
 carrier.hide();assert(!tray.visible);assert.equal(bindMeasuredStockSternCarrier(new T.Group()),null);
});
test('the cargo follows the one original hull in world pose, at unchanged size, and hidden carrier does not leak',async()=>{
 const b=await load('./fleet/water-ski.glb');b.scale.setScalar(.64);b.updateMatrixWorld(true);const carrier=bindMeasuredStockSternCarrier(b),c=await load('./treasure-assets/tide_compass.glb');assert(carrier.place(c,'tide_compass'));
 const p=b.worldToLocal(c.position.clone()),old=c.quaternion.clone();
 b.position.set(2,.04,-511);b.rotation.set(.03,.41,-.07,'YXZ');b.updateMatrixWorld(true);assert(carrier.place(c,'tide_compass'));assert(b.worldToLocal(c.position.clone()).distanceTo(p)<1e-8);
 assert(c.quaternion.angleTo(b.getWorldQuaternion(new T.Quaternion()).multiply(old))<1e-7);
 const oldWorld=c.position.clone();assert(!carrier.place(c,'missing'));assert(!b.getObjectByName('Stock stern / actual supported cargo tray').visible);assert(c.position.equals(oldWorld));
});
