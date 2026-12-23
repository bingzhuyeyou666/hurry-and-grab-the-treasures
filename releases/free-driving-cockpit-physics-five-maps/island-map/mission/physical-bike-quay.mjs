// Physical photos of exactly the visible original quay, only for the no-score
// mechanical practice. No generated road or fake wall closes the open bridge.
export const BIKE_PIER_BOUNDS=Object.freeze({x0:729,x1:763,z0:409,z1:446});
function rectTouch(x0,x1,z0,z1,q){return x1>=q.x0&&x0<=q.x1&&z1>=q.z0&&z0<=q.z1;}
export function cutStockBikeGLB(buffer){
 const view=new DataView(buffer),N=view.getUint32(12,true),offset=20+N+8;
 const gl=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,N))),scale=.66;
 const traverse=(primitive,fn)=>{
  const a=gl.accessors[primitive.attributes.POSITION],b=gl.bufferViews[a.bufferView];
  if(a.componentType!==5126||a.type!=='VEC3')throw Error('motorcycle GLB positions');
  const start=offset+(a.byteOffset??0)+(b.byteOffset??0);
  for(let k=0;k<a.count;k++){
   const i=start+k*(b.byteStride??12);
   fn(scale*view.getFloat32(i,true),scale*view.getFloat32(i+4,true),scale*view.getFloat32(i+8,true));
  }
 };
 const shell=gl.nodes.find(p=>p.name==='AR_road-moto.batched shell'),bodyCloud=[];
 if(shell?.mesh==null)throw Error('stock motorcycle shell missing');
 for(const p of gl.meshes[shell.mesh].primitives)traverse(p,(x,y,z)=>bodyCloud.push(x,y,z));
 const wheels=['FrontWheel','RearWheel'].map(name=>{
  const n=gl.nodes.find(p=>p.name===name),mesh=gl.meshes[gl.nodes[n.children[0]].mesh];
  const p=mesh.primitives.find(q=>gl.materials[q.material].name==='pit');
  const a=gl.accessors[p.attributes.POSITION];
  return {name,width:2*Math.max(Math.abs(a.min[0]),Math.abs(a.max[0]))*scale,
   r:(a.max[1]-a.min[1])*.5*scale,y:n.translation[1]*scale,z:n.translation[2]*scale};
 });
 return {bodyCloud,wheels};
}
function point(b,i){return [b.getX(i),b.getY(i),b.getZ(i)];}
function at(b,i,m){
 const [x,y,z]=point(b,i),a=m.elements;
 return [a[0]*x+a[4]*y+a[8]*z+a[12],a[1]*x+a[5]*y+a[9]*z+a[13],a[2]*x+a[6]*y+a[10]*z+a[14]];
}
function makeSet(arr,id){return {id,tris:arr};}
const flatAt=(tri,y,eps=2e-5)=>tri.every(p=>Math.abs(p[1]-y)<eps);
const level=([a,b,c])=>((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]));
export function practiceExit(road){
 const u=(road.len-17)/road.len,p=road.curve.getPointAt(u),t=road.curve.getTangentAt(u);
 const l=Math.hypot(t.x,t.z);
 return {x:p.x,z:p.z,fx:t.x/l,fz:t.z/l,width:2.13,zSample:road.len-17};
}
// This just signals the end of a defined dock exercise, while passing over
// continuous rail-bounded pavement. It is not a collision or steering constraint.
export function passageAcrossExit(g,a,b){
 if(!b.tire?.length||a.y<2.82||b.y<2.82)return false;
 const s=p=>(p.x-g.x)*g.fx+(p.z-g.z)*g.fz,fa=s(a),fb=s(b);
 if(!(fa>=0&&fb<0))return false;
 const l=p=>(p.x-g.x)*g.fz-(p.z-g.z)*g.fx;
 return Math.abs((l(a)*(-fb)+l(b)*fa)/(fa-fb))<g.width;
}
export function registerDockBikePhysics(quay,survey,road,{fit,seed}){
 const b=quay?.model?.geometry?.getAttribute('position');
 const q=quay?.bodyRanges;
 if(!b||!q||quay.rig.stats().phase!=='ready'||!quay.rig.stats().main)throw Error('actual quay, cranes or fixture ranges unavailable');
 if(q.cargo[1]!==b.count)throw Error('unregistered tail of quay geometry');
 const ground=[],solids=[];
 function groups(id,range,test){
  const yes=[],no=[];
  if(range[0]%3||range[1]%3||range[1]>b.count||range[1]<range[0])throw Error('invalid production triangle range '+id);
  for(let i=range[0];i<range[1];i+=3){
   const tr=[point(b,i),point(b,i+1),point(b,i+2)];
   (test?.(tr,i)?yes:no).push(...tr);
  }
  if(yes.length)ground.push(makeSet(yes,id));
  if(no.length)solids.push(makeSet(no,id+' / physical form'));
 }
 groups('concrete quay',q.shell,tri=>flatAt(tri,2.98));
 groups('edge curbs',q.curbs);
 for(const r of q.bollards)groups('bollards:'+r[0],r);
 // Receive the original actual stairs and berth, including visible sides,
 // pile footings and treads. The hull is allowed to tip/fall off them.
 groups('stairs',q.stairs,tri=>tri[0][1]>.06&&flatAt(tri,tri[0][1]));
 groups('timber berth',q.berth,(tri,i)=>{
  const kind=quay.model.geometry.getAttribute('kind').getX(i);
  return Math.abs(kind-13.1)<.00002&&flatAt(tri,.48)&&Math.abs(level(tri))>.00001;
 });
 groups('scanned approach barriers',q.barriers);
 for(let i=q.cargo[0],id=0;i<q.cargo[1];i+=1992,id++)
  groups('crate:'+id,[i,Math.min(i+1992,q.cargo[1])]);
 const corridor=survey.bikePracticeGeometry(BIKE_PIER_BOUNDS);
 for(const [id,tr] of Object.entries(corridor.ground)){
  // Quay is already read directly above. Avoid duplicate contact triangles.
  if(id==='PD'||id==='D-existing-node-pad')ground.push(makeSet(tr,id));
 }
 solids.push(...corridor.solids);
 const cranes=quay.rig.parts();
 if(cranes.length!==2)throw Error('two actual cranes required');
 for(const {label,mesh} of cranes){
  mesh.updateMatrixWorld(true);
  const m=mesh.matrixWorld,a=mesh.geometry.index,p=mesh.geometry.getAttribute('position'),triangles=[];
  if(a?.count!==5488*3)throw Error('actual crane geometry differs');
  for(let i=0;i<a.count;i+=3){
   const tr=[at(p,a.getX(i),m),at(p,a.getX(i+1),m),at(p,a.getX(i+2),m)];
   const xs=tr.map(t=>t[0]),ys=tr.map(t=>t[1]),zs=tr.map(t=>t[2]);
   // All native visible structure that a grounded motorcycle can reach;
   // high boom is also retained wherever its projection is inside the exercise.
   if(rectTouch(Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),BIKE_PIER_BOUNDS)&&Math.max(...ys)>-1.75)
    triangles.push(...tr);
  }
  if(triangles.length<5000)throw Error('incomplete visible crane: '+label);
  solids.push(makeSet(triangles,label));
 }
 const exit=practiceExit(road);
 if(!ground.some(g=>g.id==='PD')||!solids.some(s=>s.id.startsWith('PD-ocean-railing'))||
  solids.filter(s=>s.id.startsWith('crate:')).length!==10)throw Error('practice road hardware missing');
 return {...fit,seed:{...seed,y:2.98},ground,solids,exit,verticalFloor:.20};
}
