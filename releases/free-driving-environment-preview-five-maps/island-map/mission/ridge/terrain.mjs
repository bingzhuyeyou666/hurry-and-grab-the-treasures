import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three'
import rocky from './assets/rocky_terrain_02.jpg'
import {course,point,width,clamp,ease,V} from './routes.mjs'
import {ground,fieldX,fieldS,hash,noise,bins,meshHeight} from './terrain-data.mjs'
import {addRidgeScans,forestInstances,reservoirForest,foliageShade,slopeTone,ridgeMargin} from './scenery.mjs'
import {ridgeForeshoreGround62,ridgeForeshoreHeight62,ridgeForeshoreMaterial62} from './foreshore-r62.mjs'
import {foreshoreShader62} from './foreshore-shader-r62.mjs'
import {b2LightResponse} from './b2-insolation-r47.mjs'
import {gorgeNode,gorgeGridHeight,gorgeSurface,surveyedFirSite} from './swiss-gorge-visual.mjs'
import {surveyedFirInstances} from './swiss-gorge-firs.mjs'
import {b2SurfaceResources,b2SurfaceShader} from './b2-rock-surface-r47.mjs'
export async function buildGround(scene,{add,box}) {
 const tex=await new T.TextureLoader().loadAsync(rocky);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;
 const ridgeFast={value:0},b2Uniforms=await b2SurfaceResources();
 const material=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.95});
 terrainMaterial(material,"soil");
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
 const rockTick=await addRidgeScans(scene,gorgeSurface);
 const scanTex=v=>{const t=v.clone();t.wrapS=t.wrapT=T.RepeatWrapping;return t};
 const rockFabric=new T.MeshStandardMaterial({name:'In-place CC0 cliff facies',map:scanTex(rockTick.surface.map),normalMap:scanTex(rockTick.surface.normalMap),roughnessMap:scanTex(rockTick.surface.roughnessMap),normalScale:new T.Vector2(.56,.56),color:0xc2c0ae,roughness:1,metalness:0,vertexColors:true});
 terrainMaterial(rockFabric,"stone");
 const stoneA=new T.Color(0x9b9d8b),stoneB=new T.Color(0x626d60),pine=new T.Color(0x6b8764),pineDry=new T.Color(0x7f956b);
 const realisticFirs=[],stockFirs=[];
 for(const o of p){
  if(surveyedFirSite(o.x,o.s,meshHeight(o.x,o.s))){const y=gorgeSurface(o.x,o.s);realisticFirs.push({...o,y:y-.14,h:o.h*.83});}
  else stockFirs.push({...o,y:o.y+gorgeSurface(o.x,o.s)-ridgeForeshoreHeight62(o.x,o.s)});
 }
 const firReady=surveyedFirInstances(scene,realisticFirs);
 for(let v0=0;v0<fieldS.length-1;v0+=49)for(let u0=0;u0<fieldX.length-1;u0+=57){
  const nu=Math.min(57,fieldX.length-1-u0),nv=Math.min(49,fieldS.length-1-v0),pos=[],uv=[],idx=[],clr=[],local=[],lithic=[];
  for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){
   const x=fieldX[u0+j],s=fieldS[v0+i],oldY=ground(x,s),base=ridgeForeshoreGround62(x,s),scenic=gorgeNode(x,s,base),y=scenic.y;
   pos.push(x,y,-s);uv.push(x/17,(s+y*.29)/17);
   const nx0=(gorgeGridHeight(x+.7,s)-gorgeGridHeight(x-.7,s))/1.4, ns0=(gorgeGridHeight(x,s+.7)-gorgeGridHeight(x,s-.7))/1.4;
   const key=slopeTone(x,s,y,Math.hypot(nx0,ns0),foliageShade(shadow,x,s,y));
   if(scenic.k>0){
    const slope=Math.hypot(nx0,ns0),r=ease((slope-.34)/1.23),band=.5+.5*Math.sin(y*.61+x*.092-s*.044);
    const turn=stoneA.clone().lerp(stoneB,.42*band+.29*ease((slope-.54)/1.23)),
      plant=pine.clone().lerp(pineDry,noise(x*.084,s*.057));
    plant.lerp(turn,r*.91).multiplyScalar(1.10+.17*noise(x*.122,s*.11));
    key.lerp(plant,scenic.k*.8);
   }
   const shore=ridgeForeshoreMaterial62(x,s,base,oldY);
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
  // Partition the exact source triangles (no overlay or offset). Roadside
  // and water-facing steep walls get real sampled rock PBR. Horizontal
  // surfaces, guardrails, road lanes, markers, waterline and structures keep
  // their stock material and geometry.
  const keep=[],rep=[],repUV=[],repNorm=[],repCol=[],physNormals=idxGeo.attributes.normal.array;
  for(let a=0;a<idx.length;a+=3){
   const ix=idx[a],iy=idx[a+1],iz=idx[a+2],tri=[ix,iy,iz];
   const x=(pos[3*ix]+pos[3*iy]+pos[3*iz])/3,s=-(pos[3*ix+2]+pos[3*iy+2]+pos[3*iz+2])/3;
   const y=(pos[3*ix+1]+pos[3*iy+1]+pos[3*iz+1])/3;
   const meanUp=Math.abs((physNormals[3*ix+1]+physNormals[3*iy+1]+physNormals[3*iz+1])/3);
   const cutting=x>108&&x<147&&s>34&&s<137&&y>17.4&&meanUp<.68;
   const gorge=x>86&&x<143&&s>184&&s<402&&y>4.4&&meanUp<.62;
   const opposite=x< -64&&x> -141&&s>183&&s<370&&y>6.7&&meanUp<.53;
   if(!(cutting||gorge||opposite)||tri.some(k=>pos[k*3+1]<2.9)){keep.push(...tri);continue;}
   for(const k of tri){
    const X=pos[3*k],Y=pos[3*k+1],Z=pos[3*k+2],b=.84+.12*noise(X*.176-Y*.20,Z*.068)+.13*ease((Y-6)/22);
    rep.push(X,Y,Z);repNorm.push(physNormals[3*k],physNormals[3*k+1],physNormals[3*k+2]);
    repUV.push(-Z*.095+X*.039+Y*.013,Y*.102+Z*.018);
    repCol.push(b*.98,b*.99,b*.99);
   }
  }
  if(rep.length){
   const scanG=new T.BufferGeometry();
   scanG.setAttribute('position',new T.Float32BufferAttribute(rep,3));scanG.setAttribute('normal',new T.Float32BufferAttribute(repNorm,3));
   scanG.setAttribute('uv',new T.Float32BufferAttribute(repUV,2));scanG.setAttribute('color',new T.Float32BufferAttribute(repCol,3));
   const skin=new T.Mesh(scanG,rockFabric);skin.name='Rock Face 02: original triangular cloth';skin.receiveShadow=true;scene.add(skin);
  }
  if(keep.length){idxGeo.setIndex(keep);const m=new T.Mesh(idxGeo,material);m.receiveShadow=true;scene.add(m);}else idxGeo.dispose();
 }
 const treeTick=forestInstances(scene,stockFirs);
 for(let k=0;k<420;k++){
  const x=(hash(k,74)-.5)*276,s=143+hash(k,99)*376,y=ground(x,s);
  if(y<-.45||y>19)continue;
  const b=.36+2.5*hash(k,32);
  add('d',hash(k,78)>.6?0x7a8073:0x5a6a5f,new T.Vector3(x,y+b*.14+gorgeSurface(x,s)-meshHeight(x,s),-s),new T.Vector3(b*2,b,b*1.46),k*.29,false);
 }
 const firTick=await firReady;
 return (camera,quality)=>{ridgeFast.value=quality==='low'?1:0;treeTick(camera,quality);rockTick(camera,quality);firTick(camera,quality)};
}
