import {terrainMaterial} from '../../render/cinematic.mjs';
import {addDryWestReefBank,paintDryWestShelf,dryWestVisualHeight} from './west-dry-reef-bank.mjs'
import * as T from 'three'
import {REEF_STRIP} from './reef-world-flight.mjs'
import {V,clamp,ease,axis,deck,bed,bedAt,bedTriangles,pockets,crossovers,stageName,point,route,width,rings,solids,rampY,tide,wet,advisory,arch,REEF_DOCK_PLATFORM,REEF_DOCK_POSTS} from './routes.mjs'
import {reefVisualMarkers63,reefLighthouses63} from './marker-contact-r63.mjs'
import {environment} from './environment.mjs'
import {reefLittoral} from './littoral-visual.mjs'
import {preparePalmGrove,isScannablePalm} from './palm-grove-lod.mjs'
import {addOuterReefContact} from './outer-reef-contact.mjs'
import {contactSolid} from './outer-reef-contact-layout.mjs'
import {reefWake} from './wake.mjs'
import {addReefCays} from './headlands.mjs'
import {reefScenicSurface,visualReefRelief} from './waimanalo-scenic-relief.mjs'
import {REEF_B2} from './reef-world-pickup.mjs'
import {shoreSites,postParts} from './shore-watch-posts.mjs'
import substrate from './assets/rocky_terrain_02.jpg'
import asphalt from './assets/asphalt_02.jpg'
const vec=(...a)=>new T.Vector3(...a), up=vec(0,1,0), white=0xf8eee0, orange=0xff642a, gold=0xffb644, graphite=0x263a47, cream=0xf6e9bf, teal=0x35d8c6;
let state=18227;
const rand=()=>((state=1664525*state+1013904223>>>0)/4294967296)
// Keep the same instance batches/triangles and never grow rocks into navigation.
// Soft silhouettes and limestone laminations are baked over the existing unit sphere.
function limestone(){
 const g=new T.IcosahedronGeometry(.5,1),p=g.attributes.position,
  tint=new Float32Array(p.count*3),norm=g.attributes.normal;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const cut=.89+.085*Math.sin(9*x-7*y+2.4*z)*Math.cos(11*z+5*y);
  const facet=1.-.073*Math.pow(Math.max(0.,Math.sin(15.2*x+13*z-9*y)),2.3);
  const Y=Math.sign(y)*Math.pow(2.*Math.abs(y),.82)*.486;
  const grain=.5+.5*Math.sin(37*(y+.073*x-.054*z)+2.*Math.sin(12*x+7*z));
  const band=.90+.17*grain+.032*Math.cos(23*x-17*z);
  p.setXYZ(i,x*cut*facet,Y*(.91+.066*grain),z*cut*facet);
  tint.set([band*1.014,band*.991,band*(.93+grain*.054)],i*3);
  // The existing smooth radial normal is slightly flattened along sediment strata.
  const nx=norm.getX(i),ny=norm.getY(i)*.87,nz=norm.getZ(i),n=Math.hypot(nx,ny,nz)||1;
  norm.setXYZ(i,nx/n,ny/n,nz/n);
 }
 g.setAttribute('color',new T.BufferAttribute(tint,3));
 return g
}
function instant(scene){
 const collections=new Map,stockShelfRock=[],stockPalm=[];
 const shapes={b:new T.BoxGeometry(1,1,1),c:new T.CylinderGeometry(.5,.5,1,12),k:new T.CylinderGeometry(.25,.5,1,14),d:limestone(),f:new T.ConeGeometry(.5,1,10)};
 const q=new T.Quaternion,mat=new T.Matrix4;
 const flat=new T.MeshStandardMaterial({roughness:.79,metalness:.09});
 terrainMaterial(flat,"road");
 const reefRock=new T.MeshStandardMaterial({roughness:.93,metalness:.015,vertexColors:true});
 terrainMaterial(reefRock,"stone");
 function add(key,c,p,size,rotation,casts=true,role=''){
  const id=key+(casts?1:0)+':'+Math.floor(p.z/84)+':'+Math.floor(p.x/112)+role;
  if(!collections.has(id))collections.set(id,{key,items:[],casts,role});
  const orient=typeof rotation==='number'?q.setFromAxisAngle(up,rotation):rotation||q.identity();
  const m=mat.compose(p,orient,size).clone();
  collections.get(id).items.push([m,c])
 }
 function box(c,x,y,s,w,h,d,yaw=0,casts=true){add('b',c,vec(x,y,-s),vec(w,h,d),yaw,casts)}
 function cylinder(c,x,y,s,r,h){add('c',c,vec(x,y,-s),vec(r*2,h,r*2))}
 function line(c,A,B,w,d=w,casts=true,role=''){
  const p=vec(A[0],A[1],-A[2]),v=vec(B[0],B[1],-B[2]).sub(p);
  const len=v.length();if(len<.0001)return;
  add('b',c,p.addScaledVector(v,.5),vec(w,len,d),new T.Quaternion().setFromUnitVectors(up,v.normalize()),casts,role)
 }
 function flush(){
  for(const {key,items,casts,role} of collections.values()){
   const i=new T.InstancedMesh(shapes[key],key==='d'?reefRock:flat,items.length);
   i.castShadow=casts;i.receiveShadow=true;
   for(let j=0;j<items.length;j++){i.setMatrixAt(j,items[j][0]);i.setColorAt(j,new T.Color(items[j][1]))}
   if(role==='one-decorative-shelf-rock'){i.name='Former smooth decorative shelf rock';stockShelfRock.push(i);}
   if(role==='replaceable-dry-palm')stockPalm.push(i);
   scene.add(i);
  }
 }
 return {box,line,cylinder,add,flush,stockShelfRock,stockPalm}
}
function lettering(text,col,ink,w=512,h=128,size=64,slant=false){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const g=cv.getContext('2d');g.fillStyle=col;g.fillRect(0,0,w,h);
 if(slant){
  g.fillStyle=ink;for(let i=-64;i<w+64;i+=94){g.beginPath();g.moveTo(i,-1);g.lineTo(i+43,-1);g.lineTo(i-36,h+1);g.lineTo(i-79,h+1);g.closePath();g.fill()}
 }else{
  g.font='900 '+size+'px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;
  g.fillText(text,w/2,h*.49,w*.91);
 }
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:col==='transparent',depthWrite:col!=='transparent'})
}
function pad(scene,x,y,s,w,h,mat,rot=0){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
 mesh.position.set(x,y,-s);mesh.rotation.y=rot;scene.add(mesh);return mesh
}
export async function buildWorld(scene){
 state=60777;const sky=environment(scene),set=instant(scene),{add,box,line,cylinder,flush}=set;
 const [roadSrc,rockSrc]=await Promise.all([new T.TextureLoader().loadAsync(asphalt),new T.TextureLoader().loadAsync(substrate)]);
 for(const t of [roadSrc,rockSrc]){t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6}
 const src=deck(), roadGeo=new T.BufferGeometry;
 roadGeo.setAttribute('position',new T.BufferAttribute(src.position,3));roadGeo.setAttribute('uv',new T.BufferAttribute(src.uv,2));
 roadGeo.setIndex(new T.BufferAttribute(src.index,1));roadGeo.computeVertexNormals();
 const native=new T.MeshStandardMaterial({map:roadSrc,color:0x83928f,roughness:.91});
 terrainMaterial(native,"road");
 const sandmat=new T.MeshStandardMaterial({color:0xd9c6a4,roughness:.94,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
 terrainMaterial(sandmat,"sand");
 const water={value:0};
 sandmat.onBeforeCompile=s=>{
  s.uniforms.tideClock=water;
  s.vertexShader='varying vec3 trackW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrackW=(modelMatrix*vec4(position,1.)).xyz;');
  const frag=['#include <map_fragment>',
   'float station=-trackW.z;',
   'float tide=1.48+.30*sin(tideClock*.28-.058*station)+.13*sin(.16*station+.092*tideClock);',
   'float w=smoothstep(-.06,.11,tide-trackW.y);',
   'vec2 p=trackW.xz;float speck=fract(sin(dot(floor(p*126.),vec2(16.72,85.3)))*38713.866);',
   'float lane=sin(abs(p.x)*5.7+1.8*sin(p.y*.286))*.055;',
   'diffuseColor.rgb*=mix(vec3(1.17,1.16,1.10),vec3(.59,.76,.75),w)*(1.+lane+(speck-.5)*.14);'].join('\n');
  s.fragmentShader='varying vec3 trackW;uniform float tideClock;\n'+s.fragmentShader.replace('#include <map_fragment>',frag)
 };
 for(const o of src.groups)roadGeo.addGroup(o.start,o.end-o.start,o.tone);
 const road=new T.Mesh(roadGeo,[native,sandmat]);road.receiveShadow=true;scene.add(road);
 const palette=[0xdacfaf,0xd9d6ba,0xede5d0,0xf4f0d8,0x94a377,0xa1ad72,0x799771],color=new T.Color;
 const yPalette=new T.Color(0xf1e5cd),yGreen=new T.Color(0x9fba9b);
 const chalkRise=new T.Color(0xd7cfb7), scrubRise=new T.Color(0x889f79), seamRise=new T.Color(0xe0d9c5);
 const gr=new T.MeshStandardMaterial({map:rockSrc,vertexColors:true,roughness:.86});
 terrainMaterial(gr,"sand");
 gr.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 sandSample=texture2D(map,vMapUv);diffuseColor*=mix(vec4(1.0),sandSample,.43);\n#endif')};
 const littoral=reefLittoral(scene,gr);sky.setLittoral(littoral.uniforms);
 const step=1.45,tileX=49,tileZ=64;
 for(let i=-118;i<136;i+=tileX)for(let j=-214;j<432;j+=tileZ){
  const t=bedTriangles(i*step+.0001,(i+tileX)*step-.0001,j*step+.0001,(j+tileZ)*step-.0001),g=new T.BufferGeometry;
  const uv=t.uv,c=new Float32Array(t.position.length),u=new Float32Array(uv.length);
  for(let i=0;i<c.length/3;i++){
   const X=t.position[i*3],Y=t.position[i*3+1],S=-t.position[i*3+2];
   const health=ease((Y-.81)/1.84)*(.52+.24*Math.sin(X*.16+.13*S)*Math.cos(S*.12));
   color.copy(yPalette).lerp(yGreen,health);
   color.multiplyScalar(1.10+.13*Math.sin(X*.451+S*.271));
   const W=visualReefRelief(X,S,Y);
   if(W.dry>.001){
    const y=W.height,fold=.5+.5*Math.sin(X*.158+S*.053);
    const sx=reefScenicSurface(X+.75,S)-reefScenicSurface(X-.75,S),sz=reefScenicSurface(X,S+.75)-reefScenicSurface(X,S-.75);
    const rock=ease((Math.hypot(sx,sz)/1.5-.16)/.55),vegetation=(1-rock)*ease((y-1.34)/1.78);
    const bench=.5+.5*Math.cos((y-X*.067+S*.029)*2.35);
    color.copy(chalkRise).lerp(seamRise,rock*(.42+.28*bench)).lerp(scrubRise,vegetation*.83);
    color.multiplyScalar(1.01+.11*fold);
    t.position[i*3+1]=y;
   }
   paintDryWestShelf(color,X,Y,S);
   if(X<0)t.position[i*3+1]=dryWestVisualHeight(X,S,Y);
   c.set([color.r,color.g,color.b],i*3);u.set([X/18,S/18+W.height/37],i*2)
  }
  g.setAttribute('position',new T.BufferAttribute(t.position,3));g.setAttribute('uv',new T.BufferAttribute(u,2));g.setAttribute('color',new T.BufferAttribute(c,3));g.setIndex(new T.BufferAttribute(t.index,1));g.computeVertexNormals();
  const mesh=new T.Mesh(g,gr);mesh.receiveShadow=true;scene.add(mesh)
 }
 const slate=0x536c68,chalk=0xe6e1cd,blue=0x187586,maritime=0xc74534,nativeGold=0xe4a343;
 const matSign=(s,light=false)=>lettering(s,light?'#eabd58':'#125d68',light?'#252f30':'#f8f2dc',512,140,66);
 const signs={bridge:matSign('2　↗ 高架稳线'),sand:matSign('1　↖ 潮滩短线',true),escape:matSign('2　↗ 回高架'),slow:matSign('S　减速',true),dock:matSign('B2　登艇'),reef:matSign('1　◇ 窄礁口',true),outer:matSign('2　○ 外圈深渠')};
 const sign=(mat,x,y,s,w,h=1.03,yaw=0)=>pad(scene,x,y,s,w,h,mat,yaw)
 for(const side of [-1,1]){
  for(let s=-78;s<-13;s+=3.28){
   const x=10.43*side;
   box(cream,x,V+.019,s,.13,.018,3.18,0,false);
   if(Math.floor(s)%2===0)box(nativeGold,side*10.67,V+.071,s,.2,.12,.31)
  }
  for(let j=1;j<=8;j++)box(cream,j*.71*side,V+.014,-68,.268,.016,5.52,0,false);
  box(chalk,side*8.3,V-.42,-42,4.73,.7,78,0,false);
 }
 for(let s=-62;s<-2;s+=8.05)box(white,0,V+.021,s,.197,.014,5.13,0,false);
 const park=REEF_STRIP, pl=(park.parkA+park.parkB)*.5;
 for(const side of [-1,1])box(0x4cdfbc,side*park.parkHalf,V+.025,-pl,.072,.020,park.parkB-park.parkA,0,false);
 for(const z of [park.parkA,park.parkB])box(0x4cdfbc,0,V+.025,-z,park.parkHalf*2,.020,.072,0,false);
 for(let z=-78;z<-20;z+=8.6){
  for(const x of [-8.08,8.08])box(0x99a38f,x,V*.42,z,.91,V*.85,1.18);
  box(0xcad1be,0,V-.39,z,19.8,.52,1.28)
 }
 const runwayMark=sign(lettering('16','transparent','#efe1be',256,180,163),0,V+.026,-58,4.27,3.62);
 runwayMark.rotation.x=-Math.PI/2;
 for(const id of ['bridge','sand','ramp0','ramp1','ramp2']){
  const r=route[id];
  for(let s=r[0];s<r[1]-.6;s+=1.06){
   const a=point(id,s),b=point(id,s+1.04),w=width(id,s),yr=id.startsWith('ramp')?.061:.047;
   if(id!=='sand'||s<58||s>181) for(const side of [-1,1]){
    const x=(w-.16)*side,t=id.startsWith('ramp')?Math.cos(a.yaw):1,z=id.startsWith('ramp')?x*Math.sin(a.yaw):0;
    line(id==='sand'?nativeGold:cream,[a.x+x*t,a.y+yr,-a.z+z],[b.x+x*t,b.y+yr,-b.z+z],.065,.043,false)
   }
   if(id!=='sand'&&Math.floor(s)%4<2)line(0xe2d9b1,[a.x,a.y+yr,-a.z],[b.x,b.y+yr,-b.z],.08,.041,false);
   if(id==='bridge'&&s>=29&&s<=197){
    box(0x8e9b91,a.x,a.y-.46,s,w*1.83,.51,1.19,a.yaw,false);
    if(Math.round(s)%11===0){
     box(0x818e83,a.x,(a.y-.35)*.47,s,2.21,(a.y-.35)*1.05,2.41,a.yaw);
     box(0xe6dec7,a.x,a.y-.67,s,7.33,.46,1.17,a.yaw)
    }
   }else if(id.startsWith('ramp')&&Math.round(s)%14===0){
    const y=a.y*.49;
    box(0x94aaa1,a.x,y,s,.83,y*2,1.36,a.yaw);
    box(0xd0d6c2,a.x,a.y-.48,s,3.2,.32,1.19,a.yaw)
   }
  }
 }
 for(const o of solids){
  const {x,y,z}=o.center,{x:w,y:h,z:d}=o.half,s=-z;
  if(o.type==='rock'){
   const P=[0xded5b6,0xf0e8cc,0xdddcce];
   for(let j=0;j<8;j++){
    const q=rand(), x0=x+(rand()-.5)*w*1.04,s0=s+(rand()-.5)*d*1.24;
    if(o!==contactSolid)add('d',P[j%3],vec(x0,y-.42+q*h*.31,-s0),vec(w*.99*(q+.54),h*(q+1.24),d*(q+1.02)),j*.62);
   }
   continue
  }
  const q=new T.Quaternion().setFromEuler(new T.Euler(o.pitch,o.yaw,0,'YXZ'));
  add('b',o.id.includes('bridge')?blue:0xbd9f6c,vec(x,y,z),vec(w*2,h*2,d*2),q);
  add('b',chalk,vec(x,y+h,z),vec(w*2.11,.062,d*1.97),q,false);
 }
 for(const s of [76,117,158]){
  const p=point('bridge',s);
  for(const k of [-1,1]){
   const x=p.x+k*4.23;
   box(0x8c9f9e,x,p.y+3.8,s,.58,7.72,.73,p.yaw);
   box(blue,x,p.y+7.47,s,.74,.31,.87,p.yaw);
   for(const a of [-16,-11,-6,6,11,16]){
    const q=point('bridge',s+a);
    line(0xc5c8ad,[x,p.y+7.29,s],[q.x+k*3.5,q.y+.39,s+a],.075,.07)
   }
  }
  const v=p.y+6.82;
  line(chalk,[p.x-4.09,v,s],[p.x+4.09,v,s],.33)
 }
 for(const side of [-1,1]){
  box(slate,side*5.1,V+1.92,27.9,.16,3.82,.21);
  sign(side===1?signs.bridge:signs.sand,side*2.45,V+3.53,27.71,4.31,1.09)
 }
 box(slate,0,V+4.09,27.9,10.35,.236,.23)
 const tidePosts=[];
 for(let s=48;s<=177;s+=9.81){
  const p=point('sand',s), x=p.x-width('sand',s)-.64;
  for(let d=0;d<5;d++)cylinder(d%2?maritime:chalk,x,p.y-.27+d*.196,s,.112,.201);
  const mat=new T.MeshBasicMaterial({color:0xffb151}),g=new T.Mesh(new T.SphereGeometry(.107,10,8),mat);
  g.position.set(x,p.y+.56,-s);scene.add(g);tidePosts.push({g,mat,s});
  if(s%3.4>1.5)sign(signs.slow,x-.18,p.y+.92,s-.028,1.10,.54,p.yaw)
 }
 for(const [j,[a,b]] of crossovers.entries()){
  const p=point('sand',a-7),x=p.x+4.91;
  cylinder(blue,x,p.y+.92,a-7,.086,1.82);sign(signs.escape,x,p.y+1.56,a-7.08,2.04,.67,p.yaw);
  for(let s=a+1;s<b-1;s+=3.8){
   const u=point('ramp'+j,s);
   for(const side of [-1,1]){
    const x=u.x+side*3.17*Math.cos(u.yaw),z=-u.z+side*3.17*Math.sin(u.yaw);
    cylinder(blue,x,u.y+.24,z,.086,.47);cylinder(chalk,x,u.y+.47,z,.115,.095)
   }
  }
 }
 const dock=REEF_B2;
 for(const x of [dock.left,dock.right])box(0x4cdfbc,x,V+.024,(dock.back+dock.front)*.5,.069,.015,dock.front-dock.back,0,false);
 for(const s of [dock.back,dock.front])box(0x4cdfbc,0,V+.024,s,dock.right-dock.left,.015,.069,0,false);
 const platform=REEF_DOCK_PLATFORM;box(0xd1c1a5,platform.x,platform.y,platform.s,platform.w,platform.h,platform.d);
 box(0x9b9e87,0,V-.29,216.1,7.24,.60,1.43);
 for(let s=216.1;s<224.88;s+=.172){
  box([0xb18b69,0xa48056,0xc59e76][Math.round(s*10)%3],0,rampY(s)-.067,s,1.83,.132,.169);
  if(Math.round(s*5)%6===0)for(const k of [-1,1]){cylinder(0x827357,k*.94,rampY(s)*.45,s,.095,rampY(s)+.23);cylinder(chalk,k*.94,rampY(s)+.11,s,.111,.095)}
 }
 for(const p of REEF_DOCK_POSTS){cylinder(blue,p.x,p.y,p.s,p.r,p.h);sign(signs.dock,p.x,V+1.42,215.75,2.04,.64)}
 // Replace the existing 12 solid box instances per hut in their same batches.
 for(const site of shoreSites)for(const p of postParts(site)){
  const q=p.roll||p.pitch?new T.Quaternion().setFromEuler(new T.Euler(p.pitch,0,p.roll,'YXZ')):0;
  add('b',p.color,vec(p.x,p.y,-p.s),vec(p.w,p.h,p.d),q);
 }
 const markMatA=new T.MeshStandardMaterial({color:0xc64433,emissive:0x330000,roughness:.7});
 const markMatB=new T.MeshStandardMaterial({color:0xffe5b0,emissive:0x1b1404,roughness:.72});
 const ringsWater=new T.InstancedMesh(new T.TorusGeometry(.29,.071,9,17),markMatB,100);
 const squares=new T.InstancedMesh(new T.OctahedronGeometry(.375),markMatA,100),ft=new T.Matrix4;
 let n1=0,n2=0;
 for(const {x,s,yaw,kind,base} of reefVisualMarkers63()){
  if(kind===3){
   cylinder(maritime,x,.24,s,base,.48);cylinder(chalk,x,.61,s,.07,.44);
   ft.makeScale(.78,.86,.78);ft.setPosition(x,.94,-s);squares.setMatrixAt(n1++,ft);
  }else{
   cylinder(kind===2?maritime:blue,x,.19,s,base,.45);cylinder(chalk,x,.59,s,.09,.53);
   ft.makeRotationY(yaw);ft.setPosition(x,1,-s);
   if(kind===2)squares.setMatrixAt(n1++,ft);else ringsWater.setMatrixAt(n2++,ft);
  }
 }
 ringsWater.count=n2;squares.count=n1;scene.add(ringsWater,squares);
 for(const [x,mat] of [[-7.46,signs.reef],[7.45,signs.outer]]){
  cylinder(blue,x,1.15,248,.145,2.31);sign(mat,x,2.06,248,3.68,1.09)
 }
 for(const {x,s,r,y} of reefLighthouses63){
  cylinder(0x877f6c,x,y+.56,s,r*1.23,1.14);
  for(let k=0;k<5;k++)cylinder(k%2?maritime:chalk,x,y+2.23+k*2.05,s,r*(.76-k*.073),2.1);
  cylinder(blue,x,y+11.61,s,r*.84,.32);cylinder(0x79999a,x,y+12.13,s,r*.58,.84);cylinder(0xd6d2bc,x,y+12.68,s,r*.76,.15);
  add('f',maritime,vec(x,y+13.03,-s),vec(r*1.52,1.05,r*1.52),0)
 }
 for(let j=0;j<720;j++){
  const x=(rand()-.5)*316,s=-132+rand()*697,y=bed(x,s);
  if(y<-.12||y>2.6||Math.abs(x)<23&&s<228)continue;
  if(s>=0&&s<219&&['sand','bridge'].some(id=>Math.abs(x-axis(id,s))<width(id,s)+2.9))continue;
  const c=palette[Math.floor(rand()*palette.length)],sz=.51+1.8*rand()**2;
  // Measured original decorative instance; no Rapier collider or bed value owns it.
  const oldShelf=Math.abs(x-12.814456)<.002&&Math.abs(s-342.974213)<.002;
  add('d',c,vec(x,dryWestVisualHeight(x,s,reefScenicSurface(x,s,y))+.15*sz,-s),vec(sz*2.1,sz*.89,sz*1.73),rand()*3,false,oldShelf?'one-decorative-shelf-rock':'')
 }
 const scanRoots=[],westReferenceRoots=[];
 function palm(x,y,s,h,lean){
  if(x<-34&&x>-95&&s>243&&s<341)westReferenceRoots.push({x,s});
  const scan=isScannablePalm(x,s),role=scan?'replaceable-dry-palm':'';
  y=dryWestVisualHeight(x,s,reefScenicSurface(x,s,y));
  if(scan)scanRoots.push({x,y,s,h,lean,key:scanRoots.length});
  const palmLine=(c,A,B,w,d=w,casts=true)=>line(c,A,B,w,d,casts,role);
  let B=[x,y,s];
  for(let c=1;c<=5;c++){
   const u=c/5,A=[x+lean*u*u,y+h*u,s+h*.16*u*u];
   palmLine(c===5?0x8b7752:0x977c53,B,A,.165-.08*u);
   B=A
  }
  for(let i=0;i<7;i++){
   const a=i*.897+.1*rand(),L=h*(.49+rand()*.23),p=[B[0]+Math.cos(a)*L*.58,B[1]+.44,B[2]+Math.sin(a)*L*.58],end=[B[0]+Math.cos(a)*L,B[1]-.36,B[2]+Math.sin(a)*L],c=i%2?0x56854a:0x709f55;
   palmLine(c,B,p,.25,.061);palmLine(c,p,end,.19,.045);
   for(let j=1;j<=4;j++){
    const k=j/4,U=[B[0]+(p[0]-B[0])*k,B[1]+k*.34,B[2]+(p[2]-B[2])*k];
    for(const l of [-1,1])palmLine(i%2?0x8ca561:0x628750,U,[U[0]+Math.cos(a)*L*.17-l*Math.sin(a)*.37,U[1]-.16,U[2]+Math.sin(a)*L*.17+l*Math.cos(a)*.37],.143,.019,false)
   }
  }
 }
 for(let j=0;j<400;j++){
  const x=(rand()-.5)*220,s=-74+rand()*646,y=bed(x,s);
  if(y<.27||y>2.47||Math.abs(x)<22&&s<223)continue;
  if(s>0&&s<223&&['sand','bridge',...crossovers.map((_,i)=>'ramp'+i)].some(id=>Math.abs(x-axis(id,Math.min(s,212)))<7.7))continue;
  palm(x,y,s,1.68+rand()*2.47,rand()*1.34-.67)
 }
 for(let i=0;i<80;i++){
  const x=104+rand()*58,s=-45+rand()*471,y=bed(x,s);
  if(y<.38||rand()<.54)continue;
  palm(x,y,s,1.4+rand()*2.73,rand()*1.3-.54)
 }
 let westStudy=null;
 sky.setLocalWaterContact(await addOuterReefContact(scene,source=>addDryWestReefBank(scene,source,westReferenceRoots).then(value=>{westStudy=value;}).catch(error=>{westStudy={ready:false,error:String(error?.message??error)};})));
 const cays=addReefCays(scene,{skipOldEastCape:true});
 flush();
 const palmStudy=await preparePalmGrove(scene,set.stockPalm,scanRoots,reefScenicSurface);
 const airBeacon=[];
 for(const id of ['airReef','airCape'])for(const [i,b] of rings.entries()){
  const a=point(id,b.s,b.lane),g=new T.Group;g.position.set(a.x,a.y+1.11,a.z);g.rotation.y=a.yaw;
  // The checkpoint and control corridor stay the same. Static contours,
  // number plates and distinct silhouettes are readable against bright fog.
  const circle=id==='airReef',col=circle?0xffce62:0x90ffed,segments=circle?56:4,radius=circle?7.63:8.18;
  const dark=new T.MeshBasicMaterial({color:0x172b3a,side:T.DoubleSide,fog:false,toneMapped:false});
  const mat=new T.MeshBasicMaterial({color:col,side:T.DoubleSide,fog:false,toneMapped:false});
  const band=(tube,material,z)=>{
   const o=new T.Mesh(new T.TorusGeometry(radius,tube,8,segments),material);o.position.z=z;g.add(o)
  };
  band(.46,dark,0);band(.20,mat,.47);
  const tag=lettering(circle?'1':'2','#172b3a','#fbfff6',128,96,73);
  tag.fog=false;tag.toneMapped=false;
  const plaque=new T.Mesh(new T.PlaneGeometry(2.85,1.76),tag);
  plaque.position.set(0,radius+.95,.50);g.add(plaque);
  scene.add(g);airBeacon.push({id,i,s:b.s,g,mat,col})
 }
 const wake=reefWake(scene);
 const appearance=(camera,player,race,t,mist,quality)=>{
  palmStudy.update(camera,quality);littoral.update(quality);for(const r of set.stockShelfRock)r.visible=!littoral.active();sky(camera,player,t,mist,quality,race.stage);cays(camera,quality);water.value=race.t;
  for(const {g,mat,s} of tidePosts)mat.color.setHex(wet(s,race.t)>.07?0xf06a35:0xffd488);
  for(const {id,i,s,g,mat,col} of airBeacon){
   g.visible=race.stage==='air'&&(race.reefPlane||race.airline===null||id===race.airline)&&race.s<s+2.6;
   mat.color.setHex(race.marks[i]?teal:race.marks[i]===false?maritime:col);
  }
  wake(player,race,t,mist,quality);
 };
 appearance.westDryShelfAudit=()=>westStudy;
 appearance.drawOcean=(renderer,camera,reduce)=>sky.drawOcean(renderer,camera,reduce,wake.displayMesh);appearance.disposeOcean=sky.disposeOcean;appearance.oceanAudit=sky.oceanAudit;
 return appearance;
}
