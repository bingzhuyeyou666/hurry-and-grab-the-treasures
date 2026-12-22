uniform highp sampler3D coastalDensity61;
uniform vec3 coastalMin61,coastalMax61;
uniform float coastalGain61,coastalFine61;
uniform int coastalBricks61;
uniform vec3 coastalBrickLo61[12],coastalBrickHi61[12];
float r61Density(vec3 q){
 return texture(coastalDensity61,(q-coastalMin61)/(coastalMax61-coastalMin61)).r;
}
vec3 r61SrgbToLinear(vec3 v){return pow(clamp(v,0.,1.),vec3(2.2));}
vec3 coastCloud61(vec3 original,vec3 viewDir,float surfaceDist){
 if(coastalGain61<.001||surfaceDist<90.||rain>.5||snow>.5)return original;
 vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),viewDir))/max(abs(viewDir),vec3(.000035));
 vec3 a=(coastalMin61-cameraPosition)*inv,b=(coastalMax61-cameraPosition)*inv;
 vec3 nearP=min(a,b),farP=max(a,b);
 float first=max(74.,max(nearP.x,max(nearP.y,nearP.z)));
 float last=min(surfaceDist,min(farP.x,min(farP.y,farP.z)));
 if(last<=first)return original;
 // Skip rays that never see an occupied part of this real density
 // field, even if they pass through the much larger placement box.
 vec2 seen=vec2(1e6,-1.);
 for(int j=0;j<coastalBricks61;j++){
  vec3 u=(coastalBrickLo61[j]-cameraPosition)*inv,w=(coastalBrickHi61[j]-cameraPosition)*inv;
  vec3 lo=min(u,w),hi=max(u,w);
  float enter=max(first,max(lo.x,max(lo.y,lo.z)));
  float exit=min(last,min(hi.x,min(hi.y,hi.z)));
  if(exit>enter){seen.x=min(seen.x,enter);seen.y=max(seen.y,exit);}
 }
 if(seen.y<=seen.x)return original;
 first=seen.x;last=seen.y;
 int count=int(clamp(ceil((last-first)/mix(28.,18.,coastalFine61)),4.,mix(21.,38.,coastalFine61)));
 float ds=(last-first)/float(count);
 float T=1.;
 vec3 accum=vec3(0.);
 vec3 baseLight=mix(vec3(.423,.525,.665),vec3(.445,.492,.62),evening);
 vec3 sunLight=mix(vec3(.974,.984,1.),vec3(1.,.814,.633),evening*.86);
 for(int i=0;i<count;i++){
  if(T<.043)break;
  float at=first+(float(i)+.5)*ds;
  vec3 q=cameraPosition+at*viewDir;
  float local=r61Density(q);
  if(local<.009)continue;
  float inner=r61Density(q+light*16.);
  float along=r61Density(q+light*45.);
  float altitude=smoothstep(36.,138.,q.y);
  float rim=max(0.,local-inner);
  float lightHere=clamp(exp(-inner*1.27-along*.91-local*.74)*.88+altitude*.24+rim*.52,.06,1.);
  vec3 albedo=mix(baseLight,sunLight,lightHere);
  albedo=mix(albedo,airColor(viewDir,q.y),.32*smoothstep(250.,1300.,at)+.29*mist);
  float density=local*ds*.0225*coastalGain61*(1.-.30*mist);
  density*=smoothstep(77.,122.,at);
  float transmission=exp(-density);
  accum+=T*(1.-transmission)*r61SrgbToLinear(albedo);
  T*=transmission;
 }
 if(T>.9997)return original;
 return pow(max(vec3(0.),T*r61SrgbToLinear(original)+accum),vec3(.45454545));
}
