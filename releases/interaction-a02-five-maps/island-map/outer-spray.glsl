varying vec4 vInk;
varying vec3 wp;
uniform vec3 haze,light,sunc;
uniform float mist,evening,snow;
float ringHash(vec2 p) {
 vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
void main(){
 float k=vInk.y;
 vec3 eye=normalize(cameraPosition-wp);
 float day=clamp(.45+.55*dot(eye,light),0.,1.);
 vec3 spray=mix(vec3(.49,.67,.71),vec3(.96,.98,.94),day*.42+.35);
 if(k>.8&&k<1.7){
  vec2 q=vInk.zw;
  float g=ringHash(floor(q*vec2(12.,36.)+vec2(k*61.,k*19.)));
  float ink=smoothstep(.14,.69,g);
  float stripe=.66+.34*sin(q.y*30.+q.x*15.+k*32.);
  spray*=.94+.066*stripe;
  float cut=.58+.42*ink;
  float a=vInk.x*cut*(.69+.31*stripe);
  float dist=length(cameraPosition-wp);
  if(a<.018)discard;
  spray=mix(spray,haze,smoothstep(3.,23.,dist)*mist*.62);
  gl_FragColor=vec4(spray,a*(1.-.26*mist));return;
 }
 if(k>1.9)spray=mix(vec3(.67,.79,.77),spray,.55);
 spray=mix(spray,mix(sunc,vec3(.97,.88,.73),.68),evening*.31);
 float a=vInk.x*(1.-.24*mist);
 if(a<.018)discard;
 gl_FragColor=vec4(spray,a);
}
