void main(){
  vec3 eye=normalize(cameraPosition-vP);
  float dist=distance(cameraPosition,vP);
  vec2 q=vP.xz;float t=clock*.38;
  vec2 p=q*vec2(.32,1.24);
  float ripple=n(p+vec2(t*.22,-t*.86))+.44*n(q*vec2(2.42,4.04)+vec2(-t,t*.5));
  float swell=n(q*.073+vec2(t*.13,t*.2));
  vec3 N=normalize(vec3((swell-.45)*.17,1.,(ripple-.74)*.57));
  float fres=pow(clamp(1.-dot(N,eye),0.,1.),3.);
  vec3 c=mix(vec3(.016,.118,.154),vec3(.036,.354,.356),swell*.8+ripple*.12);
  c=mix(c,vec3(.51,.70,.74),fres*.76);
  float spec=pow(max(dot(normalize(light+eye),N),0.),86.);
  c+=vec3(1.,.72,.40)*spec*(.5+smoothstep(.63,.82,ripple)*1.6);
  c=portWaterContact(c,q,ripple,swell,fres,dist,eye,N);
  c=cinePlanarWater(c,vP,N,eye);
  c=mix(c,mix(vec3(.82,.67,.51),vec3(.65,.76,.81),mist),cineFogAmount(cameraPosition,vP,mix(.00395,.011,mist),34.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }
