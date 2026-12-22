import {canopyEnvelope66} from './canopy-exposure-r66.mjs'
import * as T from 'three'
const TAU=2*Math.PI,{sin,cos,hypot,max,min,floor,atan2}=Math
const sat=t=>min(1,max(0,t))
const smooth=t=>{const u=sat(t);return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
const rand=(x,z,s=0)=>{
 let h=Math.imul(floor(x*57.9)+1429*s,0x45d9f3b)^Math.imul(floor(z*63.3)+3251*s,0x9e3779b1)
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b)
 return ((h^(h>>>16))>>>0)/4294967296
}
const stands=[
 [437,211,55,22,.23],[498,218,43,13,.10],[548,193,57,24,.37],[607,201,52,19,.18],
 [424,276,36,16,-.18],[469,286,51,18,.37],[486,314,53,18,-.24],[542,283,49,20,-.12],
 [563,317,46,18,-.32],[590,283,50,20,-.17],[634,260,51,20,-.26],[691,267,56,21,.17]
].map(([x,z,a,b,t])=>[x,z,a,b,cos(t),sin(t)])
const ravines=[
 [442,270,31,4.9,.34],[489,278,42,6.3,-.53],[516,301,37,5.8,.54],[561,272,35,6.1,-.54],
 [601,309,43,7.3,.48],[649,282,58,6,-.24],[488,207,48,7,.55],[557,219,57,8,.38]
].map(([x,z,a,b,t])=>[x,z,a,b,cos(t),sin(t)])
function density(x,z,lobes){
 let s=0
 for(const [u,v,a,b,c,d] of lobes){
  const i=(x-u)*c+(z-v)*d,j=(z-v)*c-(x-u)*d;
  s=max(s,smooth(1.17-hypot(i/a,j/b)))
 }
 return s
}
export const ranges=Object.freeze({protectedRoute:13,planX:[417,713],planZ:[177,341],
 standardStart:51,lowStart:43,standardFar:172,lowFar:121})
