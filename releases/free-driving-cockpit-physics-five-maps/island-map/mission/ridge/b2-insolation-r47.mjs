// Render-only apron hillside. Ground is the existing terrain triangle
// heightfield and canopy footprints are from the unchanged live tree builder.
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=(lo,hi,x)=>{const u=clip((x-lo)/(hi-lo),0,1);return u*u*(3-2*u)};
const lobes=[
 [56,105,40,19,1.08],
 [24,98,27,20,.91],
 [82,93,37,17,.65]
];
const rays=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI*.25),Math.sin(i*Math.PI*.25)]);
const spans=[1.65,3.7,7.45,13.1,20];
export function b2ShoulderWeight(x,s,y,clearance){
 if(x<=0||x>=123||s<=68||s>=130||y<=5.9||clearance<=-.4)return 0;
 const water=ease(5.9,8.8,y),road=ease(.05,5.3,clearance);
 let best=0;
 for(const [cx,cs,rx,rs,w] of lobes){
  const z=Math.hypot((x-cx+.21*(s-cs))/rx,(s-cs+.07*(x-cx))/rs);
  best=Math.max(best,(1-ease(.53,1,z))*w);
 }
 return clip(best*water*road*ease(68,77,s)*(1-ease(122,130,s)),0,1);
}
const cell=(x,z)=>Math.floor(x/12)+':'+Math.floor(z/12);
function bracket(a,x){
 let i=0,k=a.length-1;
 if(x<=a[0])return 0;if(x>=a[k])return k-1;
 while(k-i>1){const m=(i+k)>>1;if(a[m]>x)k=m;else i=m}
 return i
}
export function b2LightResponse({ground,gridX,gridS,trees,margin}){
 const pitches=new Map(),crowns=new Map();
 const size=gridX.length;
 for(const o of trees){
  if(o.x<-25||o.x>145||o.s<43||o.s>156)continue;
  const id=cell(o.x,o.s);let a=crowns.get(id);
  if(!a)crowns.set(id,a=[]);a.push(o)
 }
 const h=(i,j)=>{
  const k=j*size+i;if(!pitches.has(k))pitches.set(k,ground(gridX[i],gridS[j]));
  return pitches.get(k)
 };
 // Interpolate the triangles exactly as the terrain uses them; neither the
 // heights nor the source PBR material are modified by this analysis.
 const H=(x,s)=>{
  const i=bracket(gridX,x),j=bracket(gridS,s);
  const u=clip((x-gridX[i])/(gridX[i+1]-gridX[i]),0,1),v=clip((s-gridS[j])/(gridS[j+1]-gridS[j]),0,1);
  if(u+v<=1)return h(i,j)+(h(i+1,j)-h(i,j))*u+(h(i,j+1)-h(i,j))*v;
  return h(i+1,j+1)+(h(i,j+1)-h(i+1,j+1))*(1-u)+(h(i+1,j)-h(i+1,j+1))*(1-v)
 };
 let active=0,shadowed=0,nearTrees=0,minAO=1;
 const field=(x,s,y)=>{
  if(x<=1||x>=117||s<=68||s>=130||y<=5.9)return null;
  const density=b2ShoulderWeight(x,s,y,margin(x,s,y));if(density<=.002)return null;
  const hx=(H(x+1.58,s)-H(x-1.58,s))/3.16,hs=(H(x,s+1.58)-H(x,s-1.58))/3.16;
  const incline=Math.hypot(hx,hs);
  let rim=0;
  for(const [ux,us] of rays){
   let horizon=0;const tangent=ux*hx+us*hs;
   for(const d of spans){
    const top=H(x+d*ux,s+d*us),intercept=(top-y-.12)/d-tangent;
    horizon=Math.max(horizon,intercept*(1-.011*d))
   }
   rim+=ease(.045,.96,horizon)**.87;
  }
  rim*=.125;
  const ax=Math.floor(x/12),as=Math.floor(s/12);let crown=0,root=0;
  for(let i=ax-1;i<=ax+1;i++)for(let j=as-1;j<=as+1;j++)for(const o of crowns.get(i+':'+j)||[]){
   const dist=Math.hypot(x-o.x,s-o.s), lift=o.y+o.h*.68-y;
   if(dist>Math.max(15,o.radius*4.65)||lift<.22)continue;
   const leaf=(o.radius*o.radius)/(o.radius*o.radius+dist*dist+lift*lift*.41);
   const near=(1-ease(.33,2.27,dist/(o.radius+.26)))*(1-ease(1.16,1.63,lift/o.h));
   crown=1-(1-crown)*(1-.56*leaf);
   root=Math.max(root,.83*near)
  }
  const contact=clip(Math.max(root,crown*.82)+rim*.61,0,.86);
  const relief=ease(.18,.88,incline);
  // Where a real cut slope is steeper and not under turf/canopy, the
  // continuous physical rock/soil blend exposes its weathered aggregate.
  let gulley=0, crest=0;
  for(const [u,v] of rays){
   const bend=(H(x+3.85*u,s+3.85*v)+H(x-3.85*u,s-3.85*v))*.5-y;
   gulley=Math.max(gulley,ease(.11,.73,bend));
   crest=Math.max(crest,ease(.08,.61,-bend));
  }
  const runoff=ease(.22,.64,incline)*gulley;
  const sideGrade=ease(.32,.77,-hs);
  // Coherent bedding near the measured creek shoulder. Coverage also requires
  // actual exposed slope or visible crests, so no painted band on flat land.
  const fold0=Math.abs(y-(14.6+.085*(x-51)+1.45*Math.sin(x*.081+s*.034)));
  const fold1=Math.abs(y-(20.95+.076*(x-57)-.95*Math.cos(x*.064-s*.094)));
  const bed=Math.max(1-ease(1.1,4.8,fold0),.53*(1-ease(.8,3.7,fold1)));
  const exposed=clip(.045+.26*relief+.22*runoff+.23*crest+.52*bed*sideGrade,0,1);
  const exposure=clip(exposed*(1-.68*root),.02,.98);
  active++;if(contact>.24)shadowed++;if(root>.20)nearTrees++;minAO=Math.min(minAO,1-contact);
  return [density,contact,exposure,clip(root*.72+rim*.35,0,1)]
 };
 field.stats=()=>({source:'existing height triangles and existing tree roots/canopy proportions',active,shadowed,nearTrees,minAO,heightNodes:pitches.size,kind:'visual only'});
 return field
}

// Existing nearby trees only; nothing is generated or moved. These may join the
// map's actual existing main-light shadow map, bounded by a fixed visual region.
export function b2ShadowCandidates(trees){
 const selected=trees.filter(o=>o.x>4&&o.x<110&&o.s>78&&o.s<122&&o.y>=5.4&&o.y<32&&o.h>=3.1&&o.radius>=.88);
 selected.sort((a,b)=>metric(a)-metric(b)||a.x-b.x||a.s-b.s);
 return new Set(selected.slice(0,24));
 function metric(a){return ((a.x-55)/42)**2+((a.s-103)/23)**2+.17*((a.y-15)/14)**2}
}
