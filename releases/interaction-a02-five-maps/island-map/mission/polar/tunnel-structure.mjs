import * as T from 'three';
import {point,width,deckY} from './routes.mjs';
// Origination: original Polar visualization trial. The two terminal shells have an
// inset soffit and solid bevel, not an extra plate floating on the old box. The entire
// loft is clipped by the old roof dimensions, and the common land collision envelopes
// remain byte-identical. Colour only distinguishes real bevel/recess faces.
function crossSection(end){
 if(!end)return [[-.50,.50],[.50,.50],[.392,-.50],[-.392,-.50]];
 const open=[[-.50,.50],[.50,.50],[.50,.19],[.439,.045],[.389,-.025],[.281,-.50],[-.392,-.50]];
 return end===1?open:open.map(([z,y])=>[-z,y]).reverse();
}
export function slab(o,end=0){
 const q=crossSection(end),n=q.length,m=new T.Matrix4().compose(
  new T.Vector3(o.center.x,o.center.y,o.center.z),
  new T.Quaternion().setFromEuler(new T.Euler(o.pitch,o.yaw,0,'YXZ')),
  new T.Vector3(o.half.x*2,o.half.y*2,o.half.z*2)
 );
 const p=[],color=[],ix=[],white=[1,1,1],crease=[.76,.85,.95],bevel=[1.24,1.27,1.29],
 edge=[1.10,1.14,1.18],v=new T.Vector3();
 function polygon(coordinates,tint){
  const k=p.length/3;
  for(const [x,[z,y]] of coordinates){v.set(x,y,z).applyMatrix4(m);p.push(v.x,v.y,v.z);color.push(...tint);}
  for(let j=1;j<coordinates.length-1;j++)ix.push(k,k+j,k+j+1);
 }
 for(let i=0;i<n;i++){
  const j=(i+1)%n,[z,y]=q[i],[Z,Y]=q[j];
  const tint=!end||i===0?white: Math.abs(z-Z)<.001?edge:(y+Y>.04?bevel:(y+Y>-.51?crease:white));
  polygon([[-.5,q[i]],[-.5,q[j]],[.5,q[j]],[.5,q[i]]],tint);
 }
 polygon(q.slice().reverse().map(v=>[-.5,v]),white);
 polygon(q.map(v=>[.5,v]),white);
 return {p,color,ix,vertices:q,length:n};
}
export function tunnelRoof(obstacles){
 const pos=[],rgb=[],ndx=[];
 obstacles.forEach((o,i)=>{
  const a=slab(o,i===0?1:i===obstacles.length-1?-1:0),off=pos.length/3;
  pos.push(...a.p);rgb.push(...a.color);ndx.push(...a.ix.map(j=>j+off));
 });
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(ndx);g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g;
}
const up=new T.Vector3(0,1,0);
export function columnKnee(o,roof){
 const id=o.id.match(/^canopy-column-(-?1)-([0-9.]+)$/);
 if(!id)throw Error('Polar canopy brace must use an existing signed column anchor.');
 const side=+id[1],d=+id[2],p=Math.sin(o.yaw),q=Math.cos(o.yaw),c=o.center;
 const ray=new T.Raycaster();
 let top=null;
 for(const tuck of [.86,.96,1.07,.73]){
  const x=c.x-side*tuck*q,z=c.z+side*tuck*p;
  ray.set(new T.Vector3(x,deckY(-z)+1.40,z),up);
  const hit=ray.intersectObject(roof,false)[0];
  if(hit){top=hit.point;top.y+=.049;break}
 }
 if(!top)throw Error('Unattached Polar canopy knee: '+o.id);
 const foot=new T.Vector3(c.x,Math.max(c.y+.55,Math.min(c.y+1.04,top.y-.62)),c.z);
 const at=foot.clone().lerp(top,.5),axis=top.clone().sub(foot),size=new T.Vector3(.242,axis.length()+.14,.27);
 const yaw=new T.Quaternion().setFromAxisAngle(up,o.yaw),inv=yaw.clone().invert();
 const dir=axis.clone().applyQuaternion(inv).normalize();
 const rotation=yaw.multiply(new T.Quaternion().setFromUnitVectors(up,dir));
 return {at,size,rotation,foot,top,side,d};
}
export function kneeClearance(o,roof){
 const k=columnKnee(o,roof),at=d=>point('scenic',d);
 let min=Infinity, lateral=Infinity, max=0;
 for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
  const w=new T.Vector3(x,y,z).multiply(k.size).applyQuaternion(k.rotation).add(k.at);
  min=Math.min(min,w.y-deckY(-w.z));max=Math.max(max,w.y-deckY(-w.z));
  const p=at(k.d),dx=w.x-p.x,dz=w.z-p.z;
  lateral=Math.min(lateral,Math.abs(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw)));
 }
 return {min,max,lateral,radius:width('scenic',k.d)};
}
