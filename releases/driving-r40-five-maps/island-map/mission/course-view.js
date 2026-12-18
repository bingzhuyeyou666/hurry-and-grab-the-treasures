import {embeddedBytes} from '../embedded-assets.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import kit from './item-assets/repair-kit.glb'
import scan from './item-assets/route-scanner.glb'
import ghost from './item-assets/phantom-beacon.glb'
import {SECTIONS,ITEM_NAMES,PICKUPS,OBSTACLES,halfRoadWidth,lanePoint} from './course.mjs'
const colors={repair:0x75fc9d,scan:0x62e5fd,phantom:0xff9be3}
const V=T.Vector3
function plane(w,h){return new T.PlaneGeometry(w,h)}
function put(road,s,lane,o,y=3.026){
 const {p,t}=lanePoint(road,s,lane)
 o.position.copy(p);o.position.y=y;o.rotation.y=Math.atan2(t.x,t.z)+Math.PI
}
const tint=(color,emit=0)=>new T.MeshStandardMaterial({color,roughness:.76,emissive:emit})
const palette={black:tint(0x27323b),chrome:tint(0x546e7c),orange:tint(0xfd7f20,0x431602),dark:tint(0x4b3b39),wood:tint(0x8d5d43),steel:tint(0x3f5962),red:tint(0xcb5330,0x3b0802),ivory:tint(0xffeed2,0x181712)}
function block(g,m,x,y,z,w,h,l){
 const o=new T.Mesh(new T.BoxGeometry(w,h,l),palette[m]);o.position.set(x,y,z);g.add(o);return o
}
function barrier(spec){
 const g=new T.Group(),W=spec.halfWidth*2,L=spec.halfLength*2;
 // Every visible solid is inside the same X/Z envelope used by collision checks.
 if(spec.style==='crates'){
  for(let i=0;i<2;i++){
   const z=(i-.5)*L*.50, l=L*.48;
   block(g,'black',0,.08,z,W,.16,l)
   block(g,'wood',0,.42,z,W*.91,.55,l*.91)
   for(let s of [-1,1]){
    block(g,'dark',s*W*.396,.421,z,W*.076,.57,l*.981)
    block(g,'steel',s*W*.36,.703,z,W*.127,.063,l*.94)
    for(let j=-1;j<=1;j++)block(g,'steel',s*W*.47,.408,z+j*l*.324,W*.042,.562,l*.044)
    block(g,'orange',0,.545,z+s*l*.491,W*.78,.12,.015)
    for(let j=-2;j<=2;j++){
     const stripe=block(g,'black',j*W*.12,.546,z+s*l*.498,W*.061,.142,.015)
     stripe.rotation.z=-.5
    }
   }
  }
 }else{
  const half=L*.485
  block(g,'chrome',0,.09,0,W,.18,L)
  block(g,'red',0,.26,0,W*.82,.32,L*.97)
  block(g,'ivory',0,.49,0,W*.67,.17,L*.95)
  block(g,'red',0,.66,0,W*.49,.17,L*.944)
  for(let s of [-1,1]){
   for(let j=-3;j<=3;j++){
    block(g,'ivory',s*W*.417,.345,j*half*.26,.029,.118,.112)
   }
   block(g,'orange',0,.688,s*half,W*.45,.14,.028)
  }
 }
 put(spec.road,spec.s,spec.lane,g)
 g.name='hazard:'+spec.id
 return g
}
function roadMark(road,s,lane,color,sym='line'){
 const g=new T.Group();
 const m=new T.MeshBasicMaterial({color,transparent:true,opacity:sym==='line'?.78:.68,depthWrite:false});
 const stripe=(x,z,w,h,rot)=>{
  const o=new T.Mesh(plane(w,h),m);o.rotation.x=-Math.PI/2;o.rotation.z=rot||0;
  o.position.set(x,.003,z);g.add(o)
 };
 if(sym==='line')stripe(0,0,.048,.62)
 else{stripe(-.16,0,.062,.38,.53);stripe(.020,0,.062,.38,-.53)}
 put(road,s,lane,g,3.038)
 return g
}
const loader=new GLTFLoader()
const parse=data=>loader.parseAsync(embeddedBytes(data),'')
export async function courseView(scene){
 const entries=await Promise.all([['repair',kit],['scan',scan],['phantom',ghost]].map(async ([kind,data])=>[kind,(await parse(data)).scene]));
 const originals=Object.fromEntries(entries),items=[],obstacles=[];
 for(const spec of OBSTACLES){const g=barrier(spec);scene.add(g);obstacles.push({spec,g})}
 for(const spec of PICKUPS){
  const g=new T.Group(),model=originals[spec.type].clone(true);
  model.scale.setScalar(.99);model.position.y=.175;
  const m=new T.MeshBasicMaterial({color:colors[spec.type],transparent:true,opacity:.67,depthWrite:false});
  const ring=new T.Mesh(new T.RingGeometry(.44,.49,40),m);ring.rotation.x=-Math.PI/2;ring.position.y=.006
  g.add(model,ring);put(spec.road,spec.s,spec.lane,g,3.041);g.name='pickup:'+spec.type;scene.add(g);
  let meshes=0;model.traverse(c=>{if(c.isMesh)meshes++})
  items.push({spec,g,model,ring,meshes})
 }
 for(const [id,a] of Object.entries(SECTIONS)){
  for(let s=a.enter;s<a.exit;s+=3.2){
   const w=halfRoadWidth(id,s);
   scene.add(roadMark(id,s,-w*.82,0x55d9e7))
   scene.add(roadMark(id,s,w*.82,0xffac55))
   if((s-a.enter)%9<3.2)scene.add(roadMark(id,s,-.48,0x61cbcf,'safe'))
  }
 }
 // One small directional scanner marker per real obstacle, rendered only on use.
 const flags=OBSTACLES.map(s=>{
  const cn=document.createElement('canvas');cn.width=256;cn.height=96;
  const ctx=cn.getContext('2d');ctx.fillStyle='#0c293de8';ctx.fillRect(3,3,250,90);
  ctx.strokeStyle='#7cf3e8';ctx.lineWidth=4;ctx.strokeRect(3,3,250,90);
  ctx.fillStyle='#eefffb';ctx.font='bold 27px sans-serif';ctx.textAlign='center';
  ctx.fillText(s.label,128,58);
  const tex=new T.CanvasTexture(cn);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false}));mesh.scale.set(2.45,.92,1);mesh.visible=false;
  put(s.road,s.s,s.lane,mesh,4.14);scene.add(mesh);return {id:s.id,mesh};
 })
 return {
  update(state,seconds){
   const stage=state.stage;
   for(const {spec,g,model,ring} of items){
    g.visible=stage==='land'&&!state.taken.includes(spec.id);
    if(g.visible){
     model.rotation.y=seconds*.96;model.position.y=.175+Math.sin(seconds*3+spec.s)*.042;
     ring.material.opacity=.64+Math.cos(seconds*2.9)*.16;
    }
   }
   for(const {id,mesh} of flags)mesh.visible=stage==='land'&&state.ahead.some(a=>a.id===id)
  },
  snapshot:()=>({items:items.map(x=>({id:x.spec.id,type:x.spec.type,meshes:x.meshes,visible:x.g.visible})),obstacles:obstacles.map(x=>x.spec.id),flags:flags.filter(f=>f.mesh.visible).map(f=>f.id)})
 };
}
