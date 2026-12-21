import * as T from 'three'
import rocky from './assets/rocky_terrain_02.jpg'
import {course,point,width,clamp,ease,V} from './routes.mjs'
import {ground,fieldX,fieldS,hash,noise,bins,meshHeight} from './terrain-data.mjs'
import {addRidgeScans,forestInstances,reservoirForest,foliageShade,slopeTone,ridgeMargin} from './scenery.mjs'
import {ridgeForeshoreGround62,ridgeForeshoreHeight62,ridgeForeshoreMaterial62} from './foreshore-r62.mjs'
import {foreshoreShader62} from './foreshore-shader-r62.mjs'
import {b2LightResponse} from './b2-insolation-r47.mjs'
import {b2SurfaceResources,b2SurfaceShader} from './b2-rock-surface-r47.mjs'
export async function buildGround(scene,{add,box}) {
 const tex=await new T.TextureLoader().loadAsync(rocky);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;
 const ridgeFast={value:0},b2Uniforms=await b2SurfaceResources();
 const material=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.95});
 // Keep shader-owned textures discoverable even when the last draw is from another region.
 material.b2Stone=b2Uniforms.r47stone.value;material.b2Packed=b2Uniforms.r47response.value;
 // A route-aligned UV is correct for the road, not for the nearby vertical walls.
 // Terrain is already in world coordinates; project the same rock/grass texture on
 // three axes and weight by the smooth face normal (no new texture, UV or geometry).
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 ridgeP; varying vec3 ridgeN;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nridgeP=position; ridgeN=normal;');
  shader.uniforms.ridgeFast=ridgeFast;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float ridgeFast; varying vec3 ridgeP; varying vec3 ridgeN;')
   .replace('#include <map_fragment>',[
    '#ifdef USE_MAP',
    'vec3 w=abs(normalize(ridgeN));w*=w;w*=w;w/=max(w.x+w.y+w.z,.001);',
    'vec2 sleeve=(ridgeP.yz+vec2(1.4,-3.6))/17.2;',
    'vec2 topSheet=(ridgeP.xz+vec2(-1.3,4.2))/16.;',
    'vec2 face=(ridgeP.xy+vec2(6.2,3.1))/17.2;',
    'vec3 texel;',
    'if(ridgeFast>.5){',
    'vec2 primary=w.x>=max(w.y,w.z)?sleeve:w.y>=w.z?topSheet:face;',
    'texel=texture2D(map,primary).rgb;',
    '}else{',
    'texel=texture2D(map,sleeve).rgb*w.x+texture2D(map,topSheet).rgb*w.y+texture2D(map,face).rgb*w.z;',
    '}',

    'diffuseColor.rgb*=mix(texel,vec3(.54,.53,.49),.11);',
    '#endif'
   ].join('\n'));
  b2SurfaceShader(shader,b2Uniforms);
  foreshoreShader62(shader);
 };
 material.customProgramCacheKey=()=> 'cloud ridge + B2 R47 + east foreshore R62';

 const {p,shadow}=reservoirForest();
 const rockDark62=new T.Color(0x555f5a),rockLit62=new T.Color(0x9b907a),wet62=new T.Color(0x4b524a),bank62=new T.Color();
 const b2=b2LightResponse({ground,gridX:fieldX,gridS:fieldS,trees:p,margin:ridgeMargin});
 const scans=addRidgeScans(scene);
 for(let v0=0;v0<fieldS.length-1;v0+=49)for(let u0=0;u0<fieldX.length-1;u0+=57){
  const nu=Math.min(57,fieldX.length-1-u0),nv=Math.min(49,fieldS.length-1-v0),pos=[],uv=[],idx=[],clr=[],local=[],lithic=[];
  for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){
   const x=fieldX[u0+j],s=fieldS[v0+i],oldY=ground(x,s),y=ridgeForeshoreGround62(x,s);
   pos.push(x,y,-s);uv.push(x/17,(s+y*.29)/17);
   const nx0=(ridgeForeshoreGround62(x+.7,s)-ridgeForeshoreGround62(x-.7,s))/1.4, ns0=(ridgeForeshoreGround62(x,s+.7)-ridgeForeshoreGround62(x,s-.7))/1.4;
   const key=slopeTone(x,s,y,Math.hypot(nx0,ns0),foliageShade(shadow,x,s,y));
   const shore=ridgeForeshoreMaterial62(x,s,y,oldY);
   if(shore){bank62.copy(rockDark62).lerp(rockLit62,shore.warmStone);key.lerp(bank62,.61*shore.strength)
     .lerp(wet62,.54*shore.wet).multiplyScalar(1-.22*shore.shadow*shore.strength)
     const roughLedge=ease((Math.hypot(nx0,ns0)-.44)/1.3)*.57+ease((shore.ledge-.9)/4.7)*.43;
     lithic.push(Math.round(255*shore.strength*roughLedge),Math.round(255*shore.wet),Math.round(255*shore.shadow*shore.strength))
   } else lithic.push(0,0,0);
   clr.push(key.r,key.g,key.b);
   const k=b2(x,s,y);if(k)for(const q of k)local.push(Math.round(q*255));else local.push(0,0,0,0);
   if(i&&j){
    const p=i*(nu+1)+j,u=p-nu-1;
    idx.push(u-1,u,p-1,u,p,p-1)
   }
  }
  const idxGeo=new T.BufferGeometry();
  idxGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  idxGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  idxGeo.setAttribute('b2Material',new T.Uint8BufferAttribute(local,4,true));
  idxGeo.setAttribute('ridgeStone62',new T.Uint8BufferAttribute(lithic,3,true));
  idxGeo.setAttribute('color',new T.Float32BufferAttribute(clr,3));idxGeo.setIndex(idx);idxGeo.computeVertexNormals();
  const m=new T.Mesh(idxGeo,material);m.receiveShadow=true;scene.add(m);
 }
 const treeTick=forestInstances(scene,p);
 for(let k=0;k<420;k++){
  const x=(hash(k,74)-.5)*276,s=143+hash(k,99)*376,y=ground(x,s);
  if(y<-.45||y>19)continue;
  const b=.36+2.5*hash(k,32);
  add('d',hash(k,78)>.6?0x7a8073:0x5a6a5f,new T.Vector3(x,y+b*.14+ridgeForeshoreHeight62(x,s)-meshHeight(x,s),-s),new T.Vector3(b*2,b,b*1.46),k*.29,false);
 }
 const rockTick=await scans;
 return (camera,quality)=>{ridgeFast.value=quality==='low'?1:0;treeTick(camera,quality);rockTick(camera,quality)};
}
