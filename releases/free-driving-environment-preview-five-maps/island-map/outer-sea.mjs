import {cinematicOutput,PLANAR_GLSL} from './render/cinematic.mjs';
import {coastalLookEnabled} from './coastal-look.mjs';
import {buildLiveOuterBay,useLiveBay} from './live-outer-bay.mjs';
import continuation from './outer-continuum.glsl';
import {STUDY_N,STUDY_RG8} from './shore-spectral-study-data.mjs';
import shoreShader from './outer-shoal-water.glsl';
import {shoreContactField} from './outer-shoal.mjs';
import * as T from 'three';
import {wetMirror} from './outer-optics.mjs';
import opticsShader from './outer-optics.glsl';
import {outerWaveGLSL,SeaTrail} from './outer-sea-wave.mjs';
import bed from './outer-sea-bed.glsl';
import vertex from './outer-sea.vert.glsl';
import fragment from './outer-sea.glsl';
import {berthWater50} from './mission/harbor/berth-waterline-r50.mjs';
import {buildPort} from './mission/harbor/photo-harbor.mjs';
import harborShader from './mission/harbor/photo-water.glsl';
import {buildSkiSpray} from './outer-ski-spray.mjs';
import {bindHullSurface,STERN_BACK,HULL_HALF_WIDTH} from './outer-ski-contact.mjs';

export function buildOuterSea(scene,common,shared,terrain,surface,sun,ambient){
 const geometry=(low)=>{
  const n=low?60:100,step=low?1.06:.65,edge=n*step*.5,
   axis=[-3500,-1100,-300,-110,-60,-edge-7],p=[],idx=[];
  for(let i=-n/2;i<=n/2;i++)axis.push(i*step);
  axis.push(edge+7,60,110,300,1100,3500);
  const w=axis.length;
  for(let z=0;z<w;z++)for(let x=0;x<w;x++){
   p.push(axis[x],0,axis[z]);
   if(x&&z){const d=z*w+x,a=d-w-1,b=d-w,c=d-1;idx.push(a,c,b,b,c,d);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
  return g;
 };
 // Sample the already-authored world only once. 8-bit signed field is visual;
 // neither these bytes, mesh heights nor any visual mask gets into Mission.
 const fromX=676,fromZ=403,W=496,H=223,lo=-1.6,span=5.0,field=new Uint8Array(W*H);
 for(let z=0;z<H;z++)for(let x=0;x<W;x++){
  field[x+W*z]=Math.round(255*Math.max(0,Math.min(1,(-terrain(fromX+x,fromZ+z)-lo)/span)));
 }
 const map=new T.DataTexture(field,W,H,T.RedFormat,T.UnsignedByteType);
 map.minFilter=map.magFilter=T.LinearFilter;map.colorSpace=T.NoColorSpace;map.needsUpdate=true;
 let shore=null,showSwash=true,showContact=true,showHandoff=true,shellMats=0;
 const paths=Array.from({length:24},()=>new T.Vector4()), wakeData=Array.from({length:24},()=>new T.Vector2());
 const U={...shared,gulfContinuity:{value:0},gulfHarborOptIn:{value:0},gulfDepthMap:{value:map},gulfBounds:{value:new T.Vector4(fromX,fromZ,W,H)},
  gulfShape:{value:new T.Vector2(lo,span)},gulfTime:{value:0},gulfQuality:{value:1},
  gulfBoat:{value:new T.Vector4},gulfChurn:{value:new T.Vector4},trailCount:{value:0},trailPath:{value:paths},wakeData:{value:wakeData},gulfHull:{value:0},skiCell:{value:new T.Vector2()},gulfStern:{value:new T.Vector2(STERN_BACK,HULL_HALF_WIDTH)}};
 Object.assign(U,{gulfMirror:{value:null},gulfMirrorVP:{value:new T.Matrix4()},gulfMirrorWeight:{value:0},gulfMirrorValid:{value:0}});
 Object.assign(U,{shoreSigned:{value:null},shoreBounds:{value:new T.Vector4()},shoreScale:{value:new T.Vector2()},shoreSwashOn:{value:0}});
 // Shared coastal appearance; reduced motion, classic sea and special optics are honored below.
 const pilotRequested=coastalLookEnabled();
 const pilotFocus={x:900,z:511};
 let pilotSupported=null,pilotWater=null;
 if(pilotRequested)U.gulfSpectralStudy={value:null};
 const optics=wetMirror(U), port=buildPort(scene,U,terrain,sun,ambient);
 const unit=x=>Math.min(1,Math.max(0,x));
 const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
 function sprayBed(x,z){
  const u=(x-fromX+.5)/W,v=(z-fromZ+.5)/H;
  const bx=clip(u,.001,.999)*W-.5,bz=clip(v,.001,.999)*H-.5;
  const a=Math.floor(bx),b=Math.floor(bz),xa=bx-a,za=bz-b;
  const at=(i,j)=>field[clip(i,0,W-1)+W*clip(j,0,H-1)]/255;
  const f=(at(a,b)*(1.-xa)+at(a+1,b)*xa)*(1.-za)+(at(a,b+1)*(1.-xa)+at(a+1,b+1)*xa)*za;
  const t=unit(Math.min(u,v,1.-u,1.-v)/.019),w=t*t*(3.-2.*t);
  return 3.*(1.-w)+(f*span+lo)*w;
 }
 const spray=buildSkiSpray(scene,U,terrain,sprayBed);
 const hi=geometry(false),loGeom=geometry(true);
 const shader={side:T.FrontSide,uniforms:U,vertexShader:'varying vec3 p;\n'+bed+outerWaveGLSL+vertex};
 const standardWater=new T.ShaderMaterial({...shader,fragmentShader:cinematicOutput(PLANAR_GLSL+common+bed+continuation+shoreShader+berthWater50+fragment,true)});
 const detailWater=new T.ShaderMaterial({...shader,defines:{WET_OPTICS:1},fragmentShader:cinematicOutput(PLANAR_GLSL+common+bed+continuation+opticsShader+shoreShader+berthWater50+fragment,true)});
 const photoWater=new T.ShaderMaterial({...shader,defines:{HARBOR_PHOTO:1},fragmentShader:cinematicOutput(PLANAR_GLSL+common+bed+continuation+harborShader+shoreShader+berthWater50+fragment,true)});
 function pilotMaterial(){
  if(pilotWater)return pilotWater;
  const bytes=Uint8Array.from(atob(STUDY_RG8),k=>k.charCodeAt(0));
  if(bytes.length!==STUDY_N*STUDY_N*2)throw Error('Bad spectral study tile');
  const n=new T.DataTexture(bytes,STUDY_N,STUDY_N,T.RGFormat,T.UnsignedByteType);
  n.wrapS=n.wrapT=T.RepeatWrapping;n.minFilter=T.LinearMipmapLinearFilter;n.magFilter=T.LinearFilter;
  n.generateMipmaps=true;n.colorSpace=T.NoColorSpace;n.needsUpdate=true;U.gulfSpectralStudy.value=n;
  pilotWater=new T.ShaderMaterial({...shader,defines:{ULTRA_COAST_STUDY:1},
   fragmentShader:cinematicOutput(PLANAR_GLSL+common+bed+continuation+shoreShader+berthWater50+fragment,true)});
  return pilotWater;
 }
 const mesh=new T.Mesh(hi,standardWater);
 mesh.frustumCulled=false;mesh.renderOrder=200;mesh.visible=false;scene.add(mesh);
 const trail=new SeaTrail;
 const liveBay=buildLiveOuterBay(scene,terrain,sun,U);
 let liveView=null;
 function update(cam,r,grade,reduce,classic=false,wetOptics=false,harborPhoto=false){
  const stage=r.stage==='paused'?r.resumeAs:r.stage;
  const portMode=port.select(r,cam,grade,classic,reduce,harborPhoto);
  const active=!classic&&r.player.kind===5&&['sea','won','lost'].includes(stage);
  mesh.visible=active;
  liveView={stage,kind:r.player.kind,quality:grade,reduced:reduce,classic,photo:portMode.shown,legacy:new URLSearchParams(globalThis.location?.search||'').get('outerBayWater')==='legacy',cameraY:cam.position.y};
  const p=r.player,t=r.seaTicks/60;
  trail.update(p.p.x,p.p.z,p.heading,p.speed,t,active&&!reduce);
  if(!active){U.trailCount.value=0;U.gulfHull.value=0;return false}
  const nearShoal=showSwash&&Math.hypot(cam.position.x-921.,cam.position.z-515.)<116.;
  if(nearShoal&&!shore&&surface){
   shore=shoreContactField(surface);
   U.shoreSigned.value=shore.t;U.shoreBounds.value.copy(shore.b);U.shoreScale.value.copy(shore.v);
  }
  U.shoreSwashOn.value=+(nearShoal&&!!shore);
  const fine=grade!=='low';mesh.geometry=fine?hi:loGeom;
  U.gulfContinuity.value=+(showHandoff&&fine&&!reduce);
  U.gulfHarborOptIn.value=+harborPhoto;
  const visualPilot=pilotRequested&&pilotSupported===true&&fine&&!reduce&&!wetOptics&&!harborPhoto&&!portMode.shown
   &&Math.hypot(cam.position.x-pilotFocus.x,cam.position.z-pilotFocus.z)<73.;
  mesh.material=portMode.optical?photoWater:wetOptics&&fine&&!portMode.shown?detailWater:visualPilot?pilotMaterial():standardWater;
  U.gulfTime.value=reduce?0:t;U.gulfQuality.value=+fine;
  const s=fine?.325:.53;
  mesh.position.set(Math.round(cam.position.x/s)*s,0,Math.round(cam.position.z/s)*s);
  U.gulfHull.value=+(showContact&&fine&&!reduce);
  U.skiCell.value.set(mesh.position.x,mesh.position.z);
  U.gulfBoat.value.set(p.p.x,p.p.z,Math.sin(p.heading),Math.cos(p.heading));
  U.gulfChurn.value.set(Math.min(1,p.speed/3.35),1,0,0);
  let i=0;
  for(const j of trail.samples){
   if(!fine&&i>0&&j!==trail.samples.at(-1)&&Math.floor(j.t/.114)%2===0)continue;
   const back=U.gulfHull.value?STERN_BACK:.74,age=(t-j.t)/2.63;
   wakeData[i].set(Math.min(1,j.speed/3.55),j.turn);
   paths[i++].set(j.x-Math.sin(j.heading)*back,j.z-Math.cos(j.heading)*back,j.heading,age);
  }
  U.trailCount.value=i;
  return true
 }
 function capture(renderer,cam,r,grade){
  if(pilotRequested&&pilotSupported===null){
   const gl=renderer.getContext();
   pilotSupported=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext
    &&gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)>=16;
  }
  optics.draw(renderer,cam,mesh.visible&&mesh.material===detailWater,grade,r.seaTicks/60);
  port.draw(renderer,cam,r.seaTicks/60);
 }
 function bind(shore,craft){optics.bind(shore,craft);port.bind(shore,craft);shellMats=bindHullSurface(craft,U,bed,outerWaveGLSL);spray.bind(craft);}
 return {mesh,update,capture,renderLive:(r,c,weather,classic,flakes)=>liveView&&useLiveBay(liveView)&&liveBay.draw(r,c,{quality:liveView.quality,reduced:liveView.reduced,weather},{classic,flakes,outer:mesh}),spray:spray.draw,hideSpray:spray.hide,toggleSpray:spray.toggle,handoff:(on)=>{showHandoff=on;},contact:(show)=>{showContact=show;},swash:(show)=>{showSwash=show;},release:()=>{liveBay.release();optics.release();port.release();},bind,pixels:optics.pixels,preparePort:port.start,portState:port.stats,
  stats:()=>({active:mesh.visible,vertices:mesh.geometry.attributes.position.count,trail:U.trailCount.value,
   liveOuterBay:liveBay.stats(),spectralStudy:{requested:pilotRequested,ready:pilotSupported===true,material:mesh.visible&&!!pilotWater&&mesh.material===pilotWater},
   continuity:mesh.visible&&!!U.gulfContinuity.value,hullContact:!!U.gulfHull.value,shellMats,spray:spray.stats(),opticalShader:mesh.visible&&mesh.material===detailWater,shoalSwash:mesh.visible&&!!U.shoreSwashOn.value,shoreBytes:shore?.t.image?.data?.length??0,optics:optics.stats(),harbor:port.stats()})};
}
