// Verify the ACTUAL visible transform and wheel rotation from the renderer.
// Compute signed intervals from GLB vertices independently of Rapier.
import * as T from 'three'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const rows=JSON.parse(fs.readFileSync(process.argv[2])).centres
const data=fs.readFileSync(new URL('../fleet/pickup-v04.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(new Uint8Array(data).buffer,'')
const transform=row=>{
 const root=scene.clone(true);root.scale.setScalar(.394);root.position.set(row.x,row.y,row.z);root.rotation.set(0,row.h+Math.PI,row.roll||0,'YXZ')
 for(const w of row.wheels??[])root.getObjectByName(w.name).rotation.x=w.angle
 root.updateMatrixWorld(true)
 const pts=[],triangles=[],bbox=new T.Box3(),ground=Object.fromEntries((row.wheels??[]).map(w=>[w.name,Infinity]))
 root.traverse(x=>{
  if(!x.isMesh)return
  const p=x.geometry.attributes.position,idx=x.geometry.index
  const v=[...Array(p.count)].map((_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(x.matrixWorld))
  for(const a of v){pts.push(a);bbox.expandByPoint(a)}
  let tire=null;for(let n=x;n&&n!==root;n=n.parent)if(Object.hasOwn(ground,n.name)){tire=n.name;break}
  if(tire)for(const a of v)ground[tire]=Math.min(ground[tire],a.y-3)
  for(let i=0;i<(idx?.count??p.count);i+=3){
   const list=[0,1,2].map(j=>v[idx?idx.getX(i+j):i+j])
   triangles.push({name:x.name,i:i/3,list,b:new T.Box3().setFromPoints(list),tire:!!tire})
  }
 })
 return {pts,triangles,bbox,ground}
}
const [a,b]=rows.map(transform)
const axes=rows.flatMap(({h})=>[[Math.cos(h),-Math.sin(h)],[Math.sin(h),Math.cos(h)]])
const gaps=axes.map(([x,z])=>{
 const [p,q]=[a,b].map(o=>{
  let l=Infinity,r=-Infinity;for(const v of o.pts){const d=v.x*x+v.z*z;l=Math.min(l,d);r=Math.max(r,d)}return{l,r}
 })
 return Math.max(p.l-q.r,q.l-p.r)
})
function hit(edge,face){
 const ray=new T.Ray(),at=new T.Vector3(),tri=new T.Triangle(...face.list)
 for(let i=0;i<3;i++){
  const start=edge.list[i],end=edge.list[(i+1)%3],d=start.distanceTo(end)
  if(d<1e-9)continue
  ray.origin.copy(start);ray.direction.copy(end).sub(start).divideScalar(d)
  if(!ray.intersectTriangle(...face.list,false,at))continue
  if(at.distanceTo(start)<1e-7||at.distanceTo(start)>d-1e-7)continue
  const bc=tri.getBarycoord(at,new T.Vector3());if(!bc||Math.min(...bc.toArray())<1e-6)continue
  return {edgeOf:[edge.name,edge.i,i],face:[face.name,face.i],point:at.toArray()}
 }
}
const aa=a.triangles.filter(t=>t.b.intersectsBox(b.bbox)),bb=b.triangles.filter(t=>t.b.intersectsBox(a.bbox))
let all=0,body=0,first
for(const i of aa)for(const j of bb){
 if(!i.b.intersectsBox(j.b))continue
 const h=hit(i,j)||hit(j,i)
 if(h){all++;if(!i.tire&&!j.tire)body++;first??=h}
}
console.log(JSON.stringify({all,body,first:first??null,bestSeparatingAxisGap:Math.max(...gaps),axes:gaps,wheelContact:[a.ground,b.ground],testedTriangleCandidates:[aa.length,bb.length]},null,2))
