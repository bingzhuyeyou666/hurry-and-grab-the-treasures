import * as T from 'three';
import {RidgeWakeHistory,WAKE46,ridgeWakeTick} from './wake-history.mjs';
const vertexShader=`
attribute vec4 wash;
varying vec2 vPatch,vWorld;
varying vec4 vWash;
varying float distanceEye;
void main(){
 vec4 q=instanceMatrix*vec4(position,1.);
 vec4 v=modelViewMatrix*q;
 vPatch=uv;vWash=wash;vWorld=(modelMatrix*q).xz;distanceEye=-v.z;
 gl_Position=projectionMatrix*v;
}`;
const fragmentShader=`
uniform float mist,steady;
varying vec2 vPatch,vWorld;
varying vec4 vWash;
varying float distanceEye;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float grains(vec2 p){
 vec2 f=fract(p);vec2 i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
 vec2 p=2.*vPatch-1.;
 float salt=grains(vWorld*7.5+vec2(vWash.y*5.,7.1));
 float coarse=grains(p*vec2(4.,7.)+vWash.y*vec2(53.,24.));
 float cell=grains(p*vec2(13.,19.)+vWash.y*vec2(23.,67.));
 // Ragged rounded edge rather than old smooth disks. Seed is stored when
 // emitted; no scrolling or camera-local pattern.
 float warp=.13*(coarse-.5)+.084*sin(p.y*6.6+vWash.y*8.);
 float o=length(vec2((p.x+warp)*1.06,p.y*.98));
 float body=1.-smoothstep(.28,1.03,o+.18*(coarse-.5));
 float broken=smoothstep(.28,.75,.53*cell+.34*salt+.13*coarse);
 float density=body*(.25+.67*broken+.13*coarse)*(1.-.27*vWash.z);
 float glint=broken*body*(.24+.14*salt)*(1.-.62*vWash.z);
 if(vWash.w>.8){density*=.90;glint*=.72;}
 vec3 color=mix(vec3(.38,.72,.67),vec3(.85,.94,.88),.28+.48*cell+glint);
 color=mix(color,vec3(.60,.72,.71),min(.35,mist*.23+distanceEye*.004));
 float visibility=1.-smoothstep(22.,58.,distanceEye);
 float alpha=clamp(density*vWash.x*visibility*(1.-mist*.16)*(1.-steady*.12),0.,.76);
 if(alpha<.004)discard;
 gl_FragColor=vec4(color,alpha);
 #include <colorspace_fragment>
}`;
export function ridgeWake(scene){
 const trail=new RidgeWakeHistory(),slots=WAKE46.cap*3+3;
 const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const attr=new T.InstancedBufferAttribute(new Float32Array(slots*4),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('wash',attr);
 const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{mist:{value:0},steady:{value:0}},transparent:true,toneMapped:false,depthWrite:false});
 const mesh=new T.InstancedMesh(g,m,slots);
 mesh.name='R46 reservoir: actual world-space hull wake';
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.visible=false;mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=2;
 scene.add(mesh);
 const mat=new T.Matrix4(),sc=new T.Vector3();
 let lastTick=-2,lastCount=-1,lastLow=false,lastReduce=false,lastEngaged=false;
 function draw(r,mist,quality,reduce){
  const low=quality==='low',tick=ridgeWakeTick(r),afloat=r.stage==='sea';
  m.uniforms.mist.value=+mist;m.uniforms.steady.value=+reduce;
  if(!afloat){mesh.visible=false;mesh.count=0;lastTick=-2;return;}
  if(lastTick===tick&&lastCount===trail.emitted&&lastLow===low&&lastReduce===reduce&&lastEngaged===trail.engaged)return;
  lastTick=tick;lastCount=trail.emitted;lastLow=low;lastReduce=reduce;lastEngaged=trail.engaged;
  let count=0;
  for(let i=0;i<WAKE46.cap;i++){
   const s=trail.at(tick,i);if(!s)continue;
   const age=(tick-s.tick)/WAKE46.life,energy=Math.min(1,s.speed/17.3);
   const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw);
   const strength=(1-age)*(1-.54*age)*(.36+.6*energy);
   for(let side=-1;side<=1;side++){
    if(side!==0&&(low||reduce)&&side!==(s.tick%2?1:-1))continue;
    const seed=(s.seed+.187*(1+side))%1,edge=side!==0;
    const lateral=edge?side*(.37+(.94+.32*energy)*age+.30*energy)+(seed-.5)*(.13+.24*age):(seed-.5)*(.12+.48*age);
    const back=.27+.26*energy+.37*age+(seed-.5)*.23;
    const x=s.x+sin*back+cos*lateral,z=s.z+cos*back-sin*lateral;
    const width=edge?(.39+.48*energy+.77*age):(.41+.53*energy+.61*age);
    const length=edge?(.66+.67*energy+.68*age):(.63+.98*energy+.49*age);
    mat.makeRotationY(s.yaw+side*(.23+.28*age)+(seed-.5)*.44);
    mat.scale(sc.set(width,1,length));mat.setPosition(x,.041+(edge?.0015:.003),z);
    mesh.setMatrixAt(count,mat);
    attr.setXYZW(count,strength*(edge?.75:.91),seed,age,edge?1:0);
    count++;
   }
  }
  // Continuous near-stern pressure joins the individual emitted parcels.
  // It is current thrust only; all footprints behind it remain world anchors.
  // The longer front edge also stays visible from the unmodified low chase view.
  if(trail.engaged&&trail.tick===tick){
   const q=r.location,h=q.yaw,f=Math.min(1,r.v/17.3),u=Math.sin(h),v=Math.cos(h);
   for(let side=-1;side<=1;side++){
    const lateral=side*(.22+.28*f),trailing=.92+.10*f;
    mat.makeRotationY(h+side*.19);mat.scale(sc.set(side?.46+.23*f:.29+.38*f,1,1.02+.46*f));
    mat.setPosition(q.x+u*trailing+v*lateral,.047+(side?.0009:0),q.z+v*trailing-u*lateral);
    mesh.setMatrixAt(count,mat);
    attr.setXYZW(count,.41+.46*f,.28+.17*(1+side),.04,side?1:0);count++;
   }
  }
  mesh.count=count;mesh.visible=count>0;
  if(count){
   mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;
   attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true;
  }
 }
 function reset(){trail.reset();mesh.visible=false;mesh.count=0;lastTick=-2;}
 function debug(){
  const marks=[];
  for(let i=0;i<WAKE46.cap;i++){const s=trail.at(trail.tick,i);if(s)marks.push({...s});}
  return {count:mesh.count,tick:trail.tick,engaged:trail.engaged,emitted:trail.emitted,marks,origin:'world-space actual stern',witness:1};
 }
 return {draw,displayMesh:mesh,observe:r=>trail.observe(r),reset,debug};
}
