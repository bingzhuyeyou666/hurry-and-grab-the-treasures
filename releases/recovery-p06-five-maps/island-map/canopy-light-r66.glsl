float canopyZone66(vec3 p,float dist,float leaf){
  float x=smoothstep(334.,350.,p.x)*(1.-smoothstep(447.,466.,p.x));
  float z=smoothstep(200.,220.,p.z)*(1.-smoothstep(268.,287.,p.z));
  return x*z*step(.041,leaf)*(1.-smoothstep(43.,96.,dist));
}
vec3 shadeCanopy66(vec3 pigment,vec3 detail,vec4 crown,vec3 viewRay,vec3 sunDir,float shadow){
  vec3 n=normalize(crown.xyz+vec3(.00008,.00003,.000017));
  if(dot(n,detail)<-.88)detail=-detail;
  vec3 f=normalize(mix(n,detail,.33)+vec3(.00004,.00005,.00006));
  float thickness=crown.w, thin=1.-smoothstep(.24,.73,thickness);
  float vSun=clamp(dot(viewRay,sunDir),0.,1.);
  float ridge=smoothstep(-.29,.79,dot(f,sunDir));
  float diffuseSky=.25+.75*smoothstep(-.49,.87,n.y);
  float visible=1.-shadow*.89;
  float transmit=thin*(.29+.71*vSun*vSun*vSun)*smoothstep(.05,.72,-dot(f,sunDir));
  vec3 scattered=vec3(.48,.75,.98)*(.39+diffuseSky*.76)*(1.-thickness*.37);
  vec3 bounced=vec3(.27,.36,.15)*(.44+.60*diffuseSky)*(1.-thickness*.47);
  vec3 key=vec3(1.22,1.09,.60)*ridge*visible*(.86-.42*thickness);
  vec3 edge=vec3(1.23,1.02,.41)*transmit*visible*.84;
  vec3 linear=pigment*pigment*(scattered+bounced+key+edge);
  return sqrt(max(linear,vec3(0.)));
}
