void main(){
  vec3 d=normalize(vP);float h=max(d.y,.0);float dt=dot(light,d);
  vec3 c=mix(vec3(1.,.74,.52),vec3(.49,.69,.78),smoothstep(0.,.23,h));
  c=mix(c, vec3(.09,.3,.54), smoothstep(.15,.75,h));
  vec2 p=d.xz/(h+.025)*.8;
  float cloud=fb(vec2(.72,2.4)*p+vec2(clock*.004,.23));
  c=mix(c,mix(vec3(.99,.76,.62),vec3(.96,.92,.85),smoothstep(.04,.3,h)),.78*smoothstep(.44,.71,cloud)*smoothstep(.0,.12,h));
  c+=vec3(.84,.47,.22)*pow(max(dt,0.),18.)+vec3(1.,.73,.45)*pow(max(dt,0.),220.);
  c=mix(c,vec3(2.,1.9,1.5),smoothstep(.99932,.99957,dt));
  c=mix(c,vec3(.65,.76,.81),mist*.77);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }
