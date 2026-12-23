import * as T from 'three';
import {bindSprayShell} from './outer-spray-shell.mjs';
import {SprayFlight,SPRAY_BUDGET,skiWaveY,airPoint} from './outer-spray-flight.mjs';
import fg from './outer-spray.glsl';

const N=6800,TAU=2*Math.PI,unit=(o)=>Math.hypot(o.x,o.y,o.z)||1;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};

// One dynamic geometry pass. Object-space dimensions are not screen pixels;
// the ordinary opaque hull and wave surface both occlude this pass.
export function buildSkiSpray(scene,U,terrain,bed){
 const positions=new Float32Array(N*3),inks=new Float32Array(N*4),geometry=new T.BufferGeometry();
 const vert=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
 const ink=new T.BufferAttribute(inks,4).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',vert);geometry.setAttribute('sprayInk',ink);
 geometry.setDrawRange(0,0);
 const material=new T.ShaderMaterial({
  vertexShader:'attribute vec4 sprayInk;varying vec4 vInk;varying vec3 wp;void main(){vInk=sprayInk;wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:fg,uniforms:{haze:U.haze,light:U.light,sunc:U.sunc,mist:U.mist,evening:U.evening,snow:U.snow},
  transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
 });
 const mesh=new T.Mesh(geometry,material);
 mesh.name='3d water spray at wet outer-bay shell';mesh.frustumCulled=false;
 mesh.visible=false;mesh.renderOrder=221;scene.add(mesh);
 const flight=new SprayFlight();
 let shell=null,boat=null,cx=0,cz=0,cursor=0,shown=true,eligible=false,lastDraw=-1;
 const water=(x,z,t)=>skiWaveY(x,z,t,cx,cz,bed),depth=(x,z)=>-terrain(x,z);
 function bind(roots){boat=roots[0];shell=bindSprayShell(boat);}
 function vtx(p,a,k,u,v){
  if(cursor>=N)return;
  let i=cursor*3,j=cursor*4;
  positions[i]=p.x;positions[i+1]=p.y;positions[i+2]=p.z;
  inks[j]=clamp(a,0,.8);inks[j+1]=k;inks[j+2]=u;inks[j+3]=v;cursor++;
 }
 function drop(o,t){
  const a=t-o.t,P=airPoint(o,a),Q=airPoint(o,a+.012);
  const D={x:Q.x-P.x,y:Q.y-P.y,z:Q.z-P.z},l=unit(D);
  const dx=D.x/l,dy=D.y/l,dz=D.z/l;
  const rad=o.r, spine=o.ell*(1.5-Math.min(.7,a)*.70)+rad*.55;
  const rz=Math.hypot(dx,dz)||1,cx=dz/rz,cz=-dx/rz;
  const vx=-dy*cz,vy=dz*cx-dx*cz,vz=dy*cx;
  const top={x:P.x+spine*dx,y:P.y+spine*dy,z:P.z+spine*dz};
  const tail={x:P.x-spine*dx*.82,y:P.y-spine*dy*.82,z:P.z-spine*dz*.82};
  const ring=[
   {x:P.x+rad*cx,y:P.y,z:P.z+rad*cz},
   {x:P.x+rad*vx,y:P.y+rad*vy,z:P.z+rad*vz},
   {x:P.x-rad*cx,y:P.y,z:P.z-rad*cz},
   {x:P.x-rad*vx,y:P.y-rad*vy,z:P.z-rad*vz}
  ];
  const a0=o.alpha*smooth(.0,.068,a)*(1.-smooth(.44,.91,a)),b=(o.seed%13)*.0769;
  for(let j=0;j<4;j++){
   const r=ring[j],s=ring[(j+1)%4],dim=.71+.25*(j%3)/2;
   vtx(top,a0*.58,0,b,0);vtx(r,a0*dim,0,b,.53);vtx(s,a0*.79,0,b,.53);
   vtx(r,a0*.63,0,b,.53);vtx(tail,a0*.18,0,b,1);vtx(s,a0*.71,0,b,.53);
  }
 }
 function foil(o,t){
  const age=t-o.t;if(age<.018||age>o.life+.022)return;
  const n=5,tt=age-(.17+.103*o.power),b=Math.hypot(o.vx,o.vz)||1,
   rx=-o.vz/b,rz=o.vx/b,last=Math.min(o.life,age+.05),rows=[];
  if(last<tt+.014)return;
  for(let i=0;i<=n;i++){
   const s=i/n,tau=clamp(tt+(last-tt)*s,0,o.life),base=airPoint(o,tau),
    width=o.width*(.30+Math.sin(Math.PI*(s*.84+.06))*.78)*(1.+tau*.91),
    bend=Math.sin(s*7.4+age*15+o.phase*11)*.059*(.23+s*.77),
    fade=smooth(.0,.12,s)*(1.-smooth(.77,1.,s)),lift=base.y-water(base.x,base.z,t);
   const active=smooth(.012,.147,age)*(1.-smooth(o.life*.64,o.life,age));
   const alpha=(.28+.35*o.power)*fade*active*smooth(-.047,.058,lift);
   const at=(k)=>({x:base.x+rx*(bend+width*k),z:base.z+rz*(bend+width*k),
    y:base.y+Math.abs(k)*(.053+o.power*.070)*sinArc(s)*Math.sin(age*15+o.phase*17+s*3.)});
   rows.push([at(-1),at(0),at(1),alpha,s]);
  }
  const kind=1+(o.seed%11)*.015;
  for(let i=1;i<=n;i++){
   const a=rows[i-1],b=rows[i];
   const A=(j)=>vtx(a[j],a[3]*(j===1?1:.145),kind,j*.5,a[4]);
   const B=(j)=>vtx(b[j],b[3]*(j===1?1:.145),kind,j*.5,b[4]);
   A(0);B(0);B(1);A(0);B(1);A(1);A(1);B(1);B(2);A(1);B(2);A(2);
  }
 }
 function foam(o,t){
  const age=t-o.t;
  if(age<.002||age>o.d)return;
  const n=7,s=age/o.d;
  const radius=o.r+o.s*s,off=.010+.015*s,alpha=.30*(1.-s)*(1.-s)*smooth(0,.15,s);
  const form=(j,k)=>{
   const th=j/n*TAU+o.seed*.171,w=radius*k*(.75+.25*Math.sin(j*6.99+o.seed*.7));
   const x=o.x+Math.cos(th)*w*1.29,z=o.z+Math.sin(th)*w*.91;
   return {x,z,y:water(x,z,t)+off};
  };
  for(let j=0;j<n;j++){
   if((j+o.seed)%5===3)continue;
   const a=form(j,.48),b=form(j+1,.51),c=form(j+1,1.),d=form(j,1.);
   const m=.63+.34*Math.sin(j*10.+o.seed*.44)*Math.sin(j*10.+o.seed*.44);
   vtx(a,alpha*m,2,j/n,.10);vtx(b,alpha*m,2,(j+1)/n,.12);vtx(c,alpha*.24,2,(j+1)/n,1);
   vtx(a,alpha*m,2,j/n,.10);vtx(c,alpha*.24,2,(j+1)/n,1);vtx(d,alpha*.20,2,j/n,1);
  }
 }
 function draw(cam,r,grade,reduce,classic){
  cx=cam.position.x;cz=cam.position.z;
  const stage=r.stage==='paused'?r.resumeAs:r.stage,p=r.player,t=r.seaTicks/60;
  const o=boat?.position,near=o&&Math.hypot(cx-o.x,cz-o.z)<SPRAY_BUDGET.view;
  eligible=!!(shell&&near&&grade!=='low'&&!reduce&&!classic&&stage==='sea'&&p.kind===5);
  if(!eligible){flight.clear();mesh.visible=false;lastDraw=-1;return;}
  const prev=flight.prev;
  if(!prev||t!==prev.t){
   boat.updateWorldMatrix(true,false);
   const touch=shell.probe(water,t,0,p.heading);
   flight.advance({x:p.p.x,z:p.p.z,h:p.heading,speed:p.speed,t,touch},water,depth);
  }
  if(!shown){mesh.visible=false;return;}
  // QA pairs may render twice at the same tick. Camera-relative sampling stays
  // correct when switching sides in a held replay.
  cursor=0;
  for(const o of flight.foam)foam(o,t);
  for(const o of flight.foils)foil(o,t);
  for(const o of flight.drops)drop(o,t);
  geometry.setDrawRange(0,cursor);
  mesh.visible=cursor>0;
  if(mesh.visible){
   if(vert.clearUpdateRanges){vert.clearUpdateRanges();vert.addUpdateRange(0,cursor*3);ink.clearUpdateRanges();ink.addUpdateRange(0,cursor*4);}
   vert.needsUpdate=true;ink.needsUpdate=true;
  }
  lastDraw=cursor/3;
 }
 return {bind,draw,toggle:on=>{shown=on;},hide:()=>{mesh.visible=false;},
  stats:()=>({...flight.stats(),shown,drawn:mesh.visible,eligible,triangles:mesh.visible?lastDraw:0,sections:shell?.info()??[],drawLimit:1})};
}
const sinArc=(s)=>Math.sin(Math.PI*(s*.77+.07));