export function standRecipe(p,dist,noise){
 const {x,y,z}=p
 if(p.type>=4||x<ranges.planX[0]||x>ranges.planX[1]||z<ranges.planZ[0]||z>ranges.planZ[1]||
  y<4.2||y>33||dist(x,z)<ranges.protectedRoute)return null
 const north=z<248-.034*(x-441),exposedRock=north&&y>14.6;
 // Preserve the naturally sparse near-facing, exposed northern ridge.
 if(exposedRock&&x<474)return null
 const q=noise(x*.092,z*.081),flow=noise(x*.032+.34*noise(x*.12,z*.16),z*.062);
 const core=density(x+(q-.5)*9,z+(flow-.5)*5,stands);
 const taper=smooth((x-417)/16)*smooth((713-x)/29)*smooth((z-177)/18)*smooth((341-z)/23);
 if(taper<.19)return null
 const r1=rand(x,z,3),r2=rand(x,z,5);
 const gully=density(x+(q-.5)*16,z+(flow-.5)*8,ravines);
 const meadow=smooth((.46-core)*3.9)*smooth((.66-flow)*3.)*smooth((z-250)/17);
 // Avoid one marching LOD curtain. Tiny, sheltered clearings open only
 // deeper into the band; the exposed opposite slope is never clear-cut.
 const cut=!north&&((core<.58&&gully>.34&&r1<taper*gully*.89)||(meadow>.19&&r2<taper*meadow*.77));
 const tall=smooth((core+.34*(flow-.5)-.29)*2.5);
 let style;
 if(exposedRock)style=r2<.54?0:3;
 else if(x>520+(q-.5)*47)style=r2<.70+core*.19?3:1;
 else if(core>.46)style=r2<.69?0:1;
 else style=r2<.68?2:1;
 const raw=mix(.79,1.29,tall)*mix(.93,1.11,r2),sy=mix(1,cut?1:exposedRock?min(raw,1.078):raw,taper);
 let width=(style===0?mix(.89,1.33,r1):style===1?mix(1.13,1.62,r1):style===2?mix(1.24,1.73,r1):mix(.91,1.43,r1))
 if(exposedRock)width=min(width,1.13);
 return {cut,style,sy,width,core,gully,taper,angle:(r1-.5)*.68,phase:(r2-.5)*11,north,exposedRock}
}
const tints=[
 [0x142f2d,0x22443b,0x38604a,0x547653],
 [0x203c31,0x376249,0x55794c,0x809557],
 [0x2b4436,0x526946,0x748757,0xa0a46d],
 [0x213938,0x325351,0x47716a,0x628476]
];
function canopy(style,lod){
 const P=[],K=[],C=[],shade=tints[style],sides=lod===0?8:6,
  c=new T.Color(),branch=style===2;
 function face(a,b,d,col,k=4){
  c.setHex(col);for(const q of [a,b,d]){P.push(...q);K.push(k);C.push(c.r,c.g,c.b)}
 }
 function profile(nodes,seed,lobing=1,foliage=true){
  const ring=nodes.map(([x,y,z,r,skew],level)=>Array.from({length:sides},(_,i)=>{
   let a=TAU*i/sides+seed+level*.28,variance=1+.14*sin(i*2.61+level*-.84+seed*3.7);
   let notch=1+lobing*.12*cos(i*3.12+level*1.41)
   return [x+cos(a)*r*variance*notch,y+(cos(a*2+level*.71)+.36*sin(a-1.6))*skew,z+sin(a)*r*(.83+.12*cos(a+level))*(.97+lobing*.15*sin(i*2.61))]
  }));
  for(let j=1;j<ring.length;j++)for(let i=0;i<sides;i++){
   const a=ring[j-1][i],b=ring[j-1][(i+1)%sides],c=ring[j][i],d=ring[j][(i+1)%sides],t=j/(ring.length-1),
    high=t>.65?3:t>.31?2:1,low=i%3===1?max(0,high-2):high-1;
   face(a,b,c,foliage?shade[low]:0x4e4334,foliage?4:5);
   if(nodes[j][3]>.001)face(b,d,c,foliage?shade[i%3===0?high:low]:0x6b5742,foliage?4:5)
  }
  if(nodes[0][3]>.001){
   const v=nodes[0];for(let i=0;i<sides;i++)face(ring[0][(i+1)%sides],ring[0][i],[v[0],v[1]-.012,v[2]],foliage?shade[0]:0x4e4334,foliage?4:5)
  }
 }
 const trunk=branch?.61:.93;
 profile([[0,-.15,0,.042,.003],[.016,.36,-.003,.028,.004],[.032,trunk,.014,.01,.002]],.19,0,false);
 if(branch){
  const groups=lod===0?4:3;
  for(let d=0;d<groups;d++){
   const a=d*2.4+.43,rx=cos(a)*(.139+d*.013),rz=sin(a)*.15,r=.235+(d%2)*.034,h=.58+d*.115;
   profile([[rx*.77,h-.23,rz,.0,.002],[rx,h-.11,rz,r*.76,.04],[rx,h+.02,rz,r,.042],[rx*.80,h+.14,rz,r*.62,.042],[rx*.63,h+.24,rz*.93,0,.006]],.61+d*.9,1);
  }
 }else{
  const tall=style===0?1.126:style===1?1.035:1.115,w=style===1?.33:style===0?.235:.255;
  const tiers=lod===0?5:3;
  for(let j=0;j<tiers;j++){
   const v=j/tiers,y=.29+v*.73,w0=w*(1-.83*v)*(1+.12*sin(j*3.1+style)),a=j*2.16+style;
   profile([[.011*v,y-.046,.018*v,w0*.50,.021],[.021*v,y+.031,.018*v,w0,.031],[.032*v,y+.155-v*.06,.030*v,w0*.55,.021],[.042*v,y+.244-v*.122,.014*v,.001,.008]],
    a,.78);
  }
  profile([[.035,tall-.215,.026,w*.19,.015],[.052,tall-.129,.027,w*.116,.013],[.082,tall,.045,0,.004]],1.49,.2);
 }
 const g=new T.BufferGeometry;
 for(const [n,a,w] of [['position',P,3],['color',C,3],['kind',K,1]])g.setAttribute(n,new T.Float32BufferAttribute(a,w));
 g.setAttribute('canopyExposure66',new T.Uint8BufferAttribute(canopyEnvelope66(g.attributes.position,i=>g.attributes.kind.getX(i)===4),4,true));
 g.computeBoundingBox();return g
}
function geometryMetrics(g){
 const p=g.attributes.position;
 return {g,triangles:p.count/3,box:g.boundingBox}
}
function newSlot(scene,mat,geometry,cap){
 const mesh=new T.InstancedMesh(geometry,mat,max(1,cap));
 mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.name='Far tree cohort / view-specific pool';scene.add(mesh);
 return {mesh,active:new Map,last:[],triangles:geometry.attributes.position.count/3}
}
function bucket(slot,item){
 const k=floor(item.x/32)*2048+floor(item.z/32);
 let v=slot.active.get(k);
 if(!v){v={bounds:new T.Box3(),items:[]};slot.active.set(k,v)}
 v.bounds.union(item.box);v.items.push(item);
}
export function makeForestBands(scene,mat,plants,models,{ground,dist,noise,shift=()=>0}){
 const types=plants.reduce((a,p)=>{if(p.type<4)a[p.type]++;return a},[0,0,0,0]);
 const all=types.reduce((a,b)=>a+b,0),stamps=new WeakMap(),planning={dressed:0,clearings:0,rejected:0,vertices:0,minLateral:Infinity,minCanopyGap:Infinity,terrainAnchored:true};
 const geometries=tints.map((_,t)=>[0,1].map(l=>{
  const g=canopy(t,l);g.userData.branch=t===2;return geometryMetrics(g)
 }));
 const counts=[0,0,0,0],probe=new T.Vector3(),scale=new T.Vector3();
 for(const p of plants){
  const recipe=standRecipe(p,dist,noise);if(!recipe)continue
  if(recipe.cut){stamps.set(p,{recipe});planning.clearings++;continue}
  const [c,f]=geometries[recipe.style],matrix=p.matrix.clone().multiply(new T.Matrix4().makeRotationY(recipe.angle)).scale(scale.set(recipe.width,recipe.sy,recipe.width*.94));
  let groundGap=Infinity,lateral=Infinity;
  for(const metric of [c,f]){
   const attr=metric.g.attributes.position,top=metric.g.attributes.kind;
   for(let i=0;i<attr.count;i++){
    probe.fromBufferAttribute(attr,i).applyMatrix4(matrix);planning.vertices++;
    if(top.getX(i)===4)groundGap=min(groundGap,probe.y-ground(probe.x,probe.z));
    lateral=min(lateral,dist(probe.x,probe.z));
   }
  }
  if(groundGap<.028||lateral<10.8){planning.rejected++;continue}
  matrix.elements[13]+=shift(p.x,p.z);
  stamps.set(p,{recipe,matrix,items:[c,f].map(metric=>({x:p.x,z:p.z,box:metric.box.clone().applyMatrix4(matrix),matrix}))});
  counts[recipe.style]++;planning.dressed++;planning.minLateral=min(planning.minLateral,lateral);planning.minCanopyGap=min(planning.minCanopyGap,groundGap);
 }
 const renderSlots=[],newSlots=geometries.map((row,type)=>row.map(m=>newSlot(scene,mat,m.g,counts[type])));
 for(const row of newSlots)renderSlots.push(...row)
 const oldSlots=models.slice(0,4).map((row,type)=>row.slice(1).map(g=>{
  if(!g.boundingBox)g.computeBoundingBox();
  return newSlot(scene,mat,g,types[type])
 }));
 for(const row of oldSlots)renderSlots.push(...row)
 let onDeck=0,cut=0,picked=[0,0,0,0],prevView=null,viewNumbers={};
 const frustum=new T.Frustum(),vp=new T.Matrix4(),priorVP=new T.Matrix4();
 const rawItems=new WeakMap();
 function begin(){
  for(const s of renderSlots)s.active.clear();
  onDeck=0;cut=0;picked.fill(0);prevView=null
 }
 function take(p,d2,grade){
  if(p.type>=4||d2<ranges.lowStart**2)return false
  onDeck++;
  const s=stamps.get(p),low=grade==='low',phase=s?.recipe.phase??0;
  const start=max(ranges.lowStart,(low?ranges.lowStart:ranges.standardStart)+phase)+(s?.recipe.cut?20:0);
  const eligible=d2>start**2;
  if(s&&eligible){
   if(s.recipe.cut){cut++;return true}
   const l=d2<(low?ranges.lowFar:ranges.standardFar)**2?0:1;
   bucket(newSlots[s.recipe.style][l],s.items[l]);picked[s.recipe.style]++;return true;
  }
  const l=d2<113**2?0:1;
  let sets=rawItems.get(p);if(!sets){sets=[null,null];rawItems.set(p,sets)}
  if(!sets[l]){
   const s=oldSlots[p.type][l];sets[l]={x:p.x,z:p.z,matrix:p.matrix,box:s.mesh.geometry.boundingBox.clone().applyMatrix4(p.matrix)}
  }
  bucket(oldSlots[p.type][l],sets[l]);return true
 }
 function pass(view){
  if(!view)return viewNumbers
  view.updateMatrixWorld();vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
  if(prevView===view&&priorVP.equals(vp))return viewNumbers
  prevView=view;priorVP.copy(vp);frustum.setFromProjectionMatrix(vp)
  let allDrawn=0,triangles=0,draws=0
  for(const s of renderSlots){
   const next=[]
   for(const cell of s.active.values()){
    if(!frustum.intersectsBox(cell.bounds))continue
    for(const item of cell.items)if(frustum.intersectsBox(item.box))next.push(item)
   }
   allDrawn+=next.length;triangles+=next.length*s.triangles;draws+=+!!next.length;
   if(next.length===s.last.length&&next.every((x,i)=>x===s.last[i]))continue
   for(let i=0;i<next.length;i++)s.mesh.setMatrixAt(i,next[i].matrix)
   s.mesh.count=next.length;
   if(next.length){s.mesh.instanceMatrix.clearUpdateRanges();s.mesh.instanceMatrix.addUpdateRange(0,next.length*16);s.mesh.instanceMatrix.needsUpdate=true}
   s.last=next
  }
  return viewNumbers={forestOriginalTrees:all,forestPlannedTrees:planning.dressed,forestPlannedClearings:planning.clearings,
   forestDiscardedPotential:planning.rejected,forestVertexChecks:planning.vertices,
   forestMinLaneCenter:planning.minLateral,forestMinCrownGroundGap:planning.minCanopyGap,
   forestQueued:onDeck,forestOpenLane:cut,forestVisible:allDrawn,forestDistantTriangles:triangles,forestDraws:draws,
   forestSpruceBand:picked[0],forestMixBand:picked[1],forestFringeBand:picked[2],forestFarBand:picked[3]}
 }
 return {begin,take,pass,planning}
}
