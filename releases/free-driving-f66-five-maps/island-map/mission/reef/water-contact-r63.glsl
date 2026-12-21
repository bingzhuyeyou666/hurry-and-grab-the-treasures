uniform sampler2D markerContacts63;
uniform vec4 markerGrid63; // world xy origin, 1/cell, 2*packing extent
uniform vec2 markerPixels63;
uniform vec4 lighthouse63[3]; // x, s, authored base radius, brick sill elevation
uniform float lagoonContactsActive63;
vec4 reefMark63(vec2 q){
 vec2 g=(q-markerGrid63.xy)*markerGrid63.z;
 if(any(lessThan(g,vec2(0.)))||any(greaterThanEqual(g,markerPixels63)))return vec4(0.);
 vec2 c=floor(g)+.5;
 vec4 mark=texture2D(markerContacts63,c/markerPixels63);
 if(mark.a<.1)return vec4(0.);
 return vec4((g-c)/markerGrid63.z-(mark.rg-.5)*markerGrid63.w,mark.b*.5,mark.a);
}
float castPillar63(vec2 q,vec3 lightDir){
 vec2 front=normalize(vec2(-lightDir.x,lightDir.z));
 float elevation=lightDir.y/max(.001,length(lightDir.xz));
 float shadow=0.;
 for(int j=0;j<3;j++){
  vec4 beacon=lighthouse63[j];
  if(beacon.w>.34)continue;
  vec2 d=q-beacon.xy;
  float along=dot(d,front),cross=abs(dot(d,vec2(front.y,-front.x))),rise=along*elevation-beacon.w;
  if(along>-.99*beacon.z&&rise<13.42&&cross<beacon.z*2.17){
   // Integrate the stepped tower silhouette into a soft sun-facing envelope:
   // there are no hard changes at the old 2.05-unit cylinder joins.
   float shaft=.76-.073*clamp((rise-1.12)/2.05,0.,4.);
   float pier=1.-smoothstep(.62,1.76,rise);
   float lantern=smoothstep(10.51,11.86,rise)*(1.-smoothstep(11.98,13.11,rise));
   float radius=(mix(shaft,1.23,pier)+.21*lantern)*beacon.z;
   float penumbra=.18+max(0.,rise)*.042;
   float shade=(1.-smoothstep(max(.09,radius-penumbra),radius+penumbra,cross))*
    smoothstep(-beacon.z*.88,.15,along)*(1.-smoothstep(11.96,13.37,rise));
   shadow=max(shadow,shade);
  }
 }
 return shadow;
}
float cylinderGlance63(vec2 d,float radius,float high,vec3 bounce){
 vec2 b=vec2(bounce.x,-bounce.z);
 float speed=dot(b,b),B=dot(d,b),C=dot(d,d)-radius*radius;
 if(C<.0||B>=0.||speed<.001)return 0.;
 float sep=sqrt(max(.0,dot(d,d)-B*B/speed));
 // Average the finite solid's visible edge rather than projecting a hard duplicate.
 float width=radius*.36+.05;
 float limit=1.-smoothstep(radius-width,radius+width,sep);
 if(limit<.002)return 0.;
 float dis=max(.0,B*B-speed*C);
 float at=(-B-sqrt(dis))/speed;
 if(at<=0.||at>5.)return 0.;
 float y=at*bounce.y;
 return limit*smoothstep(.006,.085,y)*(1.-smoothstep(high*.27,high*.98,y))*(1.-smoothstep(2.4,4.9,at));
}
float foundationShade63(vec2 q,vec3 bounce){
 float v=0.;
 for(int j=0;j<3;j++){
  vec4 m=lighthouse63[j];
  if(m.w>.34)continue;
  vec2 d=q-m.xy;float h=length(d);
  if(h>m.z*1.25+5.)continue;
  float join=1.-smoothstep(m.z*1.17,m.z*1.26+.83,h);
  float near=cylinderGlance63(d,m.z*1.23,max(.52,m.w+1.13),bounce);
  v=max(v,.27*join+.25*near);
 }
 return v;
}
