import * as T from 'three'
const SPACING=.082,LIFE=1.52,MAX=24;
export class ReefWakeHistory{
 constructor(){this.records=Array.from({length:MAX},()=>({t:-Infinity,x:0,z:0,yaw:0,speed:0}));this.cursor=0;this.last=-Infinity;this.next=0;this.anchor={t:0,x:0,z:0,yaw:0,speed:0};}
 clear(){
  for(const slot of this.records)slot.t=-Infinity;
  this.cursor=0;this.last=-Infinity;this.next=0;
 }
 advance(x,z,yaw,speed,t,enabled){
  if(!enabled||!Number.isFinite(t)||t<=0){if(this.last!==-Infinity)this.clear();return}
  const a=this.anchor,dt=t-this.last;
  if(Math.abs(dt)<1e-7)return; // a paused camera does not manufacture more foam
  const joined=dt>0&&dt<=.25&&Math.hypot(x-a.x,z-a.z)<3.08;
  if(dt<0||(!joined&&Number.isFinite(this.last)))this.clear();
  if(!joined)this.next=t;
  // Don't bridge a grounding, reset, or a camera/game clock jump with fake foam.
  if(speed<1.25){this.next=t+SPACING;}
  else if(joined){
   const dy=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw));
   for(;this.next<=t+1e-6;this.next+=SPACING){
    const k=Math.max(0,Math.min(1,(this.next-a.t)/dt)),s=this.records[this.cursor];
    s.t=this.next;s.x=a.x+(x-a.x)*k;s.z=a.z+(z-a.z)*k;s.yaw=a.yaw+dy*k;s.speed=a.speed+(speed-a.speed)*k;
    this.cursor=(this.cursor+1)%MAX;
   }
  }
  a.t=t;a.x=x;a.z=z;a.yaw=yaw;a.speed=speed;this.last=t;
 }
}
const vert=`
attribute vec3 plume;
varying vec2 vUV;
varying vec3 vPlume;
varying float vDepth;
void main(){
 vUV=uv;vPlume=plume;
 vec4 cameraV=modelViewMatrix*instanceMatrix*vec4(position,1.);
 vDepth=-cameraV.z;gl_Position=projectionMatrix*cameraV;
}`;
const frag=`
varying vec2 vUV;
varying vec3 vPlume;
varying float vDepth;
uniform float haze;
float foamNoise(vec2 p){return fract(sin(dot(p,vec2(14.13,68.98)))*14913.97);}
void main(){
 vec2 d=vUV*2.-1.;
 float jig=.135*sin(d.y*6.5+vPlume.y*6.)+.083*cos(d.y*10.-vPlume.y*2.);
 float edge=1.-smoothstep(.25,1.,length(vec2(d.x+jig,d.y*.97)));
 float pore=foamNoise(floor(vUV*vec2(24.,34.)+vPlume.y*23.));
 float bubbles=.23+.77*smoothstep(.24,.72,.65*pore+.35*cos(d.y*17.+d.x*12.+vPlume.y*8.));
 float flecks=edge*bubbles*(.65+.35*cos(d.y*3.5-vPlume.y*5.));
 vec3 foam=mix(vec3(.66,.82,.79),vec3(.89,.93,.87),pore);
 float alpha=flecks*vPlume.x*(1.-smoothstep(45.,160.,vDepth))*(1.-haze*.34);
 gl_FragColor=vec4(foam,alpha);
 #include <colorspace_fragment>
}`;
export function reefWake(scene){
 const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),slots=MAX*3,plumes=new T.InstancedBufferAttribute(new Float32Array(slots*3),3).setUsage(T.DynamicDrawUsage),haze={value:0},
  m=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{haze},transparent:true,depthWrite:false,toneMapped:false});
 g.setAttribute('plume',plumes);
 const mesh=new T.InstancedMesh(g,m,slots),history=new ReefWakeHistory(),matrix=new T.Matrix4(),scale=new T.Vector3();
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
 const draw=(p,race,t,mist,quality)=>{
  const on=race.stage==='sea',low=quality==='low';
  history.advance(p.x,p.z,race.location.yaw,race.v,t,on);
  haze.value=+mist;
  let i=0;
  if(on)for(let j=0;j<MAX;j++){
   const sample=history.records[j],age=(t-sample.t)/LIFE;
   if(age<-.000001||age>=1||sample.speed<1.05)continue;
   const k=Math.max(0,age),speed=Math.min(1,sample.speed/8.5),fade=(1-k)*(1-k)*(.11+.40*speed);
   const seed=((j*17.731+sample.t*2.17)%1+1)%1,yaw=sample.yaw,ca=Math.cos(yaw),sa=Math.sin(yaw);
   for(const l of (low?[0,j%2?1:-1]:[0,1,-1])){
    const sign=Math.sign(l),spread=(.12+1.07*k)*speed;
    const lateral=sign*spread+(seed-.5)*(.14+.38*k);
    const back=.88+.43*k+(seed-.5)*.6;
    matrix.makeRotationY(yaw+l*.16+(seed-.5)*.45);
    scale.set(l===0?(.34+.72*k):(.24+.70*k),1,(.86+.82*k+1.06*speed));
    matrix.scale(scale);
    matrix.setPosition(sample.x+back*sa+lateral*ca,.032+(l===0?.001:.002),sample.z+back*ca-lateral*sa);
    mesh.setMatrixAt(i,matrix);plumes.setXYZ(i,fade*(l===0?.730:.48),seed,k);i++;
   }
  }
  mesh.count=i;mesh.visible=i>0;
  if(i){mesh.instanceMatrix.needsUpdate=true;plumes.needsUpdate=true}
 }
 return Object.assign(draw,{displayMesh:mesh});
}
