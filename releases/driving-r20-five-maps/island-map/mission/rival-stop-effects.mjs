import * as T from 'three';
import {SMOKE_AGE,CHIPS_AGE,emberlessChip,hazePuff} from './rival-stop.mjs';
import {bindRivalPickupArt} from './rival-pickup-art.mjs';

const node=new T.Object3D();
const SOFT=8, SMALL=5;
function points(){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(SOFT*3),3));
 g.setAttribute('meta',new T.BufferAttribute(new Float32Array(SOFT*2),2));
 return new T.Points(g,new T.ShaderMaterial({
  uniforms:{screen:{value:480},end:{value:1}},transparent:true,depthWrite:false,
  vertexShader:`attribute vec2 meta; uniform float screen; varying float fade; varying vec2 shape;
  void main(){vec4 v=modelViewMatrix*vec4(position,1.); float depth=max(.1,-v.z);
  fade=meta.y*(1.-smoothstep(18.0,42.0,depth));
  shape=vec2(.11+meta.x,.3+meta.x*.3);
  gl_PointSize=clamp(meta.x*screen*.394/depth,2.,80.);
  gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform float end; varying float fade; varying vec2 shape;
  void main(){vec2 p=gl_PointCoord-.5;float q=length(p*vec2(1.,.85));
  float outside=1.-smoothstep(.12,.51,q+.043*sin(p.x*28.0+shape.x*17.0)*sin(p.y*14.0));
  float alpha=outside*fade*end*.74;
  if(alpha<.007) discard;
  gl_FragColor=vec4(mix(vec3(.35,.40,.42),vec3(.63,.66,.64),min(1.,shape.x*.77+q*.54)),alpha);}`,
 }));
}
export function mountRivalStop(vehicle){
 const art=bindRivalPickupArt(vehicle);art.prepare();
 const haze=points(),chips=new T.InstancedMesh(new T.TetrahedronGeometry(.067,0),
  new T.MeshStandardMaterial({color:0xabb0a9,roughness:.88,metalness:.11}),SMALL);
 haze.name='RivalPickupSmallHaze';chips.name='RivalPickupAbstractWearFlecks';
 haze.frustumCulled=chips.frustumCulled=false;haze.visible=chips.visible=false;haze.renderOrder=2;
 vehicle.add(haze,chips);
 const p=haze.geometry.attributes.position,m=haze.geometry.attributes.meta;
 let state={state:'none',dent:0,smoke:false,chips:false};
 return {
  paint(visual,height){
   const {state:phase,age,smoke,chips:flake,reduced}=visual;
   const u=Math.min(1,age/.42),dent=phase==='stopped'?(reduced?1:u*u*(3-2*u)):0;
   art.set(dent);
   haze.visible=smoke&&vehicle.visible;chips.visible=flake&&vehicle.visible;
   if(haze.visible){
    haze.material.uniforms.screen.value=height;
    haze.material.uniforms.end.value=Math.min(1,Math.max(0,(SMOKE_AGE-age)/.41));
    for(let i=0;i<SOFT;i++){
     const {x,y,z,radius,fade}=hazePuff(i,age);p.setXYZ(i,x,y,z);m.setXY(i,radius,fade);
    }
    p.needsUpdate=m.needsUpdate=true;
   }
   if(chips.visible){
    const t=age/CHIPS_AGE;
    for(let i=0;i<SMALL;i++){
     const a=emberlessChip(i,t);
     node.position.set(a.x,a.y,a.z);node.rotation.set(a.roll,.5*i,.3);
     node.scale.setScalar(Math.max(0,(1-t)*Math.sin(t*Math.PI)*.7));node.updateMatrix();chips.setMatrixAt(i,node.matrix);
    }
    chips.instanceMatrix.needsUpdate=true;
   }
   state={...visual,dent,smoke:haze.visible,chips:chips.visible,art:art.stats?.()??null,localDraws:Number(haze.visible)+Number(chips.visible)};
  },
  debug:()=>state,
 };
}
