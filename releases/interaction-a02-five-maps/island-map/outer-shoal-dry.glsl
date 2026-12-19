varying vec3 wp;varying float baseY,type;
uniform float mist,rain,evening,sandFine,shoreGrainReady;
uniform sampler2D shoreGrain;
uniform vec3 light,sunc,horizon,haze,zen;
float saltHash(vec2 p){p=fract(p*vec2(.1031,.1973));p+=dot(p,p.yx+32.17);return fract((p.x+p.y)*p.x);}
float saltNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(saltHash(i),saltHash(i+vec2(1,0)),f.x),mix(saltHash(i+vec2(0,1)),saltHash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 q=wp.xz,d=q-vec2(921.,515.);
 vec3 nr=normalize(cross(dFdx(wp),dFdy(wp)));
 if(nr.y<0.)nr=-nr;
 float dist=length(wp-cameraPosition);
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
 float windFoot=smoothstep(.35,.78,saltNoise(q*.247+wp.y*.43));
 c*=.89+.145*windFoot;
 c*=mix(vec3(1.),vec3(1.15,.86,.74),evening);
 c*=1.-.20*rain;
 vec3 look=normalize(wp-cameraPosition);
 vec3 fog=mix(haze,zen,smoothstep(8.,156.,cameraPosition.y)*.08)
   +sunc*pow(max(0.,dot(look,light)),4.5)*.065;
 c=mix(c,fog,(1.-exp(-dist*(.0024+.010*mist+.004*rain))));
 gl_FragColor=vec4(c,1.);
}
