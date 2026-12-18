import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const standard=(color,roughness=.66,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
export function decorateCranes(root){return buildCranes(root)}
function batch(root,material,entries){
 if(!entries.length)return;
 const g=new T.BoxGeometry(1,1,1),m=new T.InstancedMesh(g,material,entries.length);
 const o=new T.Object3D();
 for(let i=0;i<entries.length;i++){
  const [x,y,z,w,h,l,angle=0,color]=entries[i];
  o.position.set(x,y,z);o.scale.set(w,h,l);
  if(typeof angle==='number')o.rotation.set(0,angle,0);else o.quaternion.copy(angle);
  o.updateMatrix();m.setMatrixAt(i,o.matrix);if(color)m.setColorAt(i,new T.Color(color))
 }
 m.castShadow=m.receiveShadow=true;root.add(m);return m
}
function girder(list,a,b,w,depth=w){
 const v=b.clone().sub(a),c=a.clone().lerp(b,.5);
 list.push([c.x,c.y,c.z,w,v.length(),depth,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize())]);
}
function buildCranes(root){
 const rust=standard(0xd8ae53,.63,.26),coal=standard(0x343d43,.57,.40);
 const steel=[],brace=[],wire=[],glass=[];
 for(const [x,z,reach,dir] of [[-5.9,-.8,8.8,1],[7.9,-.35,6.8,1]]){
  const top=10.02;
  steel.push([x,3.13,z,1.58,.32,1.47],[x,3.55,z,1.16,.49,1.06],[x,9.58,z,1.48,.68,1.24],[x,8.15,z+.37,1.30,.74,1.16]);
  for(const side of [-1,1])for(const sideZ of [-1,1]){
   girder(steel,V(x+.5*side,3.50,z+.52*sideZ),V(x+.32*side,top,z+.34*sideZ),.116,.135);
   for(let j=0;j<6;j++){
    const o=4+j*.91;
    girder(brace,V(x+.44*side,o,z+.46*sideZ),V(x-.40*side,o+.79,z+.46*sideZ),.068,.068);
   }
  }
  for(let j=0;j<7;j++)for(const k of [-1,1]){
   const y=3.62+j*.90;
   girder(steel,V(x-.43,y,z+.44*k),V(x+.43,y,z+.44*k),.08);
   girder(steel,V(x+.42*k,y,z-.43),V(x+.42*k,y,z+.43),.08);
  }
  for(const s of [-1,1]){
   girder(steel,V(x+s*.34,top+.26,z-2.6),V(x+s*.15,top+.11,z+reach),.17,.14);
   girder(steel,V(x+s*.34,top-.39,z-2.6),V(x+s*.15,top-.39,z+reach),.14,.15);
   for(let i=0;i<9;i++){
    const zz=z-2.6+i*(reach+2.6)/9;
    girder(brace,V(x+s*.26,top-.40,zz),V(x+s*.24,top+.23,zz+(reach+2.6)/9),.071);
   }
  }
  glass.push([x-.55,8.23,z+.54,.75,.45,.043],[x-.87,8.23,z,.04,.45,.79]);
  wire.push([x,7.08,z+reach*.64,.023,4.81,.025]);
  brace.push([x,4.70,z+reach*.64,.20,.33,.18]);
  girder(wire,V(x,top+.98,z-.12),V(x,top+.08,z+reach*.82),.041);
  girder(wire,V(x,top+.98,z-.12),V(x,top+.06,z-2.57),.038);
  steel.push([x,top+.54,z-.12,.101,1.02,.109],[x,top-.20,z-1.95,1.01,.59,.83]);
 }
 batch(root,rust,steel);batch(root,standard(0x9e773c,.66,.22),brace);batch(root,coal,wire);batch(root,standard(0x354951,.29,.34),glass)
}
