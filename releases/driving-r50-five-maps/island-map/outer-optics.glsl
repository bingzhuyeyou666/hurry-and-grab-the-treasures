uniform mat4 gulfMirrorVP;
uniform sampler2D gulfMirror;
uniform float gulfMirrorValid,gulfMirrorWeight;
// The actual above-water dock, city and boat mesh geometry in a bounded
// oblique-clipped render pass. Transparent texels fall back to the R27 sky.
vec4 sceneGlint(vec3 world,vec2 slope,float ripple,float reach){
 if(gulfMirrorValid<.5||reach>115.)return vec4(0.);
 vec4 t=gulfMirrorVP*vec4(world.x,-.045,world.z,1.);
 if(t.w<=0.)return vec4(0.);
 vec2 j=t.xy/t.w*.5+.5;
 vec2 local=(slope*vec2(-.074,.054)+vec2(ripple-.5,(.5-ripple)*.7)*.0031)*(1.-smoothstep(35.,119.,reach));
 j+=local;
 vec2 ed=min(j,1.-j);
 if(min(ed.x,ed.y)<=0.)return vec4(0.);
 vec4 o=texture2D(gulfMirror,j);
 // Render-target edge return and angular roughness keep the reflected streaks
 // attached to the crest rather than making a flat mirror plane.
 float alpha=o.a*smoothstep(.008,.038,min(ed.x,ed.y))*(1.-smoothstep(68.,115.,reach));
 return vec4(o.rgb/max(.17,o.a),alpha*gulfMirrorWeight);
}
// Ray changes direction at the water surface. The first hit is against the same
// terrain heightfield used to generate the primary shore. No game input.
vec4 bedTransmission(vec3 pos,vec3 normal,vec3 eye,float d,float reach){
 if(d>2.2||d<.021||reach>86.)return vec4(0.);
 vec3 rt=refract(-eye,normal,1./1.333);
 float bits=max(.12,-rt.y);
 float farHit=min(4.9,max(.35,(d+abs(pos.y))*.98/bits+.47));
 float a=0.,b=farHit;float sa=gulfDepth(pos.xz)+pos.y;
 float pHit=0.;
 for(int i=1;i<=8;i++){
  float t=farHit*float(i)/8.;
  vec3 o=pos+t*rt;
  if(gulfDepth(o.xz)+o.y<=0.){b=t;pHit=1.;break;}
  a=t;
 }
 if(pHit<.5||sa<=0.)return vec4(0.);
 for(int i=0;i<2;i++){
  float t=(a+b)*.5;vec3 o=pos+t*rt;
  if(gulfDepth(o.xz)+o.y>0.)a=t;else b=t;
 }
 vec2 q=(pos+b*rt).xz;
 vec3 loss=exp(-b*vec3(1.38,.63,.43));
 float blade=n(q*vec2(4.1,5.1)),vein=n(q*1.28),stone=n(q*6.9);
 float pools=smoothstep(.16,.78,vein),sand=smoothstep(.27,.72,blade);
 vec3 sediment=mix(vec3(.19,.25,.25),vec3(.72,.65,.46),sand*.32+pools*.65);
 sediment=mix(sediment,vec3(.19,.28,.24),smoothstep(.71,.93,stone)*.39);
 float ray=n((q+normal.xz*.79)*vec2(7.2,8.1));
 sediment*=.80+.27*smoothstep(.56,.89,ray); 
 vec3 water=vec3(.037,.268,.307);
 return vec4(water*(1.-loss)+sediment*loss,(1.-smoothstep(1.1,2.2,d))*(1.-smoothstep(40.,86.,reach)));
}
float portBoundary(vec2 q,vec2 c,vec2 v){vec2 k=abs(q-c)-v;return length(max(vec2(0.),k))+min(0.,max(k.x,k.y));}
float quayFoam(vec2 q,float h,float clock,float reach,float mapDepth,float swirl){
 if(reach>49.||q.x<739.||q.x>763.||q.y<420.||q.y>446.||mapDepth<.015)return 0.;
 float d=portBoundary(q,vec2(751.,426.),vec2(9.5,6.5));
 d=min(d,portBoundary(q,vec2(749.,434.25),vec2(1.15,1.65)));
 d=min(d,portBoundary(q,vec2(754.,434.25),vec2(1.15,1.65)));
 if(d<-.04||d>1.05)return 0.;
 float segments=n(q*vec2(1.82,1.63));
 float t=fract(clock*.84+.31*segments+.15*n(q*.44));
 float crushing=1.-smoothstep(.23,.53,t);
 float shock=.055+.55*t*t+.26*h;
 float lip=(1.-smoothstep(.006,.105,abs(d-shock)))*crushing;
 float sediment=(1.-smoothstep(.11,.89,d))*smoothstep(.19,.39,t)*(1.-smoothstep(.67,.98,t));
 float porous=smoothstep(.50,.79,swirl*.53+.47*n(q*vec2(21.3,17.2)-vec2(clock*1.1,clock*.5)));
 float extent=(1.-smoothstep(21.,49.,reach));
 return (lip*(.4+.42*segments)+sediment*.23)*porous*extent;
}
