import {attachSkiCoat} from '../ski-coat-r33.mjs'
import {loadHarborScout} from './harbor-scout.mjs'
import {embeddedBytes} from '../../embedded-assets.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js'
import air from './air-A.glb'
import moto from './road-moto.glb'
import pickup from './pickup-v04.glb'
import breakwater from './fjordline-s.glb'
import ski from './water-ski.glb'
import playerSkiShape from './water-ski-player-r33.glb'
import tidemark from './tidemark-s.glb'
import trail from '../tidal/assets/trail-atv.glb'
import heroParts from './hero-assets.generated.js'
import transitionSource from './hero-transitions.glb'
import playerSkiFootwell from './hero-ski-footwell-r29.glb'
export const vehicleScale={0:.78,1:.66,2:.394,5:.64,6:.64}
const files={0:air,1:moto,2:pickup,5:ski,6:trail}
const names={0:'air-A',1:'road-moto',2:'pickup-v04',5:'water-ski',6:'trail-atv'}
const heroKind={0:'fly',1:'bike',2:'car',5:'ski'}
const slots=['stand','fly','bike','car','ski']
const load=(loader,data)=>loader.parseAsync(embeddedBytes(data),'')
export const assetAnchor=(g,k)=>g.getObjectByName(k)
export const seatName=kind=>heroKind[kind]||'stand'
function colorFor(material,isHero=false){
 const l=(material.name||'').toLowerCase()
 if(!material.color)return null
 if(isHero){
  // Original authored character silhouette in a separate opponent colorway.
  if(/orange|amber|sleeve|jacket.*accent|burnt/.test(l))return 0x80505b
  if(/ivory|cream|white|canvas|jacket.*main/.test(l))return 0x958b99
 }else{
  if (/ivory|chalk|warm|shadow/.test(l))return {'ivory':0x657481,'chalk':0x84929b,'warm':0x576672,'shadow':0x424e5c}[l]??0x536476
  if (/orange|sun|oxide/.test(l))return {'orange':0x904653,'sun':0xbb5556,'oxide':0x6c303c}[l]??0x904653
 }
 return null
}
function adjust(root,replace,isHero=false){
 const pairs=new Map()
 root.traverse(o=>{
  if(!o.isMesh)return
  if(replace){
   const tint=m=>{
    if(pairs.has(m))return pairs.get(m);
    const c=colorFor(m,isHero);
    if(c===null)return m;
    const a=m.clone();a.color.setHex(c);pairs.set(m,a);return a
   }
   o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material)
  }
  o.castShadow=false
 })
 return root
}
export async function getFleet({riderFallback,waterCoat}={}){
 const loader=new GLTFLoader(),fleet={},avatars={};let transitionRig=null, playerSki=null, playerSkiBody=null, shipB03=null, breakwaterBody=null, scout=null
 await Promise.all([
  loadHarborScout(loader).then(x=>{scout=x}),
  load(loader,breakwater).then(g=>{breakwaterBody=g.scene}).catch(()=>{}),
  load(loader,tidemark).then(g=>{shipB03=g.scene}).catch(()=>{}),
  load(loader,playerSkiShape).then(g=>{playerSkiBody=g.scene}).catch(()=>{}),
  load(loader,playerSkiFootwell).then(g=>{playerSki=g.scene}).catch(()=>{}),
  load(loader,transitionSource).then(g=>{transitionRig=g}),
  ...Object.entries(files).map(async ([id,d])=>{fleet[id]=(await load(loader,d)).scene}),
  ...Object.entries(heroParts).map(async ([id,d])=>{avatars[id]=(await load(loader,d)).scene})
 ])
 // Only the original map's player gets this Blender-overhaul visual.
 // Keep rival damage, preview tools and other maps on their existing art.
 if(breakwaterBody){
  const old=fleet[2],at=(root,k)=>root.getObjectByName(k)?.getWorldPosition(new T.Vector3());
  const refs=['seat_driver','seat_passenger','driver_cabin_step','driver_hoop_support','driver_running_board','cargo_anchor','door_driver_hinge','driver_door_pull_in','driver_handle','frontL','frontR','rearL','rearR'];
  old.updateMatrixWorld(true);breakwaterBody.updateMatrixWorld(true);
  if(!refs.every(k=>{const a=at(old,k),b=at(breakwaterBody,k);return a&&b&&a.distanceTo(b)<.00001})||
    !breakwaterBody.getObjectByName('PremiumDisplay')||!breakwaterBody.getObjectByName('MirrorPortalL')||!breakwaterBody.getObjectByName('MirrorPortalR'))breakwaterBody=null;
 }
 if(shipB03){
  const original=fleet[5],get=(o,n)=>o.getObjectByName(n)?.getWorldPosition(new T.Vector3());
  original.updateMatrixWorld(true);shipB03.updateMatrixWorld(true);
  if(!['seat_driver','cargo_anchor'].every(k=>{const x=get(original,k),y=get(shipB03,k);return x&&y&&x.distanceTo(y)<.00001})||
    !shipB03.getObjectByName('SkiSpeedDisplay'))shipB03=null;
 }
 // Original player's two legal pickup-body variants share the validated
 // pivots, but have their own actual tread radius. Read each wheel's
 // existing geometry once at load; rendering never scans vertices.
 function rememberPickupWheelRadii(root){
  root.updateMatrixWorld(true);
  const inv=new T.Matrix4(),local=new T.Matrix4(),v=new T.Vector3();
  for(const wheel of root.wheels){
   inv.copy(wheel.matrixWorld).invert();let radius=0;
   wheel.traverse(m=>{if(!m.isMesh)return;
    local.multiplyMatrices(inv,m.matrixWorld);
    const a=m.geometry.getAttribute('position');if(!a)return;
    for(let j=0;j<a.count;j++){
     v.fromBufferAttribute(a,j).applyMatrix4(local);
     radius=Math.max(radius,Math.hypot(v.y,v.z));
    }
   });
   if(radius>0&&Number.isFinite(radius))wheel.userData.rollingRadius=radius*root.scale.x;
  }
 }
 const assemble=(enemy=false)=>Object.fromEntries(Object.entries(fleet).filter(([k])=>!enemy||k!=='6').map(([kind,src])=>{
  const originalPlayerPickup=!enemy&&kind==='2'&&breakwaterBody;
  const originalPlayerWatercraft=!enemy&&kind==='5'&&shipB03;
  const visual=originalPlayerPickup||originalPlayerWatercraft||(!enemy&&kind==='5'&&playerSkiBody?playerSkiBody:src);
  const o=adjust(visual.clone(true),enemy);o.name='fleet:'+names[kind];o.scale.setScalar(vehicleScale[kind]);o.visible=false;o.userData.breakwaterB01=!!originalPlayerPickup;o.userData.tidemarkB03=!!originalPlayerWatercraft
  const wheelNames=['FrontWheel','RearWheel','frontL','frontR','rearL','rearR'];
  o.wheels=wheelNames.map(n=>o.getObjectByName(n)).filter(Boolean);o.gear=o.getObjectByName('LandingGear');o.canopy=o.getObjectByName('canopy_hinge');o.door=o.getObjectByName('door_driver_hinge')
  if(!enemy&&kind==='2')rememberPickupWheelRadii(o);
  return [kind,o]
 }))
 const heroes=(enemy=false)=>Object.fromEntries(slots.map(id=>{
  const src=!enemy&&id==='ski'&&playerSki?playerSki:avatars[id];
  const o= src ? adjust(skeletonClone(src),enemy,true) : riderFallback?.(enemy)
  if(!o)throw Error('缺少正式角色文件：'+id)
  if(src&&!enemy)scout.attach(o,id);
  o.name=(src?'hero:':'development-placeholder:')+id;o.visible=false;return [id,o]
 }))
 const transfer=(enemy=false)=>{
  const o=adjust(skeletonClone(transitionRig.scene),enemy,true);
  if(!enemy)scout.attach(o,'transfer');
  o.name='hero:transfer';o.visible=false;
  const mixer=new T.AnimationMixer(o), clips=['Idle','ShortRunLoop','BikeMount','SkiDockMount','ExitAircraft','PickupMount'];
  const acts=Object.fromEntries(clips.flatMap(key=>{
   const clip=transitionRig.animations.find(c=>c.name===key);
   if(!clip&&['ExitAircraft','PickupMount'].includes(key))return [];
   if(!clip)throw Error('缺少必需的换乘骨骼动作：'+key)
   const a=mixer.clipAction(clip);
   a.setLoop(T.LoopOnce,1);a.paused=true;a.clampWhenFinished=true;a.play();
   return [[key,[a,clip.duration]]]
  }));
  o.hasClip=(key)=>Object.hasOwn(acts,key);
  o.clip=(name,u,gain=1)=>{
   o.motion=name;o.motionT=u;
   for(const [key,[a,d]] of Object.entries(acts)){
    const w=key===name?gain:key==='Idle'?1-gain:0;
    a.enabled=w>0;a.time=key===name?Math.min(d-.000001,u*d):0;
    a.setEffectiveWeight(w);a.paused=true;
   }
   mixer.update(0)
  }
  return o
 }
 // Own only the player materials; cloning avoids accidental recoloring of the rival's shared PBR resources.
 const models=[assemble(false),assemble(true)],liveries={};
 const family=(n)=>{
  const label=(n||'').toLowerCase()
  if(['ivory','chalk','warm','shadow'].includes(label))return 'body';
  if(['orange','sun','oxide'].includes(label))return 'accent';
  if(['graphite','slate','ash'].includes(label))return 'trim';
  if(['cyan guide lamps','blue trim'].includes(label))return 'light';
  return null
 }
 const shade={ivory:1,chalk:1.22,warm:.86,shadow:.70,sun:1.15,oxide:.66,slate:1.12,ash:1.29}
 // Exact exported Tidemark slots; do not strip suffixes from other assets.
 const tidemarkSlots=new Map([['ivory.001','ivory'],['chalk.001','chalk'],['graphite.001','graphite'],['slate.001','slate']]);
 for(const [kind,root] of Object.entries(models[0])){
  const replaced=new Map(),materials=[],isTidemark=kind==='5'&&root.userData.tidemarkB03;
  const make=(mat)=>{
   const label=(isTidemark?tidemarkSlots.get(mat.name):undefined)??mat.name,group=family(label);
   if(!group||!mat.color)return mat
   if(replaced.has(mat))return replaced.get(mat)
   const own=mat.clone();replaced.set(mat,own);materials.push([own,own.color.clone(),own.emissive?.clone(),group,shade[label]||1,label]);return own
  }
  root.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(make):make(o.material)})
  liveries[kind]={id:null,materials}
 }
 function applyLivery(kind,item=null){
  const target=liveries[kind];if(!target)return;
  const key=item?.id||null;if(key===target.id)return;
  target.id=key;
  for(const [m,base,emit,group,factor] of target.materials){
    const value=item?.palette?.[group];
    if(/^#[0-9a-f]{6}$/i.test(value||'')){
     m.color.set(value).multiplyScalar(factor);
     if(group==='light'&&m.emissive)m.emissive.set(value)
    }else{m.color.copy(base);if(emit&&m.emissive)m.emissive.copy(emit)}
  }
 }
 if(playerSkiBody||shipB03)attachSkiCoat(models[0][5],waterCoat)
 const auditLivery=kind=>{
   const t=liveries[kind],m=t?.materials.find(([, , ,group,,label])=>label==='ivory'&&group==='body')||t?.materials.find(([, , ,group])=>group==='body');
   return {skin:t?.id??null,body:m?'#'+m[0].color.getHexString():null,visible:models[0][kind]?.visible??false}
 }
 return {models,characters:[heroes(false),heroes(true)],transfers:[transfer(false),transfer(true)],fitted:slots.every(k=>avatars[k]),skiFootwell:!!playerSki,names,applyLivery,auditLivery}
}
