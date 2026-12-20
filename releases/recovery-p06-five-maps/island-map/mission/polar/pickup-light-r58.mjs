import * as T from 'three';

// Measured 70 vertices per side in the original pickup-v04 'cyan guide lamps'
// primitive. Vehicle geometry, treatment and driving transforms are unchanged.
export const lampCenters58=Object.freeze([
 Object.freeze([-.753986,1.107214,-2.643829]),
 Object.freeze([ .753986,1.107214,-2.643829])
]);
export const lampsEnabled58=(phase,view)=>phase==='land'&&view!=='ready'&&view!=='won'&&view!=='lost';
export function makePickupFrame58(){
 return {emit:[new T.Vector3(),new T.Vector3()],dirs:[new T.Vector3(),new T.Vector3()],active:false};
}
export function posePickupLamps58(store,group,phase,view){
 store.active=lampsEnabled58(phase,view);
 if(!store.active)return store;
 group.updateMatrixWorld(true);
 for(let i=0;i<2;i++){
  const emit=store.emit[i].fromArray(lampCenters58[i]).applyMatrix4(group.matrixWorld);
  const side=i===0?-1:1;
  store.dirs[i].set(.032*side,-.075,-1).normalize().transformDirection(group.matrixWorld);
 }
 return store;
}
export function makeRoadReceiver58(){
 const beam={value:0},p0={value:new T.Vector3()},p1={value:new T.Vector3()},a0={value:new T.Vector3()},a1={value:new T.Vector3()};
 const patch=material=>{
  material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{pickupLampActive58:beam,pickupP058:p0,pickupP158:p1,pickupA058:a0,pickupA158:a1});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 pickupRoadWorld58;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 receiver58=vec4(position,1.);
    #ifdef USE_INSTANCING
     receiver58=instanceMatrix*receiver58;
    #endif
    pickupRoadWorld58=(modelMatrix*receiver58).xyz;
    `);
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 pickupRoadWorld58;
    uniform float pickupLampActive58;
    uniform vec3 pickupP058,pickupP158,pickupA058,pickupA158;
    float localLamp58(vec3 source,vec3 forward,vec3 normalView) {
     vec3 ray=pickupRoadWorld58-source;
     float d2=dot(ray,ray);
     if(d2>702.25||d2<.24)return 0.;
     vec3 unit=ray*inversesqrt(d2);
     float reach=1.-smoothstep(162.,702.25,d2);
     // The cut-off and softer outer cone follow the original body motion.
     float az=dot(unit,forward);
     float cone=smoothstep(.835,.965,az);
     float inc=max(0.,dot(normalView,-normalize((viewMatrix*vec4(unit,0.)).xyz)));
     return reach*cone*inc*36./(3.0+.23*d2);
    }
   `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    if(pickupLampActive58>.5){
     float beamLight58=localLamp58(pickupP058,pickupA058,normal)+localLamp58(pickupP158,pickupA158,normal);
     reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.64,.84,.99)*min(beamLight58,1.18);
    }
   `);
  };
  material.customProgramCacheKey=()=> 'r58 polarized roadway original dual lamp receivers';
  return material;
 };
 const update=x=>{
  beam.value=x?.active?1:0;
  if(beam.value){
   p0.value.copy(x.emit[0]);p1.value.copy(x.emit[1]);a0.value.copy(x.dirs[0]);a1.value.copy(x.dirs[1]);
  }
 };
 return {patch,update};
}
