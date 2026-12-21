import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RAIL} from './cargo-rail.mjs';

// Both original models have the same usable stern deck. This rigid frame
// is anchored to it in the original hull's own coordinates, aft of the seat.
export function makeSternCradle(ski){
 const point=ski.getObjectByName('cargo_anchor');if(!point?.parent)return null;
 const z=1.581,bed=.326,top=.651,parts=[],feet=[],color=new T.Color();
 const paint=(x,y,z,w,h,d,t,rx=0)=>{
  const b=new T.BoxGeometry(w,h,d).rotateX(rx).translate(x,y,z);
  const rgb=new Float32Array(b.attributes.position.count*3);color.setHex(t);
  for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
  b.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(b);
 };
 for(const x of [-.14,.14]){
  // The A05 crumple reaches the old outboard aft feet. Bolt this
  // receiver farther forward on both sides and brace its aft overhang.
  for(const d of [-.241,-.191]){
   feet.push([x,bed,z+d]);
   paint(x,bed+.025,z+d,.097,.050,.039,0x555a57);
   paint(x,bed+(top-bed)*.5,z+d,.047,top-bed,.043,0x626760);
  }
  paint(x,top-.024,z-.068,.057,.048,.366,0xa6aa9f);
  paint(x,bed+.179,z-.079,.044,.298,.041,0x626760,.70);
 }
 for(const d of [-.091,.091])paint(0,top-.039,z+d,.365,.031,.043,0x656d67);
 const node=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.23,roughness:.64}));
 parts.forEach(g=>g.dispose());node.name='Transfer tray: bolted stern receiver';node.userData.recoveryArt=true;
 node.visible=false;point.parent.add(node);
 const seat=new T.Object3D();seat.position.set(0,top,z);point.parent.add(seat);
 return {node,seat,feet};
}

// Temporary, stern-mounted two-track tray and carrier. One small instanced
// mesh, visible only during the already-won result presentation.
export function makeCargoRail(scene){
 const N=8, mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({metalness:.23,roughness:.55}),2*N+8);
 mesh.name='Recovery: load-bearing transfer rollers';mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 const V=T.Vector3,axis=new V(0,0,1),x0=new V(),x1=new V(),v=new V(),size=new V(),Q=new T.Quaternion(),m=new T.Matrix4();
 const c=new T.Color(),ang=new T.Euler(0,0,0);let count=0;
 const put=(x,y,z,w,h,d,r,t)=>{
  v.set(x,y,z);Q.setFromEuler(ang.set(0,r,0));size.set(w,h,d);m.compose(v,Q,size);
  mesh.setMatrixAt(count,m);mesh.setColorAt(count++,c.setHex(t));
 };
 function link(a,b,t){
  x0.set(...a);x1.set(...b);v.subVectors(x1,x0);
  const length=v.length();if(length<.002)return;
  Q.setFromUnitVectors(axis,v.multiplyScalar(1/length));size.set(.034,RAIL.thick,length+.012);
  x0.lerp(x1,.5);m.compose(x0,Q,size);
  mesh.setMatrixAt(count,m);mesh.setColorAt(count++,c.setHex(t));
 }
 const hide=()=>{mesh.visible=false;mesh.count=0;};
 return {hide,paint(route,f){
  if(!route||f.open<=.001){hide();return;}
  count=0;
  const start=1-f.open,ribbon=RAIL.half,tone=0xc9c3a8,latch=0x576366,trolley=0x6c7b76;
  const line=(q,sign)=>{
   const o=route.at(q),p=o.point;
   return [p[0]+sign*ribbon*o.normal[0],p[1]-route.below-RAIL.top-RAIL.thick*.5,p[2]+sign*ribbon*o.normal[1]];
  };
  for(const sign of [-1,1])for(let i=0;i<N;i++){
   const a=start+(1-start)*i/N,b=start+(1-start)*(i+1)/N;
   link(line(a,sign),line(b,sign),tone);
  }
  const bracket=(t,shade)=>{
   const p=route.at(t),[x,y,z]=p.point;
   put(x,y-route.below-.044,z,.307,.065,.133,p.angle,shade);
  };
  bracket(1,latch);
  bracket(start,f.open>.98?0xa57848:latch);
  if(f.beat==='slide'){
   const x=route.at(f.progress),[px,py,pz]=x.point;
   // The actual bottom of the pallet touches this carrier plate. Its
   // underside runs along the tops of the two rail members.
   put(px,py-route.below-RAIL.top*.5,pz,.285,RAIL.top,.238,x.angle,trolley);
   for(const a of [-1,1])for(const b of [-1,1]){
    const l=x.normal,val=x.angle,dx=Math.sin(val),dz=Math.cos(val);
    put(px+a*l[0]*.104+b*dx*.074,py-route.below-.025,pz+a*l[1]*.104+b*dz*.074,.041,.039,.043,x.angle,0x996f46);
   }
  }
  mesh.visible=true;mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 }};
}
