import {terrainMaterial} from '../../render/cinematic.mjs';
import {ridgeMergeSurfaceY} from './ridge-merge-road.mesh.mjs';
import {RIDGE_RUNWAY_SLAB} from './routes.mjs'
import * as T from 'three'
import {hairpins} from './brake-preview.mjs'
import {ridgeWake} from './wake-view.mjs'
import {createFoamPlan,sampleFoam,makeFoamTexture} from './current-foam.mjs'
import {RIDGE_PARK} from './ridge-free-pickup.mjs'
import {STRIP} from './ridge-world-flight.mjs'
import {V,clamp,ease,deck,width,point,rings,solids,rampY,course,target,pulse,arc,eastBridgeAbutment} from './routes.mjs'
import {environment} from './environment.mjs'
import {buildGround} from './terrain.mjs'
import {landingService} from './landing-service.mjs'
import {b2Apron,b2ApproachSign} from './dock-sign.mjs'
import {ground} from './terrain-data.mjs'
import asphalt from './assets/asphalt_02.jpg'
const vec=(...a)=>new T.Vector3(...a), up=vec(0,1,0), white=0xf8eee0, orange=0xff642a, gold=0xffb644, graphite=0x263a47, cream=0xf6e9bf, teal=0x35d8c6;
let state=18227;
const rand=()=>((state=1664525*state+1013904223>>>0)/4294967296)
function instant(scene){
 const collections=new Map;
 const shapes={b:new T.BoxGeometry(1,1,1),c:new T.CylinderGeometry(.5,.5,1,12),k:new T.CylinderGeometry(.25,.5,1,14),d:new T.DodecahedronGeometry(.5),f:new T.ConeGeometry(.53,1,7)};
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
  for(const {key,items,casts} of collections.values()){
   const i=new T.InstancedMesh(shapes[key],flat,items.length);
   i.castShadow=casts;i.receiveShadow=true;
   for(let j=0;j<items.length;j++){i.setMatrixAt(j,items[j][0]);i.setColorAt(j,new T.Color(items[j][1]))}
   scene.add(i);
  }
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
 state=28332;const updateSky=environment(scene);
 const i=instant(scene),{box,line,cylinder,add,flush}=i;
 const tex=await new T.TextureLoader().loadAsync(asphalt);tex.colorSpace=T.SRGBColorSpace;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=6;
 const source=deck(),geo=new T.BufferGeometry;
 geo.setAttribute('position',new T.BufferAttribute(source.position,3));
 geo.setAttribute('uv',new T.BufferAttribute(source.uv,2));geo.setIndex(new T.BufferAttribute(source.index,1));geo.computeVertexNormals();
 const road=new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,color:0xbfc4bc,roughness:.92}));
 terrainMaterial(road.material,"road");
 road.receiveShadow=true;scene.add(road);
 const concrete=0x939786, red=0xba492f, bright=0xe07850, trail=0xffcb67, teal=0x4cdfbc, deep=0x254c54;
 function deckPart(x,y,s,w,h,d,c=concrete){box(c,x,y,s,w,h,d,0,false)}
 const sf=Math.sin;
 // Plateau, horizontal runway paint and security approach fence.
 deckPart(...RIDGE_RUNWAY_SLAB);
 deckPart(.0,24.7,-52,19,-24+25.4,42);
 for(let s=-66;s<18;s+=5.6)box(white,0,26.622,s,.15,.014,2.6,0,false);
 for(const side of [-1,1])for(let s=-68;s<-4;s+=4){
  const x=side*(3.18+6.82*(-s/72));
  box(cream,x*.935,26.618,s,.09,.017,3.7,-side*.093,false);
  if(s%12===4)cylinder(0xffc83e,x,26.696,s,.085,.14)
 }
 for(const side of [-1,1])for(let k=1;k<=7;k++)box(white,k*.56*side,26.627,-64,.30,.014,3.5,0,false);
 const P=-STRIP.parkB,Q=-STRIP.parkA;
 for(const side of [-1,1])box(teal,side*STRIP.parkHalf,26.638,(P+Q)/2,.077,.019,Q-P,0,false);
 for(const z of [P,Q])box(teal,0,26.638,z,STRIP.parkHalf*2,.019,.077,0,false);
 let t=pad(scene,0,26.631,-58,4.91,2.3,lettering('09','transparent','#ebedcb',360,200,175));t.rotation.x=-Math.PI/2;
 for(const [x,s,w,d] of [[-11.8,-8,6.7,12],[12,-14,7,18],[-13,15,6,16]]){
  deckPart(x,25.65,s,w+1,1.72,d+1,0x9b9f94);
  deckPart(x,28.19,s,w,3.2,d,0xaeb0a0);
  deckPart(x,29.9,s,w+1,.31,d+.35,0x455767);
  deckPart(x,27.67,s-d*.502,w*.76,2.12,.12,graphite);
  for(const side of [-1,1])deckPart(x+side*w*.502,28.86,s,.084,.58,d*.77,0x384e52);
  for(let a=s-d/2;a<s+d/2;a+=2)box(cream,x+w*.5,27.9,a,.11,2.58,.080)
 }
 // Only the reconstructed merge needs its old paint and under-deck trim
 // retargeted to the same actual road, rather than the folded source points.
 function roadPaint(color,a,b,lift,w){
  const samples=Array.from({length:5},(_,i)=>{const t=i/4,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t,h=ridgeMergeSurfaceY(x,z);return {p:[x,(h??y)+lift,-z],changed:h!==null};});
  if(!samples.some(q=>q.changed)){line(color,[a.x,a.y+lift,-a.z],[b.x,b.y+lift,-b.z],w,w,false);return;}
  for(let i=1;i<samples.length;i++)line(color,samples[i-1].p,samples[i].p,w,w,false);
 }
 function roadTrimTop(e){
  const c=Math.cos(e.yaw),s=Math.sin(e.yaw);let y=e.y-.09;
  for(let u=-.455;u<=.456;u+=.11375)for(let v=-1.39;v<=1.391;v+=.278){
   const h=ridgeMergeSurfaceY(e.x+c*u+s*v,e.z+c*v-s*u);
   if(h!==null)y=Math.min(y,h-.115);
  }
  return y;
 }
 // Segmented rock-faced retaining walls and flush road markers over 24 vertical units.
 for(const id of ['switchback','scenic']){
  for(let d=0;d<course[id][1]-1;d+=1.13){
   const top=point(id,d),end=point(id,d+1.13),s=-top.z;
   if(id==='switchback'&&(d<24||course[id][1]-d<19))continue;
   for(const side of [-1,1]){
    const edge=point(id,d,side*(width(id,d)-.17)),next=point(id,d+1.13,side*(width(id,d+1.13)-.17));
    const Y=side===1&&id==='switchback'?0xde9a28:0xf0e6c5;
    roadPaint(Y,edge,next,.025,.068);
    if(d%2.26<1.13){
     const e=point(id,d,side*(width(id,d)+.36)),top=roadTrimTop(e),base=Math.min(top===e.y-.09?e.y-.24:top-.15,ground(e.x,-e.z));
     box(side>0?0x6b7568:0x7f8270,e.x,(top+base)*.5,-e.z,.91,top-base,2.78,e.yaw,false)
    }
   }
   if(Math.floor(d)%5<2)roadPaint(cream,top,end,.028,.073)
   if(id==='scenic'&&s>31&&Math.floor(d)%13===0&&Math.abs(top.x)>24){
    box(0x9ba29b,top.x,top.y*.52,s,1.31,top.y*.94,1.48,top.yaw)
   }
  }
 }
 const stripe=lettering('','#253633','#fcb23d',512,130,58,true);
 for(const o of solids){
  const {x,y,z}=o.center,{x:w,y:h,z:d}=o.half,s=-z;
  const q=new T.Quaternion().setFromEuler(new T.Euler(o.pitch,o.yaw,0,'YXZ'));
  if(o.type==='rail'){
   add('b',0x828c87,vec(x,y,z),vec(w*2,h*2,d*2),q);
   add('b',Math.round(s/2)%4?0xcacbb7:gold,vec(x,y+h,z),vec(w*2,.056,d*2),q,false);
   continue
  }
  if(o.type==='float'){
   const k=o.id.includes('rapid')?red:deep;
   box(k,x,y,s,w*2,h*2,d*2,o.yaw);
   box(0xcdccc1,x,y+h-.037,s,w*1.94,.06,d*1.96,o.yaw)
   pad(scene,x,y+.23,s-d-.052,w*1.9,.62,stripe,o.yaw);
   for(const Z of [-.86,.86])for(const X of [-.85,.85])cylinder(gold,x+X*w,y+h+.13,s+Z*d,.105,.26)
   continue
  }
  box(0x72857e,x,y,s,w*2,h*2,d*2);
  box(0x586a66,x,.23,s,w*2+.38,.43,d*2+.29);
  box(0xa6aa95,x,8.84,s,w*2+.44,.61,d*2+.27);
  for(const z of [-d+.46,d-.46])box(0xb3af95,x+w+.06,4.4,s+z,.125,8.1,.18);
 }
 const signMat={
  side:lettering('1  ↖  回头弯','#f2bd59','#102728',512,140,69),
  scenic:lettering('2  ↗  观景长路','#224d52','#fff2c9',512,140,71),
  speed:lettering('减速','#983c26','#fff3d2',256,180,79),
  jet:lettering('B2  下 水','#154758','#fff3bd',512,155,84),
  ring:lettering('○  逆流稳线','#174d65','#dbf9f5',512,172,78),
  arrow:lettering('△  顺流远线','#925220','#fff4c9',512,172,78),
 };
 for(const side of [-1,1])box(graphite,side*4.16,29.06,17,.16,4.98,.19);
 box(graphite,0,31.14,17,8.43,.23,.20);
 pad(scene,-1.98,30.96,16.8,3.89,1.14,signMat.side);
 pad(scene,1.98,30.96,16.8,3.89,1.14,signMat.scenic);
 for(const {apex:d,kph} of hairpins){
  for(const ds of [-13,-9,-4]){
   const p=point('switchback',d+ds,2.55);
   cylinder(graphite,p.x,p.y+.62,-p.z,.056,1.24);
   pad(scene,p.x,p.y+1.49,-p.z-.028,.78,.63,signMat.speed,p.yaw)
  }
  const p=point('switchback',d);
  const g=pad(scene,p.x,p.y+.037,-p.z,2.12,1.87,lettering(String(kph),'transparent','#ffe0a3',240,180,165),p.yaw);
  g.rotation.order='YXZ';g.rotation.x=-Math.PI/2+p.pitch
 }
 // Continuous road to launch deck, separate ramp up to the skiff.
 deckPart(0,b2Apron.top-b2Apron.height*.5,b2Apron.s,b2Apron.width,b2Apron.height,b2Apron.depth,0x9f9c82);
 for(const side of [-1,1])box(teal,side*RIDGE_PARK.half,V+.021,(RIDGE_PARK.back+RIDGE_PARK.front)/2,.067,.02,RIDGE_PARK.front-RIDGE_PARK.back,0,false);
 for(const s of [RIDGE_PARK.back,RIDGE_PARK.front])box(teal,0,V+.021,s,RIDGE_PARK.half*2,.02,.069,0,false);
 deckPart(0,V-.35,139.5,5.9,.64,1.39,0x8c947f);
 for(let k=0;k<53;k++){
  const s=140+k*.1736;box(k%3?0x977354:0xb49a6d,0,rampY(s)-.064,s,1.84,.128,.1709);
  if(k%10===0)for(const side of [-1,1]){
   const x=side*.97,y=rampY(s);
   cylinder(0x665647,x,y*.49,s,.091,y+.32);cylinder(0xe8daad,x,y+.166,s,.12,.12)
  }
 }
 // Keep the permanent waterside sign; the duplicate is an advance sign
 // bolted to the existing apron shoulder, outside the close transfer shot.
 cylinder(deep,4.2,2.77,140.5,.079,2.1);
 pad(scene,4.2,3.52,140.37,2.2,.67,signMat.jet);
 pad(scene,4.2,3.52,140.63,2.2,.67,signMat.jet,Math.PI);
 const sg=b2ApproachSign,bottom=b2Apron.top-.019;
 box(graphite,sg.postX,b2Apron.top+.018,sg.s,sg.foot,.055,sg.foot);
 cylinder(deep,sg.postX,(bottom+sg.postTop)*.5,sg.s,sg.postRadius,sg.postTop-bottom);
 box(deep,sg.faceX,sg.faceY,sg.s,sg.width,sg.height,sg.thickness);
 pad(scene,sg.faceX,sg.faceY,sg.s-sg.thickness*.5-.002,sg.width,sg.height,signMat.jet);
 pad(scene,sg.faceX,sg.faceY,sg.s+sg.thickness*.5+.002,sg.width,sg.height,signMat.jet,Math.PI);
 const landingReady=landingService(scene,i);
 for(const [x,s,mat] of [[-7.3,181,signMat.ring],[7.45,181,signMat.arrow]]){
  cylinder(deep,x,1.45,s,.14,2.9);pad(scene,x,2.67,s,3.70,1.17,mat)
 }
 // Tall landmark with two real arches, crossing the fictional basin away from collision lanes.
 for(const s of [274,282]){
  for(let x=-92;x<105;x+=2.0){
   const X=x-5,a=1-(X/102)**2,b=1-((X+2)/102)**2;
   const A=[x,6+36*a,s],B=[x+2,6+36*b,s];
   line(red,A,B,1.36,1.17)
  }
  for(let x=-84;x<=96;x+=7){
   const v=1-((x-5)/102)**2,y=6+36*v;
   if(y>13)line(bright,[x,y-.31,s],[x,11.15,s],.20,.23)
  }
  box(0xc55e43,6,11.13,s,186,.65,.55);
  for(const end of [-84,96])line(red,[end,11.02,s],[end,6+36*(1-((end-5)/102)**2),s],1.12);
  for(let x=-84;x<=91;x+=9)box(cream,x,11.57,s,.12,.43,.12)
 }
 for(let x=-85;x<=95;x+=7){
  const y=6+36*(1-((x-5)/102)**2);
  line(bright,[x,y,274],[x,y,282],.34);
  line(red,[x,y,274],[x+4,y-.16,282],.23)
 }
 deckPart(6,10.1,278,190,.91,8.64,0x606e72);
 deckPart(-84,5.2,278,14,10.3,12,0x8a8271);
 deckPart(-84,9.98,278,18,.62,14,0xa0927d);
 const {center:base,half:extent}=eastBridgeAbutment;
 deckPart(base.x,base.y,-base.z,extent.x*2,extent.y*2,extent.z*2,0x8a8271);
 deckPart(base.x,9.98,-base.z,18,.62,14,0xa0927d);
 function buoy(id,d,side){
  const p=point(id,d,side*(width(id,d)+.22)),s=-p.z,y=.55,rapid=id==='rapid',x=p.x;
  cylinder(rapid?gold:deep,x,.19,s,.37,.43);cylinder(cream,x,.58,s,.062,.72);
  if(rapid)add('f',gold,vec(x,y+.45,-s),vec(.68,.67,.68),d*.007,false)
 }
 for(const id of ['quiet','rapid']){
  for(let d=35;d<course[id][1]-27;d+=id==='quiet'?10.7:9.1)for(const side of [-1,1])buoy(id,d,side)
 }
 const [updateCliffs]=await Promise.all([buildGround(scene,i),landingReady]);
 for(const [x,s,h] of [[38,166,7.5],[-39,188,7.7],[-42,387,5.6],[72,421,9.9]]){
  cylinder(0x687a69,x,h*.45,s,.42,h*.89);
  cylinder(cream,x,h*.92,s,.71,.3);cylinder(red,x,h,s,.83,.31);
  for(let j=0;j<6;j++)line(graphite,[x-.45,h*(.14+j*.15),s],[x+.45,h*(.14+j*.15),s],.07)
 }
 flush();
 const ringsMesh=rings.map((r,n)=>{
  const a=point('air',r.s,r.lane,r.h),g=new T.Group;
  g.position.set(a.x,a.y+1.09,a.z);g.rotation.y=a.yaw;
  const mat=new T.MeshBasicMaterial({color:gold,transparent:true});
  const ring=new T.Mesh(new T.TorusGeometry(7.65,.133,7,52),mat);
  g.add(ring);
  for(let k=0;k<4;k++){
   const mark=new T.Mesh(new T.TorusGeometry(7.88,.217,6,21,.54),new T.MeshBasicMaterial({color:0xa3ffe4}));
   mark.rotation.z=k*Math.PI*.5+.49;g.add(mark)
  }
  scene.add(g);return {g,mat,s:r.s}
 });
 const markerMat=new T.MeshStandardMaterial({color:teal,emissive:0x063b2e});
 const ringGeo=new T.TorusGeometry(.30,.078,6,16),round=new T.InstancedMesh(ringGeo,markerMat,60),m=new T.Matrix4;
 let n=0;
 for(let d=35;d<course.quiet[1]-27;d+=10.7)for(const side of [-1,1]){
  const p=point('quiet',d,side*(width('quiet',d)+.22));
  m.makeRotationY(p.yaw);m.setPosition(p.x,.98,p.z);round.setMatrixAt(n++,m)
 }
 round.count=n;scene.add(round);
 const cv=document.createElement('canvas');cv.width=cv.height=64;
 const cx=cv.getContext('2d'),grad=cx.createRadialGradient(32,32,0,32,32,31);
 grad.addColorStop(0,'#e7fff5ee');grad.addColorStop(.5,'#c7fff38e');grad.addColorStop(1,'#b0ffe400');
 cx.fillStyle=grad;cx.fillRect(0,0,64,64);
 const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),puff=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
 const wake=ridgeWake(scene),ripple=new T.InstancedMesh(g,puff.clone(),72);
 ripple.frustumCulled=false;ripple.material.opacity=.44;scene.add(ripple);
 const foam=new T.CanvasTexture(makeFoamTexture(document));
 // Keep both owned textures discoverable by session teardown even if the
 // last scene draw used the original air/dock map.
 ripple.material.flowTexture=foam;ripple.material.dockTexture=puff.map;
 const plans={uncommitted:createFoamPlan(),quiet:createFoamPlan('quiet'),rapid:createFoamPlan('rapid')};
 const tone=[new T.Color(0xc4fff4),new T.Color(0xffedd5)],oldTone=[tone[0],new T.Color(0xffd293)];
 const waterFX=new T.Matrix4;
 let flowLast=null;
 function draw(camera,player,race,time,mist,quality,reduce){
  updateSky(camera,player,time,mist,quality,race.stage);updateCliffs(camera,quality);
  for(const [i,o] of ringsMesh.entries()){o.g.visible=race.stage==='air'&&(race.d<o.s+15||!!race.ridgePlane&&!race.ridgePlane.ground&&race.ridgePlane.beacons[i]===false);
   o.mat.color.setHex(race.marks[i]?teal:race.marks[i]===false?red:gold)}
  wake.draw(race,mist,quality,reduce);
  ripple.visible=race.stage==='sea'||race.stage==='dock'||race.stage==='air';
  if(ripple.visible){
   const afloat=race.stage==='sea';
   ripple.material.map=afloat?foam:puff.map;
   ripple.material.opacity=afloat?.59:.44;
   const today=afloat?race.t:time;
   // No repeat uploads while paused or repainted at the same fixed step.
   if(!flowLast||flowLast.afloat!==afloat||flowLast.today!==today||flowLast.reduce!==reduce){
    const plan=plans[race.ridgeSki?'uncommitted':race.sea||'uncommitted'];
    for(let i=0;i<72;i++){
     if(afloat){
      const seed=plan[i],f=sampleFoam(seed,today,reduce);
      waterFX.makeRotationY(f.yaw);waterFX.scale(vec(f.width,1,f.length));waterFX.setPosition(f.x,.025+i*.00006,f.z);
      ripple.setColorAt(i,tone[+(seed.id==='rapid')]);
     }else{
      const rapid=i%2,id=rapid?'rapid':'quiet',s=44+((time*(rapid?10.3:3.3)+i*3.7)%259),p=point(id,s,Math.sin(i*.737)*width(id,s)*.62);
      const w=pulse(-p.z,time),S=.76+Math.abs(w)*2.8;
      waterFX.makeRotationY(p.yaw+w*.66);waterFX.scale(vec(S,1,2.5));waterFX.setPosition(p.x,.025+i*.00006,p.z);
      ripple.setColorAt(i,oldTone[i%2]);
     }
     ripple.setMatrixAt(i,waterFX);
    }
    ripple.instanceMatrix.needsUpdate=true;if(ripple.instanceColor)ripple.instanceColor.needsUpdate=true;
    flowLast={afloat,today,reduce};
   }
  }
 }
 draw.drawOcean=(renderer,camera,reduce)=>updateSky.drawOcean(renderer,camera,reduce,[wake.displayMesh,ripple]);
 draw.disposeOcean=updateSky.disposeOcean;draw.oceanAudit=updateSky.oceanAudit;
 draw.observeVisual=wake.observe;draw.resetVisual=wake.reset;draw.ridgeWake=wake.debug;
 return draw
}

