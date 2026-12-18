void main(){
 vec3 d=normalize(vP);float y=max(0.,d.y),dotL=max(0.,dot(d,light));
 vec3 c=lagoonSkyColor(d);
 vec2 mesh=d.xz/(.11+y);
 float cl=fb(mesh*1.21+vec2(clock*.006,.49));
 float a=smoothstep(.45,.68,cl)*smoothstep(.03,.32,y);
 c=mix(c,vec3(.99,.99,.96),.77*a);
 c+=vec3(.37,.34,.23)*pow(dotL,23.)+vec3(2.,1.71,1.20)*smoothstep(.99877,.99981,dotL);
 c=mix(c,vec3(.72,.81,.79),mist*.72);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}
