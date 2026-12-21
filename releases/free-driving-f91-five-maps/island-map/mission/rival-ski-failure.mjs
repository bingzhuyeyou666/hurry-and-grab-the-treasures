import * as T from 'three';

const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const SETTLE=.36, VAPOR_END=1.14, COUNT=7;

// Presentation only. Age comes from the authoritative hit tick, not RAF.
export function failureFrame({hp,age,reduced=false,terminal=false}={}){
 if(hp!==0||!Number.isFinite(age)||age<0)return {age:0,damage:0,lamp:1,vapor:false};
 return {age,damage:reduced||terminal?1:ease(age/SETTLE),
  lamp:reduced||terminal?0:1-ease(age/.13),vapor:!reduced&&!terminal&&age>0&&age<VAPOR_END};
}
export function skiSternOffset(x,y,z){
 // Recede one aft lip into the existing silhouette. The hand, rider, saddle,
 // cargo anchor, hull bottom and opposite aft edge do not participate.
 const w=ease((x-.03)/.34)*ease((z-1.235)/.465)*ease((y-.11)/.22);
 return [-.058*w,-.121*w,-.171*w];
}
export function sternVapor(i,age){
 const t=clamp((age-.035-i*.068)/.60),j=i/COUNT;
 return {offset:[-.158+j*.237+(i%2?1:-1)*t*.061,.025+t*(.075+j*.04),t*(.64+j*.16)],
  radius:.051+t*.133,alpha:.66*Math.sin(Math.PI*t)**1.26*(1-j*.27)*ease((VAPOR_END-age)/.22)};
}

const pointShader={
 vertexShader:`
 #include <fog_pars_vertex>
 attribute vec2 vaporStyle;
 uniform float screen;
 varying float fade;
 varying float phase;
 void main(){
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  float depth=max(.1,-mvPosition.z);
  fade=vaporStyle.y*(1.-smoothstep(12.,24.,depth));
  phase=vaporStyle.x;
  gl_PointSize=clamp(vaporStyle.x*screen/depth,1.,95.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }`,
 fragmentShader:`
 #include <fog_pars_fragment>
 varying float fade;
 varying float phase;
 void main(){
  vec2 q=(gl_PointCoord-.5)*vec2(.78,1.19);
  float off=sin((q.x+q.y)*24.+phase*26.)*sin(q.y*31.-q.x*12.)*.085;
  float a=fade*(1.-smoothstep(.07,.49,length(q)+off));
  if(a<.012)discard;
  gl_FragColor=vec4(mix(vec3(.42,.50,.51),vec3(.68,.72,.70),smoothstep(.08,.51,length(q))),a*.72);
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`
};
export function mountSkiFailure(ski,scene){
 const groups=[];
 ski.traverse(mesh=>{
  if(!mesh.isMesh||mesh.isSkinnedMesh||!mesh.geometry.attributes.position)return;
  const mat=mesh.material;
  const dark=(m)=>{
   // This authored material is observed only on the real stern lamp band.
   if(m?.name!=='blue trim'||!m.emissive)return m;
   const own=m.clone(); groups.push({own,base:m.color.clone(),emit:m.emissive.clone()});return own;
  };
  mesh.material=Array.isArray(mat)?mat.map(dark):dark(mat);
 });
 // Use the precise original named shell from the audited existing water-ski.glb.
 // Fail closed if future asset replacements remove the known mesh layout.
 const shells=[];
 const stern=ski.getObjectByName('AR_water-ski.batched shell')||ski.getObjectByName('AR_water-skibatched_shell');
 // GLTFLoader splits the authored material primitives, then attaches them here.
 (stern||ski).traverse(mesh=>{
  if(!mesh.isMesh||mesh.isSkinnedMesh||!mesh.geometry.attributes.position)return;
  if(!stern&&!mesh.name.startsWith('AR_water-ski'))return;
  const orig=mesh.geometry,a=orig.attributes.position;
  const changed=[];
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i),d=skiSternOffset(x,y,z);
   if(d[1]<-.000001)changed.push([i,x,y,z,...d]);
  }
  if(changed.length)shells.push({mesh,orig,changed,geo:null});
 });
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(COUNT*3),3);
 const style=new T.BufferAttribute(new Float32Array(COUNT*2),2);
 g.setAttribute('position',pos); g.setAttribute('vaporStyle',style);
 const material=new T.ShaderMaterial({...pointShader,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{screen:{value:720}}]),
  fog:true,transparent:true,depthWrite:false});
 const fog=new T.Points(g,material);
 fog.name='TargetSkiSternVapor';fog.visible=false;fog.frustumCulled=false;fog.renderOrder=210;scene.add(fog);
 const dark=new T.Color(0x293339),origin=new T.Vector3(),spawn=new T.Vector3(),aft=new T.Vector3(),side=new T.Vector3();
 let previous=0,previousLamp=1,session=null,state=null;
 function paint(key,f,height){
  const {damage,lamp,vapor,age}=f;
  if(previous!==damage){
   for(const s of shells){
    if(!damage){s.mesh.geometry=s.orig;continue}
    s.geo??=s.orig.clone();
    const a=s.geo.attributes.position;
    for(const [i,x,y,z,dx,dy,dz] of s.changed)a.setXYZ(i,x+dx*damage,y+dy*damage,z+dz*damage);
    a.needsUpdate=true;s.mesh.geometry=s.geo;
   }
   previous=damage;
  }
  if(previousLamp!==lamp){
   for(const {own,base,emit} of groups){
    own.color.copy(dark).lerp(base,lamp);
    own.emissive.copy(emit).multiplyScalar(lamp);
   }
   previousLamp=lamp;
  }
  fog.visible=!!key&&vapor&&ski.visible&&shells.length>0;
  if(session!==key){
   session=key;
   if(key){
    ski.updateWorldMatrix(true,false);
    origin.set(.135,.17,1.79).applyMatrix4(ski.matrixWorld);
    aft.set(0,0,1).transformDirection(ski.matrixWorld).setY(0).normalize();
    side.set(aft.z,0,-aft.x);
   }
  }
  if(fog.visible){
   material.uniforms.screen.value=height;
   for(let i=0;i<COUNT;i++){
    const {offset:[x,y,z],radius,alpha}=sternVapor(i,age);
    spawn.copy(origin).addScaledVector(side,x).addScaledVector(aft,z);
    spawn.y+=y;
    pos.setXYZ(i,spawn.x,spawn.y,spawn.z); style.setXY(i,radius,alpha);
   }
   pos.needsUpdate=style.needsUpdate=true;
  }
  state=key?{age,damage,lamp,vapor:fog.visible,origin:origin.toArray(),
   actualLamp:groups.length,changedVertices:shells.reduce((n,s)=>n+s.changed.length,0)}:null;
 }
 const reset=()=>{if(session)paint(null,failureFrame(),0)};
 return {paint,reset,debug:()=>state};
}
