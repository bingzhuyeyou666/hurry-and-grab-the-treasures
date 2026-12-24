// Sculpted banks, never reachable by the constrained route controller.
import * as T from 'three'
import {EAST_TERMINAL_QUAY} from './terminal-shapes.mjs'
import rock from './assets/rocky_terrain_02.jpg'
import {outsideWaterfrontRelief} from './estuary-relief.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,x)=>a+(b-a)*x
const hash=(i,j)=>{const x=Math.sin(i*124.91+j*978.12+35.9)*43758.5453;return x-Math.floor(x)}
function noise(u,v){
 const x=Math.floor(u),z=Math.floor(v),a=ease(u-x),b=ease(v-z);
 return mix(mix(hash(x,z),hash(x+1,z),a),mix(hash(x,z+1),hash(x+1,z+1),a),b)
}
export function height(u,v){
 const n=noise(u*.023,v*.025),d=noise(u*.069,v*.063),d2=noise(u*.171,v*.161),d3=noise(u*.33,v*.38);
 const peaks=22+29*n+5*d+12*d2+2*d3+13*Math.sin(v*.061)+13*Math.sin(v*.012);
 const rill=ease((noise(v*.052+u*.019,v*.037-u*.064)-.60)/.25)*ease((u-14)/37)*ease((181-u)/65);
 const terrace=ease((d-.46)/.47)*ease((u-21)/28)*ease((187-u)/31);
 return Math.max(-12,peaks*ease((u-3+9*d+4*n)/81)*ease((210-u)/98)-3.9+1.35*d3-7.2*rill-2.9*terrace)
}
export function bankStart(side,s){
 return (side>0?111:81)+26*noise(12+side,s*.012)+5*noise(4+side,s*.051)+11*Math.sin(s*.031+side*4)
}
export async function shore(scene,add){
 const trees=[],shoreline=[];
 const texture=await new T.TextureLoader().loadAsync(rock);texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const material=new T.MeshStandardMaterial({map:texture,roughness:.94,vertexColors:true,side:T.DoubleSide});
 for(let side of [-1,1]){
  const g=new T.BufferGeometry(),p=[],uv=[],color=[],tri=[],nx=81,ns=370;
  for(let j=0;j<=ns;j++)for(let i=0;i<=nx;i++){
   const u=i*2.66,s=j*2.6-245;
   const shore=bankStart(side,s);
   const x=(shore+u)*side,y=outsideWaterfrontRelief(side,u,s,height(u,s+side*243));
   p.push(x,y,-s);uv.push(x/48,(s+y*.41)/48);
   const f=clamp(y*.043),shade=noise(u*.063,s*.049),gravel=ease((noise(u*.13,s*.094)-.38)/.51),rise=ease((y-8)/34);
   const lee=.91+shade*.13;
   color.push((1.58-.50*f+.22*gravel*rise)*lee,(1.51+.10*f-.17*gravel*rise)*lee,(1.25-.22*f+.17*gravel*rise)*lee);
   if(i&&j){
    const k=j*(nx+1)+i;
    if(side===1)tri.push(k-nx-2,k-nx-1,k-1,k-1,k-nx-1,k);else tri.push(k-1,k-nx-1,k-nx-2,k,k-nx-1,k-1)
   }
   if(y>3&&y<31&&hash(i,j+193)>.80){
    const size=1.7+hash(j,i)*4.8;
    trees.push([x,y,s,size]);if(hash(i*3,j+4)>.55)trees.push([x+1.2,y-.7,s+1,size*.76])
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setIndex(tri);g.computeVertexNormals();scene.add(new T.Mesh(g,material));shoreline.push({id:side===1?'rendered-east-bank':'rendered-west-bank',geometry:g});
 }
 forest(scene,trees);return shoreline;
}
export function terminal({box,line,cylinder},rand,showLegacyEastSkyline=true,showLegacyEastFace=true){
 const stone=0x6f797c,pillar=0xe1d4be;
 // Quays are continuous tops, so the skyline does not appear to float.
 const physicalFaces=[
  {id:'physical-terminal-quay',x:0,y:.32,s:609,w:310,h:2.53,d:100},
   EAST_TERMINAL_QUAY,
  {id:'physical-east-terminal-extension',x:105,y:.34,s:299,w:34,h:2.4,d:18}
 ];
 const placeFace=({x,y,s,w,h,d})=>box(stone,x,y,s,w,h,d);
 placeFace(physicalFaces[0]);
 box(0x515e5f,0,1.61,559.4,308,.33,.62);
 if(showLegacyEastFace)placeFace(physicalFaces[1]);
 placeFace(physicalFaces[2]);
 for(let k=-138;k<139;k+=4){
  box(0x3c4a4b,k,.53,558.95,.28,1.79,.29);
  box(0xe1b153,k,1.73,559.38,.43,.18,.49)
 }
 for(let i=0;i<46;i++){
  const x=-137+i*6.11,s=585+rand()*39,h=6+rand()**1.8*33,w=4.3+rand()*3;
  const c=[0x8e9d9e,0xb8b8a6,0x81919a,0x8a9296,0xd8cbbb][i%5];
  box(c,x,.5*h+1.6,s,w,h,7.2,0,false);
  box(0x52636a,x,h+1.79,s,w+.23,.42,7.44,0,false);
  box(c,x,h+2.35,s,w*.6,1.4,4.7,0,false);
  for(let j=3;j<h+.1;j+=1.63){
   box(0x344c58,x,j,s-3.625,w*.88,.77,.07,0,false);
   if(rand()<.21)box(0xffcc82,x+w*.15,j,s-3.68,w*.14,.71,.08,0,false)
  }
  for(const side of [-1,1])box(0xd4d6ca,x+side*w*.32,.5*h+1.59,s-3.71,.13,h,.17,0,false)
 }
 for(let i=0;i<36;i++){
  const x=87+rand()*24,s=224+rand()*73,h=6+rand()*17;
  // Deliberately consume the original RNG draw even with the paired art enabled.
  const facade=rand()>.5?0xb7aea1:0x91a1a5;
  if(showLegacyEastSkyline){
   box(facade,x,h*.5+1.6,s,5,h,7,0,false);
   for(let j=3;j<h;j+=2)box(0x455e69,x-2.51,j,s,.14,.68,5.75,0,false);
  }
 }
 // A final cable bridge is blocked off beyond the capture line, not a phantom route.
 const S=532;
 for(const side of [-1,1]){
  const q=side*33;
  for(const z of [-3.1,3.1]){
   line(pillar,[q,1,S+z],[q,36,S+z*.64],1.09);
   for(let j=1;j<=6;j++)for(let k of [-1,1]){
    line(0xb66c42,[q,29.8+j*.91,S+z*.64],[q+k*(j*4.5+2),10.18,S+z*.9],.079)
   }
   box(0xff8836,q,36.03,S+z*.64,1.24,.31,1.24)
  }
  box(pillar,q,30,S,1.17,1.03,5.19)
 }
 return physicalFaces;
}
// Two intersecting alpha-cutout planes for each distant tree. Original deterministic
// billboards use opaque cutout depth, not large angular stones on the ridge.
function forest(scene,trees){
 for(let variant=0;variant<3;variant++){
  const cv=document.createElement('canvas');cv.width=192;cv.height=320;
  const g=cv.getContext('2d');g.fillStyle='#544b38';g.fillRect(92,110,9,205);
  let seed=23+variant*673;
  const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
  for(let j=0;j<72;j++){
   const k=1-j/72,y=14+k*256;
   const span=(22+56*k)*(.74+rand()*.26);
   for(const side of [-1,1]){
    const x=94+side*span,dip=9+rand()*24;
    g.strokeStyle=side>0?'#2c493c':'#465d42';g.lineWidth=3;
    g.beginPath();g.moveTo(95,y-17);g.lineTo(x,y+dip);g.stroke();
    for(let i=0;i<28;i++){
     const u=rand(),X=95+side*span*u,Y=y-21+(dip+18)*u+rand()*11;
     const c=Math.floor((side>0?40:63)+rand()*32);
     g.fillStyle='rgb('+(c-15)+','+(c+18)+','+(c-10)+')';g.beginPath();g.ellipse(X,Y,2+rand()*7,3+rand()*9,side*.65,0,Math.PI*2);g.fill()
    }
   }
  }
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map,alphaTest:.43,side:T.DoubleSide});
  const part=trees.filter((_,i)=>i%3===variant);
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,part.length*2),pivot=new T.Object3D;
  let n=0;
  for(const [x,y,s,h] of part){
   for(const a of [0,Math.PI*.5]){
    pivot.position.set(x,y+h*.41,-s);pivot.rotation.y=rand()*.12+a;
    pivot.scale.set(h*(.5+rand()*.22),h*1.13,1);pivot.updateMatrix();mesh.setMatrixAt(n++,pivot.matrix)
   }
  }
  scene.add(mesh);
 }
}

