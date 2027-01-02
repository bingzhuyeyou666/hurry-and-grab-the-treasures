varying vec3 wp;varying float baseY,type;
uniform float mist,rain,evening,sandFine,shoreGrainReady;
uniform sampler2D shoreGrain,coastSand,coastNormal;
uniform float coastDressing;
uniform vec4 coastContact[3];
uniform vec3 light,sunc,horizon,haze,zen;
float saltHash(vec2 p){p=fract(p*vec2(.1031,.1973));p+=dot(p,p.yx+32.17);return fract((p.x+p.y)*p.x);}
float saltNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(saltHash(i),saltHash(i+vec2(1,0)),f.x),mix(saltHash(i+vec2(0,1)),saltHash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 q=wp.xz,d=q-vec2(921.,515.);
 vec3 nr=normalize(cross(dFdx(wp),dFdy(wp)));
 if(nr.y<0.)nr=-nr;
 float dist=length(wp-cameraPosition);
 float cineNear=1.-smoothstep(18.,85.,dist);vec4 cineSand=cinePacked(wp,nr,1.55);
 nr=cinePackedNormal(wp,nr,1.55,.20*cineNear);
 float moist=1.-smoothstep(.13,.60,baseY);
 float drift=saltNoise(vec2(q.x*.23+q.y*.11,q.y*.42));
 float mid=saltNoise(q*.46+vec2(drift*1.3,d.y*.17));
 float freckles=saltNoise(q*2.07);
 float fine=sandFine>.5?mix(saltNoise(q*vec2(11.87,14.22)),.5,smoothstep(8.,30.,dist)):.5;
 float clutter=smoothstep(.38,.85,mid*.79+.21*drift);
 float contour=sin((d.x*.094+d.y*.63+drift*.75)*8.7+wp.y*4.4);
 float alternating=(1.-smoothstep(10.,32.,dist))*.044*contour*pow(max(.1,nr.y),.28);
 float litho=1.-smoothstep(.37,.81,nr.y);
 vec3 dry=mix(vec3(.66,.55,.365),vec3(.877,.812,.65),smoothstep(.10,.76,drift*.58+mid*.42));
 vec3 wet=mix(vec3(.32,.353,.301),vec3(.56,.503,.355),mid*.68+freckles*.32);
 vec3 reef=mix(vec3(.31,.36,.31),vec3(.59,.523,.382),clutter);
 vec3 c=mix(dry,wet,moist*.83);
 c=mix(c,reef,max(litho*.77,type*.89));
 float salt=1.-smoothstep(.025,.107,abs(baseY-.133-.17*mid));
 c+=vec3(.047,.053,.041)*salt*(.3+.7*freckles);
 c*=.80+.26*max(0.,dot(nr,normalize(light)))+.14*freckles;
 c+=alternating+.074*(fine-.5)+.052*(freckles-.5);
 if(sandFine>.5&&shoreGrainReady>.5&&dist<42.){
  float mixX=smoothstep(-.18,.22,abs(nr.x)-abs(nr.z));
  vec2 cliff=vec2(mix(wp.x,-wp.z,mixX),wp.y);
  vec2 shoreUV=(cliff*vec2(.78,1.1)+vec2(drift*.16,mid*.26));
  vec2 sandUV=q*.59+vec2(mid*.15,drift*.18);
  vec3 grit=texture2D(shoreGrain,sandUV).rgb;
  vec3 coarseGrit=texture2D(shoreGrain,shoreUV).rgb;
  grit=mix(grit,coarseGrit,smoothstep(.28,.74,litho));
  // Only mineral luminance/particles are used; no full green grass tile on a beach.
  float grain=dot(grit,vec3(.62,.29,.09));
  float shells=smoothstep(.35,.55,grain+.055*(freckles-.5));
  float exposure=(1.-smoothstep(14.,42.,dist))*(.22+.32*litho+.20*moist);
  c=mix(c,c*(.79+.59*grain)+vec3(.17,.154,.117)*shells,exposure);
 }
 if(coastDressing>.5){
  // The original bed sets wetness; no texture or apparent ledge writes a collision mask.
  vec2 texUV=vec2(.171*q.x+.065*q.y,-.065*q.x+.171*q.y)+vec2(drift*1.4,mid)*.13;
  vec3 photo=texture2D(coastSand,texUV).rgb;
  float mineral=dot(photo,vec3(.30,.56,.14));
  vec3 gritN=texture2D(coastNormal,texUV).xyz*2.-1.;
  vec3 B=normalize(vec3(-nr.z,.00001,nr.x)+vec3(.001,0.,.002));
  vec3 T=normalize(cross(nr,B));
  vec3 no=normalize(nr+(.26*B*gritN.x+.26*T*gritN.y)*(1.-smoothstep(14.,50.,dist)));
  float saltMoist=1.-smoothstep(.11,.62,baseY+(.037*mid));
  vec3 sediment=mix(vec3(.43,.415,.36),vec3(.67,.648,.555),smoothstep(.17,.72,mineral));
  sediment+=vec3(.16,.17,.15)*(photo-vec3(mineral));
  sediment*=mix(vec3(.63,.73,.75),vec3(1.),1.-saltMoist*.78);
  sediment*=.87+.25*max(0.,dot(no,normalize(light)));
  float contact=0.;
  vec2 along=normalize(light.xz+vec2(.001,0.));
  for(int j=0;j<3;j++){
   vec4 foot=coastContact[j];
   if(foot.z>0.){
    vec2 dist2=(q-foot.xy)/foot.zw;
    vec2 lean=(q-foot.xy+along*.44)/foot.zw;
    contact=max(contact,max(1.-smoothstep(.62,1.16,length(dist2)),.75*(1.-smoothstep(.70,1.19,length(lean)))));
   }
  }
  float grains=(mineral-.52)*(.13+.09*(1.-saltMoist));
  // The wet fringe remains pale and mineral; rock shadow follows the real
  // seated footprint and never makes a deep-water/route indicator.
  float grainsNear=smoothstep(.18,.72,mineral+.16*(gritN.x+gritN.y));
  sediment=mix(sediment,sediment*vec3(.91,.94,.91),.38*(1.-grainsNear)*smoothstep(.06,.33,baseY));
  sediment=(sediment+vec3(grains))*(1.-.20*contact);
  c=mix(c,sediment,.91-.13*type);
 }
 float windFoot=smoothstep(.35,.78,saltNoise(q*.247+wp.y*.43));
 c*=.89+.145*windFoot;
 c*=mix(vec3(1.),mix(vec3(1.15,.86,.74),vec3(1.055,.94,.83),coastDressing),evening);
 c*=mix(1.,cineSand.a,.35*cineNear);
 c+=vec3(.042,.031,.018)*pow(1.-clamp(dot(nr,normalize(cameraPosition-wp)),0.,1.),5.)+vec3(.05,.031,.011)*pow(max(0.,dot(nr,normalize(light+normalize(cameraPosition-wp)))),mix(75.,7.,cineSand.b))*cineNear;
 c*=1.-.20*rain;
 vec3 look=normalize(wp-cameraPosition);
 vec3 fog=mix(haze,zen,smoothstep(8.,156.,cameraPosition.y)*.08)
   +sunc*pow(max(0.,dot(look,light)),4.5)*.065;
 c=mix(c,fog,cineFogAmount(cameraPosition,wp,.0024+.010*mist+.004*rain,68.));
 gl_FragColor=vec4(c,1.);
}
