import { BufferGeometry, BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { embeddedBytes } from '../embedded-assets.mjs';
import asset from './fleet/pickup-hood-mirrors.glb';
import cut from './pickup-hood-cut.json';

// This owns the player visual branch only and is called after the original
// parking guard took its samples. The original pickup GLB stays untouched.
export async function fitPickupPanels(truck){
 let trial=null,visible=false,edges=[],panels=[];
 const originalAnchor=(name)=>truck.getObjectByName(name);
 const variant=(original,row)=>{
  const index=original.getIndex(),positions=original.getAttribute('position');
  if(!index||index.count!==row.triangles*3||positions?.count!==row.positions)throw Error('旧机盖源网格版本不符');
  const remove=new Set(row.cut),a=new index.array.constructor(index.count-remove.size*3);
  let p=0;for(let i=0;i<row.triangles;i++){
   if(remove.has(i))continue;
   const k=i*3;a[p++]=index.array[k];a[p++]=index.array[k+1];a[p++]=index.array[k+2];
  }
  if(p!==a.length)throw Error('旧机盖区域索引不足');
  const g=new BufferGeometry();for(const [k,v] of Object.entries(original.attributes))g.setAttribute(k,v);
  g.setIndex(new BufferAttribute(a,1));g.boundingBox=original.boundingBox?.clone()??null;
  g.boundingSphere=original.boundingSphere?.clone()??null;return g;
 };
 const setOn=on=>{
  if(!trial)return false;
  visible=!!on;
  for(const x of edges)x.visible=!visible;
  for(const [o,old,next] of panels)o.geometry=visible?next:old;
  trial.visible=visible;return true;
 };
 try{
  const body=truck.getObjectByName('AR_pickup-v04batched_shell');
  const mirror=[-1,1].map(side=>originalAnchor('Mirror_'+side));
  if(!body||mirror.some(o=>!o))throw Error('原皮卡机盖或后视镜节点未对齐');
  edges=mirror;
  const materials={},seen=new Set();
  body.traverse(o=>{
   if(!o.isMesh||Array.isArray(o.material))return;
   const k=o.material.name;materials[k]=o.material;
   if(!Object.hasOwn(cut,k))return;
   if(seen.has(k))throw Error('皮卡面板中存在重复源材质分组');
   seen.add(k);
   panels.push([o,o.geometry,variant(o.geometry,cut[k])]);
  });
  if(seen.size!==Object.keys(cut).length||!materials.ivory)throw Error('原皮卡面板未完整绑定');
  const next=(await new GLTFLoader().parseAsync(embeddedBytes(asset),'')).scene;
  let count=0,artTriangles=0;
  next.name='PickupExterior-R28-LicensedComponents';
  next.traverse(o=>{
   if(!o.isMesh)return;
   count++;artTriangles+=(o.geometry.getIndex()?.count??o.geometry.getAttribute('position').count)/3;
   if(o.material.name==='Paint'){
    // Preserve actual game livery changes; same owned material object as the original hood/tail panels.
    o.material=materials.ivory;
   }
   o.castShadow=false;
  });
  if(count!==4||artTriangles<4000||artTriangles>5600)throw Error('皮卡替换件绘制数超预期');
  trial=next;truck.add(trial);setOn(true);
  return {setOn,stats:()=>({ready:true,shown:visible,cutDraws:panels.length,draws:count,triangles:artTriangles,oldMirrorsInUse:edges.every(o=>o.visible),
    seat:originalAnchor('seat_driver')?.position.toArray(),identityBodyPaint:panels.some(([o])=>o.material===materials.ivory)&&trial.getObjectByProperty('material',materials.ivory)!==undefined,paintHex:materials.ivory.color.getHexString()})};
 }catch(err){
  for(const [o,old] of panels)o.geometry=old;
  for(const o of edges)if(o)o.visible=true;
  if(trial)trial.removeFromParent();console.warn('皮卡保留原外观：',err);
  return {setOn:()=>false,stats:()=>({ready:false,shown:false,reason:String(err)})};
 }
}
