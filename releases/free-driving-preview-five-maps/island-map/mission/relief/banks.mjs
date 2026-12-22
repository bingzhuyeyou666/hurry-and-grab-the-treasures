import * as T from 'three';

export const BANKS=Object.freeze({
 // Centers are world X/Y/Z, not camera sprites. Roofs of the fog stay well
 // outside the usual road/driving eye line and no bank rolls across the runway.
 islands:[
  {c:[362,12.2,221],r:[39,7.0,16],a:.171,col:[.70,.81,.86]},
  {c:[423,12.9,277],r:[31,7.1,14],a:.180,col:[.67,.79,.84]},
  {c:[476,17.9,220],r:[29,9.1,12],a:.135,col:[.71,.81,.88]},
  {c:[335,20.6,278],r:[30,6.2,12],a:.112,col:[.70,.82,.87]}
 ],
 // Night mist is only on the coast and only visible across the water.
 // Air frames, the amphibious handoff, scanned/decoy lights and time-critical
 // sea phases do not get a new fog layer.
 polar:[
  {c:[-74,5.3,-254],r:[23,3.8,49],a:.109,col:[.23,.40,.51]},
  {c:[92,6.0,-316],r:[23,3.6,37],a:.117,col:[.24,.43,.56]},
  {c:[-84,7.8,-348],r:[14,4.5,46],a:.095,col:[.25,.43,.57]}
 ]
});
const vertex=`varying vec3 w;varying vec2 uvBank;
void main(){uvBank=uv;vec4 world=modelMatrix*vec4(position,1.);w=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`;
const frag=`uniform vec3 tint;uniform float time,alpha,seed,minRange;
varying vec3 w;varying vec2 uvBank;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 x){
 vec3 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(p),h(p+vec3(1,0,0)),f.x),mix(h(p+vec3(0,1,0)),h(p+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(p+vec3(0,0,1)),h(p+vec3(1,0,1)),f.x),mix(h(p+vec3(0,1,1)),h(p+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
 float edge=1.-smoothstep(.31,1.,length((uvBank-.5)*2.));
 float distanceToEye=distance(w,cameraPosition);
 float range=smoothstep(minRange,minRange+12.,distanceToEye)*(1.-smoothstep(250.,430.,distanceToEye));
 vec3 q=w*vec3(.078,.22,.109)+vec3(time*.103,seed,-time*.064);
 float body=noise(q)*.65+noise(q*2.1+vec3(5.2,1.3,4.2))*.35;
 float a=alpha*edge*range*smoothstep(.234,.76,body);
 if(a<.003)discard;gl_FragColor=vec4(tint,a);
}`;
const ease=t=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)};
// Stratified world-space samples are depth-tested against opaque rocks, ground,
// and hulls already in the framebuffer. This ports occlusion/placement rather
// than changing R21 custom water/sky color or introducing a full-screen pass.
export function banks(scene,key){
 const root=new T.Group();root.name='World-bounded local atmosphere '+key;root.visible=false;scene.add(root);
 const plane=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),stacks=[];
 const maxLayers=6;
 for(const [j,b] of BANKS[key].entries()){
  const slabs=[];
  for(let i=0;i<maxLayers;i++){
   const t=(i+.5)/maxLayers*2-1;
   const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,transparent:true,
    depthTest:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,
    uniforms:{tint:{value:new T.Vector3(...b.col)},time:{value:0},alpha:{value:0},seed:{value:j*1.21},minRange:{value:key==='islands'?9:24}}});
   const m=new T.Mesh(plane,material);m.position.set(b.c[0]+t*b.r[0]*.117,b.c[1]+t*b.r[1],b.c[2]-t*b.r[2]*.14);
   m.scale.set(b.r[0],1,b.r[2]);m.renderOrder=-8;m.rotation.y=j*.075-.10;root.add(m);slabs.push([m,b.a]);
  }
  stacks.push({bank:b,slabs});
 }
 let last={visible:0,strata:0};const tmp=new T.Vector3();
 function update(camera,{enabled=false,quality='standard',reduce=false,clock=0,intensity=1}={}){
  const used=quality==='low'?3:6;let count=0,live=0;
  for(const {bank:b,slabs} of stacks){
   const d=camera.position.distanceTo(tmp.fromArray(b.c));
   const x=enabled?(1-ease((d-235)/195))*intensity:0;
   if(x>.018)count++;
   for(const [i,[m,amount]] of slabs.entries()){
    m.visible=x>.018&&(used===6||i%2===0);if(!m.visible)continue;
    const u=m.material.uniforms;u.alpha.value=x*amount*(used===3?.34:.18);u.time.value=reduce?0:clock;live++;
   }
  }
  root.visible=live>0;last={visible:count,strata:live};return last;
 }
 return {root,update,snapshot:()=>({...last})};
}
