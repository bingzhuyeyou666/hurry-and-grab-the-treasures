uniform float gulfTime;
varying vec3 swell;
void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 float range=length(p.xz-cameraPosition.xz);
 float depth=gulfDepth(p.xz);
 swell=gulfWave(p.xz,gulfTime,depth)*(1.-smoothstep(33.,56.,range));
 p.y+=swell.x;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
