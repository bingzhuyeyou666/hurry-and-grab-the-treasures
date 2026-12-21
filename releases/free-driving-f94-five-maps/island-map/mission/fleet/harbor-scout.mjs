import * as T from 'three'
import art from './harbor-scout.glb'
import mask from './harbor-scout-wardrobe-spans.json'
import {embeddedBytes} from '../../embedded-assets.mjs'
// Explicit application only to the original player. Original rival and four scenario avatars stay untouched.
export async function loadHarborScout(loader){
 const root=(await loader.parseAsync(embeddedBytes(art),'')).scene;
 const nodes=Object.fromEntries(['stand','car','bike','fly','ski','transfer'].map(n=>{
  const part=root.getObjectByName('Wardrobe_'+n);if(!part)throw Error('Harbor Scout missing exact pose '+n);
  const m=[];part.traverse(o=>{if(o.isMesh)m.push(o)});
  if(!m.length)throw Error('Harbor Scout empty exact pose '+n);return [n,m]
 }));
 const kept=[];
 for(let i=0;i<mask.originalFaceCount;i++){
  if(mask.ranges.some(([a,b])=>i>=a&&i<b))continue;
  kept.push(3*i,3*i+1,3*i+2);
 }
 const actualIndex=new T.Uint16BufferAttribute(kept,1);
 const deform=new WeakMap();
 function attach(o,role){
  let body=null;
  o.traverse(c=>{if(c.isMesh&&c.geometry.attributes.position.count===mask.originalFaceCount*3&&(!c.geometry.index)&&c.material?.name==='FacetedSportswear')body=c});
  if(!body)throw Error('B05 cannot identify original clothing triangles, preserving original look');
  const withSkin=role==='transfer';
  if(withSkin&&!body.isSkinnedMesh)throw Error('B05 missing actual animated Hero-D skeleton');
  const node=nodes[role];if(!node?.length)throw Error('B05 wrong source pose '+role);
  const parts=node.map(model=>{
   const M=model.material;
   if(!withSkin){const part=new T.Mesh(model.geometry,M);part.name='Harbor Scout • '+role;part.castShadow=false;return part}
   let g=deform.get(model);
   if(!g){
    const pos=model.geometry.getAttribute('_harbor_joints'),w=model.geometry.getAttribute('_harbor_weights');
    if(!pos||!w||body.skeleton.bones.length!==19)throw Error('B05 skin attributes not matched');
    // Verified exported order (runtime PR does not infer or invent position transforms).
    const names=body.skeleton.bones.map(b=>b.name);
    if(names.join('/')!==mask.runtimeBoneOrder.join('/'))throw Error('B05 original skeleton order changed');
    g=model.geometry.clone();g.setAttribute('skinIndex',pos);g.setAttribute('skinWeight',w);deform.set(model,g);
   }
   const m=new T.SkinnedMesh(g,M);m.bind(body.skeleton,body.bindMatrix);m.frustumCulled=false;
   m.castShadow=false;m.name='Harbor Scout actor articulated suit';return m;
  });
  body.geometry=body.geometry.clone();body.geometry.setIndex(actualIndex);
  for(const m of parts)body.add(m);
  o.userData.harborScoutB05=true;
  return o
 }
 return {attach};
}
