import {cinematicOutput,PACKED_TERRAIN_GLSL,FOG_VOLUME_GLSL} from './render/cinematic.mjs';
import * as T from 'three';
import {SHOAL,smooth,shoalCell,bermShape,duneNoise} from './outer-shoal-shape.mjs';
import shade from './outer-shoal-dry.glsl';
import {makeCoherentShoal} from './signed-shoal-dressing.mjs';
import {createOuterShoalContact} from './mission/islands-shoal-ski-contact.mjs';
import rockGrain from './mission/reef/assets/rocky_terrain_02.jpg';
export {shoalCell};
const position='attribute float bedY,sed;varying vec3 wp;varying float baseY,type;void main(){wp=position;baseY=bedY;type=sed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function dryGround(surface,n){
 const {x0,x1,z0,z1}=SHOAL;
 const nx=(x1-x0)*n,nz=(z1-z0)*n,W=nx+1;
 const v=[],a=[],k=[],idx=[],oldCells=new Uint8Array((x1-x0)*(z1-z0)),oldW=x1-x0;
 for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
  oldCells[x-x0+(z-z0)*oldW]=+(Math.max(surface(x,z),surface(x+1,z),surface(x+1,z+1),surface(x,z+1))>=0);
 }
 const add=(x,y,z,base,type=0)=>{const i=v.length/3;v.push(x,y,z);a.push(base);k.push(type);return i;};
 for(let iz=0;iz<=nz;iz++)for(let ix=0;ix<=nx;ix++){
  const x=x0+ix/n,z=z0+iz/n,b=surface(x,z),s=bermShape(x,z,b);
  const d=add(x,s.y,z,b);
  if(ix&&iz){
   const o=d-W-1,left=d-1,up=d-W;
   // Adjacent triangles follow the ORIGINAL diagonal at every resolution.
   if(oldCells[Math.floor((ix-1)/n)+Math.floor((iz-1)/n)*oldW])idx.push(o,d,up,o,left,d);
  }
 }
 // Authored mineral roughs, settled into existing dry shelves, not a gameplay
 // obstacle. Their silhouettes are true geometry, not dot noise in the surf.
 const nRock=n===3?72:35;
 for(let i=0;i<nRock;i++){
  const x=899+47*duneNoise(1.193*i,16.78,11),z=503+27*duneNoise(2.21*i,6.41,21),b=surface(x,z);
  if(b<.395||!shoalCell(x,z))continue;
  const f=bermShape(x,z,b),pick=duneNoise(i*3.42,71.34,9);
  if(f.strata<.38+.14*pick)continue;
  const r=.055+Math.pow(pick,2.85)*.32,ln=r*(.65+.45*duneNoise(i*2.3,73.411,15)),
   height=r*(.22+.32*duneNoise(i*1.72,21.8,33)),t=12*duneNoise(i*3.17,18.2,38);
  const verts=[],top=add(x-r*.27,f.y+height,z+ln*.17,b,1.0);
  for(let j=0;j<6;j++){
   const th=t+j*Math.PI/3,lr=.8+.31*duneNoise(i*2.45,j*3.26,13);
   const ox=x+Math.cos(th)*r*lr,oz=z+Math.sin(th)*ln*lr,base=surface(ox,oz),y=bermShape(ox,oz,base).y;
   verts.push(add(ox,y-.018,oz,base,1.0));
  }
  for(let j=0;j<6;j++)idx.push(verts[j],top,verts[(j+1)%6]);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));
 g.setAttribute('bedY',new T.Float32BufferAttribute(a,1));
 g.setAttribute('sed',new T.Float32BufferAttribute(k,1));
 g.setIndex(idx);g.computeBoundingSphere();
 return g;
}
export function makeOuterShoal(scene,existing,shared,surface){
 const hi=dryGround(surface,3),low=dryGround(surface,2);
 const uniform={...shared,sandFine:{value:1},shoreGrain:{value:null},shoreGrainReady:{value:0}};
 const study=makeCoherentShoal(scene,uniform,surface);
 const mat=new T.ShaderMaterial({vertexShader:position,fragmentShader:cinematicOutput(PACKED_TERRAIN_GLSL+FOG_VOLUME_GLSL+shade,true),uniforms:uniform,side:T.FrontSide});
 const o=new T.Mesh(hi,mat);o.name='Outer shoal dry berm, exact baseline waterline';scene.add(o);
 let was=true,grade='standard',requested=false;
 function update(camera,quality,on=true){
  const far=Math.hypot(camera.position.x-SHOAL.xc,camera.position.z-SHOAL.zc);
  const selected=on&&far<132.;
  o.visible=selected;existing.visible=!selected;was=selected;
  const details=quality!=='low'&&far<58.;
  if(selected&&details&&!requested){
   requested=true;
   new T.TextureLoader().loadAsync(rockGrain).then(t=>{
    t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.anisotropy=4;
    uniform.shoreGrain.value=t;uniform.shoreGrainReady.value=1;
   }).catch(()=>{uniform.shoreGrainReady.value=0});
  }
  study.update(details,selected);
  o.geometry=details?hi:low;uniform.sandFine.value=+details;grade=details?'standard':'low';
 }
 return {update,study,contact:createOuterShoalContact(hi,low),stats:()=>({active:was,selected:grade,grain:!!uniform.shoreGrainReady.value,triangles:o.geometry.index.count/3,high:hi.index.count/3,low:low.index.count/3})};
}
export function shoreContactField(surface){
 const {x0,x1,z0,z1}=SHOAL,stride=4,x=(x1-x0)*stride+1,z=(z1-z0)*stride+1,lo=-1.4,span=2.7;
 const data=new Uint8Array(x*z);
 for(let j=0;j<z;j++)for(let i=0;i<x;i++){
  data[i+j*x]=Math.round(255*Math.max(0,Math.min(1,(-surface(x0+i/stride,z0+j/stride)-lo)/span)));
 }
 const t=new T.DataTexture(data,x,z,T.RedFormat,T.UnsignedByteType);
 t.minFilter=t.magFilter=T.LinearFilter;t.colorSpace=T.NoColorSpace;t.needsUpdate=true;
 return {t,b:new T.Vector4(x0,z0,x,z),v:new T.Vector2(lo,span),stride};
}
