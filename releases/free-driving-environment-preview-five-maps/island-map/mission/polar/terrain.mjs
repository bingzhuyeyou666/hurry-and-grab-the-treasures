import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three'
import rocky from './assets/rocky_terrain_02.jpg'
import {course,point,width,clamp,ease,V} from './routes.mjs'
import {ground,fieldX,fieldS,hash,noise,bins} from './terrain-data.mjs'
import {coastalShelves} from './coastal-shelves-r48.mjs'
import {fjordVisualNode,fjordDisplayY,bankSurfaces} from './adventfjord-snowbanks.mjs'
import {fjordRockDiffuse,applyBankSurface} from './adventfjord-bank-material.mjs'
import {shoreExposure,fjordDriftTexture,fjordDriftMaterial} from './fjord-drift-r48.mjs'
export async function buildGround(scene,{add,box}) {
 const [tex,snow,arcticRock]=await Promise.all([new T.TextureLoader().loadAsync(rocky),fjordDriftTexture(),fjordRockDiffuse()]);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;
 const material=applyBankSurface(fjordDriftMaterial(new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.95}),snow),arcticRock,snow);
 terrainMaterial(material,"snow");
 // Preserve the surveyed vertices and slip/ground field; split snow shelves,
 // scoured steep faces and darker shore erosion by the actual local normal.
 const stone=new T.Color(0x354b65),frost=new T.Color(0xa8c5dd),banding=new T.Color(0x647990),key=new T.Color();
 const shale=new T.Color(0x4a6075),talc=new T.Color(0xbdd2e6),drySnow=new T.Color(0xd1e0ed),star=new T.Color(0xecf4fa);
 const glaze=(c,cover)=>c.lerp(shale,cover[0]*.43).lerp(talc,cover[0]*.105).lerp(drySnow,cover[1]*.89)
   .lerp(star,cover[1]*cover[1]*.22).multiplyScalar(1+cover[1]*.17-cover[2]*.11);
 const a=new T.Color(0x607699),b=new T.Color(0x9fb3cd),c=new T.Color(0xc4d3ed),white=new T.Color(0xf3f6ff);
 for(let v0=0;v0<fieldS.length-1;v0+=49)for(let u0=0;u0<fieldX.length-1;u0+=57){
  const nu=Math.min(57,fieldX.length-1-u0),nv=Math.min(49,fieldS.length-1-v0),pos=[],uv=[],idx=[],clr=[];
  for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){
   const x=fieldX[u0+j],s=fieldS[v0+i],y=fjordDisplayY(x,s);
   pos.push(x,y,-s);uv.push(x/17,(s+y*.29)/17);
   const n=noise(x*.122,s*.11);
   const key=a.clone().lerp(b,clamp(n+.33+Math.sin(y*.14)*.11)).lerp(c,ease((y-60)/25)*.7);
   key.lerp(white,ease((y-15+14*n)/28));key.multiplyScalar(1.19+n*.32);
   clr.push(key.r,key.g,key.b);
   if(i&&j){
    const p=i*(nu+1)+j,u=p-nu-1;
    idx.push(u-1,u,p-1,u,p,p-1)
   }
  }
  const idxGeo=new T.BufferGeometry();
  idxGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  idxGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  idxGeo.setAttribute('color',new T.Float32BufferAttribute(clr,3));idxGeo.setIndex(idx);idxGeo.computeVertexNormals();
  const normal=idxGeo.attributes.normal,colors=idxGeo.attributes.color;
  const flakes=new Uint8Array(normal.count*4),cold=new Float32Array(normal.count*3);
  for(let q=0;q<normal.count;q++){
   const j=q*3,x=pos[j],y=pos[j+1],s=-pos[j+2];
   if(y>-.015&&s>93&&s<263){
    const dx=ground(x+.70,s)-ground(x-.70,s),dz=ground(x,s+.70)-ground(x,s-.70);
    const flat=1/Math.sqrt(1+(dx*dx+dz*dz)/1.96);
    const v=shoreExposure(x,s,y,flat);
    for(let l=0;l<4;l++)flakes[q*4+l]=Math.round(255*v[l]);
   }
   const rel=fjordVisualNode(x,s).relief||0,up=Math.abs(normal.getY(q));
   const cover=bankSurfaces(x,s,y,Math.sqrt(Math.max(0,1-up*up))/Math.max(.30,up),rel);
   cold.set(cover,j);
   if(y<1.9){key.setRGB(clr[j],clr[j+1],clr[j+2]);glaze(key,cover);colors.setXYZ(q,key.r,key.g,key.b);continue;}
   const coat=ease((y-2)/9),slope=1-Math.abs(normal.getY(q)),step=Math.sin(y*1.72+s*.119+x*.074+noise(x*.047,s*.036)*3.8)*.5+.5;
   const chipped=noise(x*.47+1.8,s*.38-.7),low=ease((26-y)/22)-.12*chipped;
   const rock=ease((slope-.18)/.52)*coat;
   const crack=ease((.55-step+chipped*.41)/.78);
   const valley=ease((Math.abs(x)-14)/18);
   key.setRGB(clr[j],clr[j+1],clr[j+2]);
   key.lerp(stone,rock*(.46+.31*crack)*valley).lerp(banding,rock*(1-crack)*.37*valley);
   const flat=ease((Math.abs(normal.getY(q))-.56)/.41)*coat;
   key.lerp(frost,flat*(.19+.27*step)*valley).multiplyScalar(1-.22*low*rock);
   glaze(key,cover);colors.setXYZ(q,key.r,key.g,key.b);
  }
  idxGeo.setAttribute('driftR48',new T.BufferAttribute(flakes,4,true));
  idxGeo.setAttribute('coldBank',new T.BufferAttribute(cold,3));
  const m=new T.Mesh(idxGeo,material);m.receiveShadow=true;scene.add(m);
 }
 const coast=coastalShelves();
 const ledges=new T.BufferGeometry();
 ledges.setAttribute('position',new T.Float32BufferAttribute(coast.xyz,3));ledges.setAttribute('color',new T.Float32BufferAttribute(coast.color,3));
 ledges.setAttribute('uv',new T.Float32BufferAttribute(coast.uv,2));ledges.setAttribute('driftR48',new T.Uint8BufferAttribute(coast.field,4,true));
 ledges.setIndex(coast.index);ledges.computeVertexNormals();
 const coat=new Float32Array(coast.xyz.length),shelfN=ledges.attributes.normal,shelfC=ledges.attributes.color;
 for(let i=0;i<shelfN.count;i++){
  const x=coast.xyz[3*i],y=coast.xyz[3*i+1],s=-coast.xyz[3*i+2],up=Math.abs(shelfN.getY(i));
  const k=bankSurfaces(x,s,y,Math.sqrt(Math.max(0,1-up*up))/Math.max(.28,up),0,true);
  coat.set(k,3*i);key.setRGB(shelfC.getX(i),shelfC.getY(i),shelfC.getZ(i));glaze(key,k);
  shelfC.setXYZ(i,key.r,key.g,key.b);
 }
 ledges.setAttribute('coldBank',new T.BufferAttribute(coat,3));
 const rooted=new T.Mesh(ledges,material);rooted.name='R48 wind-cut snow and shore shelves';rooted.receiveShadow=true;scene.add(rooted);
 for(let k=0;k<11800;k++){
  const x=(hash(k,2)-.5)*416,s=-305+hash(k,7)*885,y=ground(x,s),n=hash(k,59);
  if(y<2||y>79||hash(k,8)<.68||Math.abs(x)<14&&s<144||s< -77&&s> -290&&Math.abs(x+15)<29)continue;
  const i=Math.floor(x/8),j=Math.floor(s/8);
  let skip=false;
  if(s<155)for(let q=i-1;q<=i+1;q++)for(let r=j-1;r<=j+1;r++)for(const [ax,ay,as,w] of bins.get(q+':'+r)||[]){
   if(Math.hypot(x-ax,s-as)<w+3.1){skip=true;break}
  }
  if(skip)continue;
  if(y<15&&noise(x*.046,s*.037)<.43)continue;
  const h=.66+4.1*n**2,w=.56*h+.16;
  const palette=[0x283b52,0x364c62,0x4c657c,0x657f96,0x738ca5];
  const color=palette[Math.floor(hash(k,42)*palette.length)];
  for(let q=0;q<(y<33?3:2);q++){
   const mul=(.92-q*.22+hash(k,q)*.13);
   add('f',color,new T.Vector3(x,fjordDisplayY(x,s)+h*(.38+q*.18),-s),new T.Vector3(w*mul,h*.65*(1+hash(k,q)*.07),w*mul),n*2,false)
  }
  if(y<31)box(0x655744,x,fjordDisplayY(x,s)+h*.13,s,.09,h*.26,.09,0,false);
 }
 for(let k=0;k<420;k++){
  const x=(hash(k,74)-.5)*276,s=143+hash(k,99)*376,y=ground(x,s);
  if(y<-.45||y>19)continue;
  const b=.36+2.5*hash(k,32);
  add('d',hash(k,78)>.6?0x7a8073:0x5a6a5f,new T.Vector3(x,fjordDisplayY(x,s)+b*.14,-s),new T.Vector3(b*2,b,b*1.46),k*.29,false);
 }
}
