import {terrainMaterial} from '../../render/cinematic.mjs';
import {shellHeight55} from "./cape-blocks-r55.mjs";
import * as T from 'three'
import {bedAt,axis,route,width,clamp,ease} from './routes.mjs'
const CAPES=[
 {x:103,s:58,rx:21,rs:30,h:7.4,a:.53},
 {x:115,s:361,rx:24,rs:33,h:8.6,a:1.04},
 {x:-83,s:416,rx:17,rs:28,h:7.9,a:.62},
 {x:96,s:515,rx:18,rs:20,h:5.8,a:.41}
];
const green=new T.Color(0xb6bd8b),shadow=new T.Color(0x99a194),chalk=new T.Color(0xe8e4cf),foam=new T.Color(0xf8efcd);
const angleTau=Math.PI*2;
const zones=Object.keys(route);
export function caySafe(x,s){
 if(s>=215&&s<=252&&Math.abs(x)<21)return -1;
 let extra=1000;
 for(const id of zones){
   const [a,b]=route[id];if(s<a-1.8||s>b+1.8)continue;
   const h=id.startsWith('air')?32:id==='reef'||id==='outer'?12.5:10.4;
   extra=Math.min(extra,Math.abs(x-axis(id,clamp(s,a,b)))-width(id,s)-h)
 }
 for(const [lx,ls,r] of [[-38,438,12],[87,467,12],[48,321,10]]) extra=Math.min(extra,Math.hypot(x-lx,s-ls)-r)
 return extra
}
function cap(a){
 const r=Math.cos(a*4+1.21)*Math.sin(a*7-.83);
 return r*.57+Math.cos(a*3+1.9)*.34
}
function buildCay(q,segments,levels){
 const g=new T.BufferGeometry(),p=[],c=[],index=[],bands=levels.length;
 for(let j=0;j<=segments;j++){
  const a=(j%segments)/segments*angleTau, c0=Math.cos(a),s0=Math.sin(a);
  const cut=ease((Math.cos(a*3.2+q.s)*Math.sin(a*5.8+2.1)-.01)*2.45);
  for(let k=0;k<bands;k++){
   const t=levels[k],structure=.10*Math.cos(a*3+q.s*.043)+.062*Math.cos(a*9+q.s*.012);
   const outer=(1-t*t*(.52+.18*cut))*(.86+structure+.044*Math.cos(t*19+a*4))*(.91+.082*Math.cos(t*21+a*q.a));
   const H=shellHeight55(q.s)||q.h;
   const face=H*t*(.89+.10*cap(a)-.16*cut);
   const x=q.x+q.rx*outer*c0,s=q.s+q.rs*outer*s0,y=bedAt(x,s)-.22+face;
   if(!Number.isFinite(y))throw new Error('Invalid cay profile');
   p.push(x,y,-s);
   // Low flattened limestone benches; narrow grass on the irregular crown.
   const sunlight=.89+.18*ease((c0*.71+s0*.43+.70)*.67);
   const tone=chalk.clone().lerp(foam,ease((Math.cos(a*7+.7*t)*.5+.5)*.93))
     .lerp(shadow,(1-t)*.23+.20*cut).lerp(green,ease((t-.82)*5.2)*.76);
   tone.multiplyScalar(sunlight);c.push(tone.r,tone.g,tone.b)
  }
 }
 for(let k=0;k<bands-1;k++)for(let i=0;i<segments;i++){
  const a=i*bands+k,b=a+bands;index.push(a,b,a+1,b,b+1,a+1)
 }
 const pole=p.length/3,y=bedAt(q.x,q.s)+(shellHeight55(q.s)||q.h)*.90;
 p.push(q.x,y,-q.s);c.push(green.r,green.g,green.b);
 for(let i=0;i<segments;i++)index.push(i*bands+bands-1,(i+1)*bands+bands-1,pole);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
 return g
}
export const cayProfiles=()=>CAPES.map(q=>[q,buildCay(q,78,[0,.095,.19,.31,.46,.52,.60,.73,.82,.88,.94,1]),buildCay(q,39,[0,.19,.46,.60,.82,.94,1])]);
export function addReefCays(scene,{skipOldEastCape=false}={}){
 const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.89});
 terrainMaterial(mat,"stone");
 const g=cayProfiles().flatMap(([q,hi,low],i)=>{
  if(skipOldEastCape&&q.s===361){hi.dispose();low.dispose();return [];}
  const m=new T.Mesh(hi,mat);m.name='礁外奶白岩台 · '+i;m.receiveShadow=true;
  const other=new T.Mesh(low,mat);other.name='远礁轮廓 '+i;other.visible=false;
  scene.add(m,other);return {q,m,other};
 });
 return (camera,quality)=>{
  const c=camera.position;
  for(const {q,m,other} of g){
    const ds=Math.hypot(c.x-q.x,c.z+q.s),high=ds<(quality==='low'?113:188);
    m.visible=high;other.visible=!high;
  }
 }
}

