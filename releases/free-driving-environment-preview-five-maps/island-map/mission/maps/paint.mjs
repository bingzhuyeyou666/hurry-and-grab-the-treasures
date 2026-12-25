// Object3D.clone shares materials by default. Keep stock non-player vehicles
// independent of the player's cosmetic while preserving their material groups.
export function isolateVehicleMaterials(root){
 const copies=new Map();
 const own=m=>{if(!copies.has(m))copies.set(m,m.clone());return copies.get(m)};
 root.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(own):own(o.material)});
 return root
}
export function bindPaint(update,shapes){
 const paintIds={};
 const family=(name)=>({
  ivory:'body',chalk:'body',warm:'body',shadow:'body',orange:'accent',sun:'accent',oxide:'accent',
  graphite:'trim',slate:'trim',ash:'trim','cyan guide lamps':'light','blue trim':'light'
 })[(name||'').toLowerCase()];
 const shade={ivory:1,chalk:1.22,warm:.86,shadow:.70,sun:1.15,oxide:.66,slate:1.12,ash:1.29}
 const materials=Object.fromEntries(Object.entries(shapes).map(([id,o])=>{
  const list=new Map;
  o.traverse(m=>{if(m.isMesh)for(const a of (Array.isArray(m.material)?m.material:[m.material])){
   if(a.color&&family(a.name)&&!list.has(a))list.set(a,[a.color.clone(),a.emissive?.clone()])
  }});
  return [id,list]
 }));
 update.paint=(equipped,find)=>{
  for(const [id,list] of Object.entries(materials)){
   const item=find(equipped[id]);paintIds[id]=item?.id||null
   for(const [m,[base,emit]] of list){
    const role=family(m.name),value=item?.palette?.[role];
    if(/^#[a-f0-9]{6}$/i.test(value||'')){m.color.set(value).multiplyScalar(shade[m.name]||1);if(role==='light'&&m.emissive)m.emissive.set(value)}
    else{m.color.copy(base);if(emit&&m.emissive)m.emissive.copy(emit)}
   }
  }
 }
 update.paintState=()=>({...paintIds});
 return update
}
