attribute vec4 canopyExposure66;
varying vec4 directionCanopy66;
void assignCanopy66(){
 directionCanopy66=vec4(0.);
 #ifdef USE_INSTANCING
 if(canopyExposure66.a>.041){
   mat3 world=mat3(instanceMatrix);
   vec3 gain=vec3(dot(world[0],world[0]),dot(world[1],world[1]),dot(world[2],world[2]));
   vec3 normal=normalize(world*((canopyExposure66.xyz*2.-1.)/max(gain,vec3(.000001))));
   directionCanopy66=vec4(normal,canopyExposure66.a);
 }
 #endif
}
