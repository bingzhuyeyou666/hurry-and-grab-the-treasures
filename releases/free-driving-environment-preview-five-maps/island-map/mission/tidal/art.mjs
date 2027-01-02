import {terrainMaterial} from '../../render/cinematic.mjs';
import {estuaryBridgeGeometry} from './estuary-bridge-r65.mjs'
import concrete57 from '../relief/assets/a-concrete-scan-r49.png'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GANTRY57,addRails57,wheel57} from './gantry-bed-r57.mjs'
import {addFreightCourt} from './freight-court.mjs'
import {interceptView} from './intercept-view.mjs'
import {rivalInset} from './rival-inset.mjs'
import * as T from 'three'
import {approachLights,approachShips,runwaySlab,portSlabVertical,runwayStores,runwayTower,APPROACH_VESSEL_LENGTH} from './approach-art.mjs'
import {RUNWAY,airBeacons} from './flight-world.mjs'
import {WATER_BOUNDARIES} from './tidal-water-collision.mjs'
import {V,clamp,ease,deck,axis,width,point,altitude,rings,solids,rampY,margin,course,target} from './routes.mjs'
import {environment} from './environment.mjs'
import {shore,terminal} from './coast.mjs'
import {loadPairedWarehouses} from './paired-industrial-warehouses.mjs'
import {loadDockStreetArt,dockStreetLot} from './dock-street-visual-study.mjs'
import {loadTideDockRoad,fitDockRoadMaterial} from './dock-street-road-pbr.mjs'
import asphalt from './assets/asphalt_02.jpg'
const vec=(...a)=>new T.Vector3(...a), up=vec(0,1,0), white=0xf8eee0, orange=0xff642a, gold=0xffb644, graphite=0x263a47, cream=0xf6e9bf, teal=0x35d8c6;
let state=18227;
const rand=()=>((state=1664525*state+1013904223>>>0)/4294967296)
function instant(scene){
 const collections=new Map;
 const shapes={b:new T.BoxGeometry(1,1,1),c:new T.CylinderGeometry(.5,.5,1,12),k:new T.CylinderGeometry(.25,.5,1,14),d:new T.DodecahedronGeometry(.5)};
 const q=new T.Quaternion,mat=new T.Matrix4;
 const flat=new T.MeshStandardMaterial({roughness:.79,metalness:.09});
 terrainMaterial(flat,"road");
 function add(key,c,p,size,rotation,casts=true){
  const id=key+(casts?1:0)+':'+Math.floor(p.z/84)+':'+Math.floor(p.x/112);
  if(!collections.has(id))collections.set(id,{key,items:[],casts});
  const orient=typeof rotation==='number'?q.setFromAxisAngle(up,rotation):rotation||q.identity();
  const m=mat.compose(p,orient,size).clone();
  collections.get(id).items.push([m,c])
 }
 function box(c,x,y,s,w,h,d,yaw=0,casts=true){add('b',c,vec(x,y,-s),vec(w,h,d),yaw,casts)}
 function cylinder(c,x,y,s,r,h){add('c',c,vec(x,y,-s),vec(r*2,h,r*2))}
 function line(c,A,B,w,d=w,casts=true){
  const p=vec(A[0],A[1],-A[2]),v=vec(B[0],B[1],-B[2]).sub(p);
  const len=v.length();if(len<.0001)return;
  add('b',c,p.addScaledVector(v,.5),vec(w,len,d),new T.Quaternion().setFromUnitVectors(up,v.normalize()),casts)
 }
 function flush(){
  const meshes=[];
  for(const {key,items,casts} of collections.values()){
   const i=new T.InstancedMesh(shapes[key],flat,items.length);
   i.castShadow=casts;i.receiveShadow=true;
   for(let j=0;j<items.length;j++){i.setMatrixAt(j,items[j][0]);i.setColorAt(j,new T.Color(items[j][1]))}
   scene.add(i);meshes.push(i);
  }
  return meshes;
 }
 return {box,line,cylinder,add,flush}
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
 state=18227;const updateSky=environment(scene);
 const {box,line,cylinder,add,flush}=instant(scene);
 const [tex,gantryConcrete]=await Promise.all([asphalt,concrete57].map(f=>new T.TextureLoader().loadAsync(f)));
 gantryConcrete.colorSpace=T.NoColorSpace;gantryConcrete.anisotropy=4;
 gantryConcrete.wrapS=gantryConcrete.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 const source=deck(),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(source.position,3));
 geometry.setAttribute('uv',new T.BufferAttribute(source.uv,2));
 geometry.setIndex(new T.BufferAttribute(source.index,1));geometry.computeVertexNormals();
 const road=new T.Mesh(geometry,new T.MeshStandardMaterial({map:tex,color:0x87929a,roughness:.91}));
 terrainMaterial(road.material,"road");
 road.receiveShadow=true;scene.add(road);
 const stripes=lettering('', '#202a31','#ffc13f',512,96,56,true);
 const paint=[0xb44933,0x2a6872,0x8f3e30,0x41617b,0xbd593c,0x3f8178,0xe6a745,0xc9c5ad,0x1f5367];
 const names=['KAI   47','PACIFIC','NORD','TIDELINE'];
 const labels=names.map(n=>lettering(n,'transparent','#fbefc6',256,80,49));
 const container=(x,b,s,w,h,d,shade,close=false)=>{
  const c=shade??paint[Math.floor(rand()*paint.length)],m=b+h*.5;
  const edge=new T.Color(c).multiplyScalar(.62);
  box(c,x,m,s,w,h,d);
  for(const a of [-1,1]){
   box(edge,x,b+h*.945,s+a*d/2,w+.02,.07,.035);
   box(edge,x,b+.045,s+a*d/2,w+.02,.07,.035);
   if(close){
    box(edge,x+a*w*.482,m,s,.07,h+.015,d+.045);
    for(let j=0;j<14;j++)box(edge,x+a*w*.503,m,s+d*(j/14-.46),.027,h*.9,.047,0,false);
    for(const n of [1,2])box(0xbdc1bb,x+a*w*n*.165,m,s-d*.506,.03,h*.91,.024,0,false)
   }
  }
  if(close&&rand()>.51)pad(scene,x,m+.065,s-d*.51,w*.63,h*.39,labels[Math.floor(rand()*labels.length)])
 };
 const slabs=[runwaySlab,[-11,116,61,214],[37,119,32,116],[3,229,69,28]];
 for(const [x,s,w,d] of slabs)box(0x878985,x,portSlabVertical.centre,s,w,portSlabVertical.height,d,0,false);
 for(const s of [45,55,65,176,187,197,207]){
  const x=axis('bank',s);box(0x45545a,x,.41,s,4,.86,1.62);
  box(0x4c5559,x,1.24,s,7,.25,1.68)
 }
 for(const id of ['bank','yard'])for(let s=0;s<242;s+=1){
  const a=point(id,s),b=point(id,s+1),q=point(id,s+.5),r=width(id,s);
  const stripe=(side,y,size,col,off)=>line(col,[a.x+side*off,y,s],[b.x+side*off,y,s+1],size,size,false);
  if(s>=26&&s<=221)box(0x636d72,q.x,V-.194,s+.5,2*r,.36,1.036,0,false);
  if(s<28||s>219){if(id==='yard')continue}
  if(id==='bank'||s>54&&s<194)if(s%4<2)stripe(0,V+.01,.064,cream,0);
  for(const side of [-1,1]){
   if((id==='bank'&&side<0||id==='yard'&&side>0)&&(s<53||s>194)&&s>=28&&s<=219)continue;
   stripe(side,V+.017,.064,id==='bank'?cream:0xffb432,r-.22);
  }
 }
 for(const side of [-1,1]){
  box(cream,10.3*side,V+.009,-53,.11,.016,93,0,false);
  for(let i=0;i<9;i++){
   box(cream,side*(1.6+i*.96),V+.011,-75,.52,.02,8,0,false);
   box(gold,side*10.75,V+.07,-94+i*10,.17,.12,.17);
  }
 }
 for(let s=-93;s<-7;s+=9)box(white,0,V+.011,s,.22,.02,4.7,0,false);
 for(const m of [-62,-23,19,224]){
  const label=pad(scene,0,V+.022,m,5.5,3.8,lettering(m===224?'B  2':m===19?'0  2':'1  8','transparent','#eee7c8',512,320,242));
  label.rotation.x=-Math.PI/2;
 }
 let gate;
 for(const o of solids){
  const {x,y,z}=o.center,{x:w,y:h,z:d}=o.half,s=-z;
  if(o.type==='gate'){
   gate=new T.Mesh(new T.BoxGeometry(w*2,h*2,d*2),new T.MeshStandardMaterial({color:0xe75434}));gate.position.set(x,y,z);scene.add(gate);continue
  }
  if(o.type==='stack'){for(let j=0;j<Math.round(h*2/1.15);j++)container(x,V+j*1.15,s,w*2,1.15,d*2,null,true);continue}
  if(o.type==='rail'){
   const shade=o.id.includes('yard')?0x9b8973:0x84959a;
   box(shade,x,y,s,w*2,h*2,d*2,o.yaw);
   box(Math.floor(s/4)%2?0xe2b34f:0xf2e4c4,x,y+h,s,w*1.99,.071,d*1.97,o.yaw,false);continue
  }
  if(o.type==='crate'||o.type==='float'){
   box(0xe3672a,x,y,s,w*2,2*h,d*2);
   box(0x343736,x,y+h-.06,s,w*2.02,.116,d*2.02);
   pad(scene,x,y+.13,s-d-.014,w*1.9,.47,stripes);
   for(const side of [-1,1])cylinder(0xffd86f,x+side*w*.87,y+h+.111,s-.85*d,.075,.17);
   continue
  }
  box(o.type==='post'?0xb75836:0x718184,x,y,s,w*2,2*h,d*2);
  if(o.type==='post'){
   pad(scene,x,1.25,s-d-.01,w*1.99,.55,stripes);
   cylinder(cream,x,y+h+.25,s,.25,.52)
  }else{
   for(const side of [-1,1]){
    box(cream,x+side*(w-.13),y+h,s,.24,.08,d*2);
    for(let j=-d+2;j<d-3;j+=6){
     box(graphite,x+side*(w+.074),.5,s+j,.14,1.15,.41);
     box(gold,x+side*(w-.32),1.57,s+j,.44,.25,.43);
    }
   }
  }
 }
 for(let i=0;i<36;i++){
  const a=243+i*.15,b=a+.15;
  box([0x9b704b,0xc18c5e,0xb88458][i%3],0,rampY((a+b)*.5)-.057,(a+b)*.5,1.7,.114,.147)
 }
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const s=243+i*1.03;
  const y=rampY(s);cylinder(0x644937,side*.86,y*.5,s,.09,y+.41);
  cylinder(0xf3e6d1,side*.86,y+.22,s,.1,.065);
  if(i<5)line(0x544737,[side*.75,y-.132,s],[side*.75,rampY(s+1.03)-.132,s+1.03],.14)
 }
 for(const z of [242.86,213.25,61.07]){
  const center=z===242.86?3:37;
  const half=z===242.86?33:15;
  for(let x=center-half;x<center+half;x+=1.7){
   if(Math.abs(x)<1.8||z!==242.86&&Math.abs(x-axis('bank',z))<5)continue;
   box(x%3.4<1.7?gold:graphite,x,1.444,z,1.675,.11,.24);
   if(Math.abs(x%6.8)<1.67)box(graphite,x,.59,z+.24,.39,1.08,.29)
  }
 }
 // Harbor architecture deliberately separates the container lanes and the curved approach viaduct.
 function crane(x,s,side,sc=1,rail=false){
  const X=u=>x+side*u*sc,H=u=>V+u*sc,Z=u=>s+u*sc;
  const c=0xd75b32,l=0xf39348;
  for(const z of [-3,3]){
   for(const k of [-1,1]){
    if(rail){
     const x=X(k*3.8),s=Z(z),height=V+.453*sc+wheel57.casingLift;
     box(graphite,x,height,s,.74*sc,.41*sc,2.30*sc);
     const axle=new T.Quaternion().setFromAxisAngle(vec(0,0,1),Math.PI/2);
     for(const side of [-1,1]){
      const station=s+side*wheel57.spacing*sc,diam=wheel57.radius*2;
      add('c',0x3d4243,vec(x,wheel57.centerY,-station),vec(diam,wheel57.thickness,diam),axle);
      add('c',0x81847d,vec(x+(k<0?-1:1)*.156,wheel57.centerY,-station),vec(.184,.057,.184),axle);
     }
    }else box(graphite,X(k*3.8),H(.35),Z(z),.88*sc,.71*sc,2.3*sc);
    line(c,[X(k*3.8),H(.7),Z(z)],[X(k*2.9),H(10),Z(z)],.58*sc,.53*sc)
   }
   line(c,[X(-3.5),H(5.6),Z(z)],[X(3.5),H(5.6),Z(z)],.32*sc);
   line(c,[X(-3),H(10),Z(z)],[X(3),H(10),Z(z)],.6*sc);
   line(c,[X(3),H(10),Z(z)],[X(1.65),H(17.5),Z(.6*z)],.33*sc);
   for(const k of [-9,9,16])line(graphite,[X(1.65),H(17.3),Z(.6*z)],[X(k),H(10.6),Z(.59*z)],.06*sc);
   box(l,X(3.5),H(10.55),Z(z*.56),27*sc,.58*sc,.42*sc)
  }
  for(const k of [-3,3])box(c,X(k),H(9.9),s,.45*sc,.6*sc,6.7*sc);
  box(c,X(-6.5),H(11.48),s,5*sc,1.67*sc,3.2*sc);
  box(cream,X(2.9),H(9.04),Z(-2.9),1.44*sc,1.33*sc,1.31*sc);
  box(0x344b58,X(2.9),H(9.14),Z(-3.57),1.38*sc,.74*sc,.04*sc);
  box(c,X(1.65),H(17.5),s,.72*sc,.42*sc,3.95*sc);
  for(let a=-9;a<16;a+=1.4)box(c,X(a),H(10.32),s,.14*sc,.19*sc,3.61*sc,0,false);
  for(const a of [11,13])for(const b of [-1,1])line(graphite,[X(a),H(10),Z(b)],[X(a),H(6.45),Z(b)],.034*sc);
  box(gold,X(12),H(6.45),s,3.35*sc,.37*sc,2.75*sc);
 }
 for(const s of [22,54,89,127,161,202])crane(-34,s,-1,1.12);
 const beams57=[];
 addRails57({box,beams:beams57});
 const support57=beams57.map(o=>{
  const g=new T.BoxGeometry(o.w,o.h,o.d);
  g.translate(o.x,o.y,-o.s);
  const P=g.attributes.position,UV=g.attributes.uv,C=new T.Color(o.color),colors=new Float32Array(P.count*3);
  for(let i=0;i<P.count;i++){
   UV.setXY(i,(P.getX(i)+.2*P.getY(i))*.57,(P.getZ(i)+.27*P.getY(i))*.62);
   colors.set([C.r,C.g,C.b],i*3);
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));return g;
 });
 const material57=new T.MeshStandardMaterial({map:gantryConcrete,vertexColors:true,roughness:.93});
 terrainMaterial(material57,"road");
 material57.onBeforeCompile=shader=>{
  // Reuse the packed R49 linear data; it is not a regular color photo.
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <map_fragment>',[
    'vec3 slabScan57=texture2D(map,vMapUv).rgb;',
    'diffuseColor.rgb*=.77+.35*slabScan57.r;'
   ].join('\n'))
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.74,.97,slabScan57.g);')
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(.87,1.,slabScan57.b);');
 };
 material57.customProgramCacheKey=()=>'Tide R57 real local line-textured concrete under existing sunlight';
 const bed57=new T.Mesh(mergeGeometries(support57),material57);
 for(const g of support57)g.dispose();
 bed57.name='真实东岸门机共用混凝土承载台';bed57.receiveShadow=true;bed57.castShadow=true;scene.add(bed57);
 for(const s of GANTRY57.stations)crane(GANTRY57.x,s,-1,GANTRY57.sc,true);
 for(const s of [346,389])crane(-26,s,1,.9);
 for(const s of [341,362,390])crane(12,s,-1,.82);
 const freight=await addFreightCourt(scene,tex,{box,line});
 for(const x of [-27,-24,-21,-18,-15,0,3,6,9,12,15]){
  for(let s=62;s<186;s+=5.2){
   if(rand()<.17||(x>=0&&s<83)||(x>=0&&s>170))continue;
   const n=1+Math.floor(rand()*3);
   for(let j=0;j<n;j++)container(x,V+j*1.17,s,2.4,1.16,4.95,null,(x===-15||x===0)&&s%11<5)
  }
 }
 for(let s=329;s<=411;s+=5.16)for(const x of [-36,-31,18,21,24,73,76])for(let j=0,n=rand()*3;j<n;j++)container(x,1.41+j*1.17,s,2.45,1.16,5);
 // Warehouses and glazed control tower. Existing lots and extents remain in place.
 const [workshops,streetStudy,dockRoad]=await Promise.all([loadPairedWarehouses(),loadDockStreetArt(),loadTideDockRoad()]);
 const dockLots=streetStudy&&workshops?dockStreetLot(workshops):null;
 const warehouseRoots=[];
 if(dockLots){
  scene.add(streetStudy);
  fitDockRoadMaterial(road,source,dockRoad);
  const crewAnnex=dockLots.get('-17.7:201');
  crewAnnex.position.set(-17.7,1.411,-201);scene.add(crewAnnex);warehouseRoots.push(crewAnnex);
 }
 for(const [x,s,w,d] of [...runwayStores,[-19,40,15,22],[12,28,7,19],[11,228,9,19],[-17,226,10,14],[-31,370,7,16]]){
  if(s===370)continue;
  const fit=dockLots?.get(x+':'+s),body=fit??workshops?.get(x+':'+s);
  if(body){body.position.set(x,V,-s);scene.add(body);warehouseRoots.push(body);continue;}
  box(0x829aa6,x,V+2,s,w,4,d);box(white,x,V+4.1,s,w+.44,.24,d+.42);
  for(const side of [-1,1]){
   box(0x375060,x+side*w*.501,V+3.24,s,.05,.65,d*.93);
   for(let z=s-d/2;z<=s+d/2;z+=2)box(0xe0ded0,x+side*w*.506,V+2,z,.15,4.06,.12);
  }
  box(graphite,x,V+1.3,s-d*.502,w*.68,2.61,.06);
  box(gold,x,V+2.65,s-d*.503,w*.71,.22,.11)
 }
 for(const [x,s] of [runwayTower,[-23,214],[23,347]]){
  box(0xf3dfbb,x,7.8,s,2.6,13.4,2.6);
  box(orange,x,13.53,s,5.4,.6,5.4);
  box(graphite,x,14.81,s,5.05,2.07,5.05);
  box(cream,x,16.01,s,5.65,.44,5.65);
  for(let k=-2;k<=2;k++)box(cream,x+k,14.85,s-2.54,.08,2.15,.08);
  cylinder(cream,x,17.5,s,.094,3.2);cylinder(orange,x,19.2,s,.21,.32)
 }
 function vessel(x,s,hull){
  box(hull,x,.72,s,10.2,3,50);
  box(0xb74737,x,.2,s,10.27,.82,50.13);
  box(cream,x,2.35,s,10.4,.19,APPROACH_VESSEL_LENGTH);
  for(const side of [-1,1]){
   box(cream,x+side*4.92,2.68,s,.1,.55,50);
   for(let j=-22;j<23;j+=3.8)box(graphite,x+side*5.11,1.65,s+j,.12,.48,.48)
  }
  box(white,x,5,s+17,8.3,5.4,5.95);
  box(graphite,x,7.35,s+17,9.6,1.1,6.38);
  box(white,x,8.03,s+17,10.06,.3,6.5);
  cylinder(white,x,9.6,s+17,.12,4);
  for(const side of [-1,1]){box(orange,x+side*2.3,7.5,s+21,1.8,4,1.95);box(graphite,x+side*2.3,9.56,s+21,1.85,.41,2)}
  for(let a=-1;a<=1;a++)for(let b=0;b<7;b++)for(let i=0;i<(b%3===0?2:3);i++)container(x+a*2.92,2.49+i*1.32,s-20+b*5.13,2.8,1.31,5)
 }
 vessel(-48,61,0x344861);vessel(-48,155,0x273545);vessel(64,137,0x245c69);
 for(const args of approachShips)vessel(...args);vessel(-49,361,0x285971);vessel(108,279,0x365260);
 for(const sign of [-1,1])for(const s of [...approachLights,...Array.from({length:12},(_,i)=>15+i*19)]){
  const x=s<0?sign*11.6:s<29||s>216?sign*5.15:axis('bank',s)+sign*5.36;
  cylinder(graphite,x,V+2.8,s,.05,5.6);
  box(cream,x-sign*.34,V+5.56,s,.77,.11,.2);
  box(0xffca72,x-sign*.48,V+5.49,s,.49,.04,.19);
 }
 for(const id of ['ocean','lock'])for(let s=260;s<514;s+=9){
  if(id==='ocean'&&(s<296||s>449))continue;
  for(const side of [-1,1]){
   const x=axis(id,s)+side*(width(id,s)+.23),c=side>0?0xe36534:0x14967d;
   cylinder(c,x,.15,s,.33,.41);cylinder(cream,x,.59,s,.115,.56);
   add('k',c,vec(x,.976,-s),vec(.37,.28,.37),0,false)
  }
 }
 // Navigational signs are high enough for the complete camera rig.
 for(const [s,l,r,x] of [[27,'1  ↖  穿柜捷径','2  ↗  外堤公路',0],[215,'B2   码头','↓   出港',axis('bank',215)]]){
  for(const side of [-1,1])box(graphite,x+side*5.6,4.05,s,.18,5.38,.22);
  box(graphite,x,6.42,s,11.4,.25,.26);
  pad(scene,x-2.3,6.22,s-.23,4.45,1.22,lettering(l,'#eaaf34','#282b2d',512,136,72));
  pad(scene,x+2.3,6.22,s-.23,4.45,1.22,lettering(r,'#104954','#eae9da',512,136,72));
 }
 box(0xc16039,-10,5.03,335,11.5,.43,2.24);
 for(const {id,center:p,half:h} of WATER_BOUNDARIES){
  if(!id.startsWith('lock-return'))continue;
  box(0x7b8585,p.x,p.y,-p.z,2*h.x,2*h.y,2*h.z);
  box(0xceba86,p.x,p.y+h.y,-p.z,.04+2*h.x,.105,.045+2*h.z);
 }
 const opened=pad(scene,-10,4.68,333.72,5.54,1.18,lettering('↓  潮门放行','#03584e','#b6ffe6',512,136,75));
 const closed=pad(scene,-10,4.68,333.72,5.54,1.18,lettering('↗  外海绕行','#952d1a','#fff4c9',512,136,75));
 const buoy=(x,s,r)=>{
  cylinder(graphite,x,.55,s,r*1.24,1.2);
  for(let j=0;j<4;j++)cylinder(j%2?0xd45732:white,x,2.25+j*2.3,s,r*(1-j*.13),2.3);
  cylinder(graphite,x,10.35,s,r, .41);cylinder(gold,x,11.14,s,r*.55,1.2);
  add('k',graphite,vec(x,12.1,-s),vec(r*1.65,.87,r*1.65))
 };
 buoy(9,410,1.7);buoy(73,427,1.52);buoy(-21,420,1.27);buoy(-12,552,2.17);
 const shoreline=await shore(scene,add);
 const physicalTerminals=terminal({box,line,cylinder},rand,!dockLots,!dockLots);
 // Continue the last scenic span down to the real terminal deck, not an alternate route.
 const a65=estuaryBridgeGeometry(),g65=new T.BufferGeometry();
 g65.setAttribute('position',new T.BufferAttribute(a65.position,3));
 g65.setAttribute('color',new T.BufferAttribute(a65.color,3));
 g65.setAttribute('uv',new T.BufferAttribute(a65.uv,2));
 g65.computeVertexNormals();
 const m65=new T.Mesh(g65,material57);
 m65.name='Tidal Port terminal bridge approaches R65';
 m65.receiveShadow=true;m65.castShadow=true;scene.add(m65);

 for(const [x,s] of [[8,418],[-16,420],[78,437],[32,535],[-30,540]])for(let j=0;j<31;j++)add('d',rand()>.5?0x545f61:0x717972,vec(x+(rand()-.5)*6,rand()*.37,-s+(rand()-.5)*6),vec(1+rand()*2,1+rand()*2,1+rand()*2),rand()*3,false);
 const pa=-RUNWAY.parkFrom,pb=-RUNWAY.parkTo,c=0x48e9e0;
 for(const side of [-1,1])box(c,side*RUNWAY.parkHalf,V+.018,(pa+pb)/2,.070,.018,pb-pa,0,false);
 for(const s of [pa,pb])box(c,0,V+.018,s,2*RUNWAY.parkHalf,.018,.070,0,false);
 const proceduralMeshes=flush();
 const beacons=airBeacons.map(({s,x,y,z,yaw},i)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;
  const tone=new T.MeshBasicMaterial({color:0xffa52f});
  g.add(new T.Mesh(new T.TorusGeometry(8.64,.145,6,64),tone));
  for(let j=0;j<4;j++){
   const arc=new T.Mesh(new T.TorusGeometry(8.18,.21,6,18,.75),new T.MeshBasicMaterial({color:0xfffff0}));
   arc.rotation.z=Math.PI*j/2-.375;g.add(arc)
  }
  scene.add(g);return {g,tone,s}
 });
 const droplet=document.createElement('canvas');droplet.width=droplet.height=64;
 const g=droplet.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
 grad.addColorStop(0,'#ffffffee');grad.addColorStop(.62,'#c8eaf499');grad.addColorStop(1,'#8effff00');
 g.fillStyle=grad;g.fillRect(0,0,64,64);
 const foam=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({map:new T.CanvasTexture(droplet),transparent:true,opacity:.74,depthWrite:false}),142);
 const particles=Array.from({length:142},(_,j)=>({side:j%2?1:-1,d:rand(),jitter:rand(),gleam:rand()}));
 foam.frustumCulled=false;scene.add(foam);const fm=new T.Matrix4;
 const showIntercept=await interceptView(scene);
 function update(camera,player,race,t,mist,_quality,reduce=false,lastImage=null){
  showIntercept.update(race,t,reduce,lastImage?.counterMotion,lastImage?.rivalAct);
  updateSky(camera,player,t,mist,_quality,race.stage);gate.visible=!race.open;closed.visible=!race.open;opened.visible=race.open;
  for(const [i,{g,tone,s}] of beacons.entries()){
   const mark=race.fly?race.fly.rings[i]:race.marks[i];
   // A missed real beacon must remain visibly present for a player who
   // turns back. The existing view/frustum and all physical geometry stay.
   g.visible=race.stage==='air'&&(race.fly?!race.fly.ground&&(mark===false||race.s<s+20):race.s<s+20);
   tone.color.setHex(mark===true?0x42ffb7:mark===false?0xe35b33:0xffaa28)
  }
  foam.visible=race.stage==='sea'&&race.v>.1;
  if(foam.visible){
   foam.position.set(player.x,.028,player.z);foam.rotation.y=race.boat&&Math.hypot(race.boat.vx,race.boat.vz)>.1?Math.atan2(-race.boat.vx,-race.boat.vz):race.location.yaw;
   for(const [j,{side,d,jitter,gleam}] of particles.entries()){
    const k=(d+t*.88)%1, size=(.41+.35*gleam)*(1-k*.6);
    fm.makeScale(size*.45,.9,size);
    fm.setPosition(side*(.29+k*1.36+(jitter-.42)*(.17+k*.91)),.006+.026*gleam*(1-k),.48+k*Math.min(race.v*.46,8.6));
    foam.setMatrixAt(j,fm)
   }
   foam.instanceMatrix.needsUpdate=true;
  }
 }
 update.drawOcean=(renderer,camera,reduce)=>updateSky.drawOcean(renderer,camera,reduce,foam);
 update.disposeOcean=updateSky.disposeOcean;update.oceanAudit=updateSky.oceanAudit;
 update.interceptView=showIntercept.snapshot;
 update.rivalLens=rivalInset(scene);
 // The optional real pickup practice and the optional formal pickup land
 // stage consume these exact static draw sources lazily. Default/ATV/air/sea
 // never register them.
 update.physicalPracticeLand=()=>({scene,roadMesh:road,slabs,proceduralMeshes,paving:freight.paving,
  freightMeshes:freight.staticMeshes,warehouseRoots,streetRoot:dockLots?streetStudy:null,gantryBed:bed57});
 update.physicalPracticeShore=()=>({
  banks:shoreline.map(({id,geometry})=>({id,vertices:geometry.attributes.position.array,indices:new Uint32Array(geometry.index.array)})),
  terminals:physicalTerminals
 });
 return update
}

