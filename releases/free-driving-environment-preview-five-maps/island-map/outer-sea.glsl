varying vec3 swell;
uniform float gulfTime,gulfQuality,trailCount;
uniform vec4 gulfBoat,gulfChurn;
uniform vec4 trailPath[24];
uniform vec2 wakeData[24],gulfStern;
uniform float gulfHull;
#ifdef ULTRA_COAST_STUDY
uniform sampler2D gulfSpectralStudy;
#endif
void main(){
 vec3 ray=cameraPosition-p;float range=length(ray),T=gulfTime;
 vec3 eye=ray/max(range,.002);
 vec2 q=p.xz;float depth=gulfDepth(q),d=max(0.,depth);
 float coast=texture2D(coastMap,(q+.5)/vec2(1200.,650.)).r;
 float field=1.-smoothstep(16.,124.,range);
 // Geometry supplies the long slopes. Two moving detail directions supply
 // scalelike short waves, but fade with distance instead of aliasing the horizon.
 vec2 little=mat2(.84,-.54,.54,.84)*q;
 float leaf=n(little*vec2(1.93,2.71)+vec2(.53,-.62)*T);
 float run=n(vec2(q.x*1.38+q.y*.78,q.y*2.05-q.x*.49)+vec2(-.44,.83)*T);
 vec2 slopes=swell.yz+vec2(leaf-.5,run-.5)*(.111*field);
 if(gulfQuality>.5){
  float sp=n(little*4.23+vec2(-.72,.67)*T);
  slopes+=vec2(sp-.5,leaf-.5)*(.051*field);
 }
 if(gulfContinuity>.5)slopes=continuousNormal(q,slopes,range,T,d);
#ifdef ULTRA_COAST_STUDY
 // Replace only small optical slopes in one authored-world patch. Original
 // coarse waves, bottom depth, foam, boat tinting and wake are unchanged.
 vec2 coastStudy=(q-vec2(900.,511.))/vec2(38.,29.);
 float coastWindow=1.-smoothstep(.65,1.,length(coastStudy));
 coastWindow*=smoothstep(.60,1.60,d)*(1.-smoothstep(52.,97.,range));
 coastWindow*=smoothstep(4.8,10.5,length(q-gulfBoat.xy));
 if(coastWindow>.002){
  vec2 vUV=q/12.+vec2(-.043,.032)*T;
  vec2 spectral=(texture2D(gulfSpectralStudy,vUV).rg-vec2(.5))/.55;
  slopes=mix(slopes,swell.yz+spectral*.54,.75*coastWindow);
 }
#endif
 vec3 norm=normalize(vec3(-slopes.x,1.,-slopes.y));
 float v=clamp(dot(eye,norm),0.,1.);
 vec3 deep=mix(vec3(.063,.227,.325),vec3(.046,.316,.384),n(q*.031));
 vec3 shelf=mix(vec3(.122,.423,.412),vec3(.32,.51,.431),smoothstep(.31,.78,n(q*.154)));
 float absorb=exp2(-d*(1.1+d*.34))*(.60+.29*v);
 vec3 c=mix(deep,shelf,absorb);
 c=mix(c,vec3(.085,.365,.385),coast*.23);
 if(gulfContinuity>.5)c=mix(c,shoreVolume(q,d,v,coast,run,range),.82);
#ifdef WET_OPTICS
 vec4 bedLight=bedTransmission(p,norm,eye,d,range);
 c=mix(c,bedLight.rgb,bedLight.a*.97);
#endif
 float peak=smoothstep(.022,.152,swell.x),trough=smoothstep(.048,.143,-swell.x);
 c=mix(c,vec3(.125,.446,.457), peak*(.19+.25*max(dot(-eye,light),0.)));
 c*=1.-.20*trough;
 vec3 reflected=reflect(-eye,norm);
 vec3 horizonColor=mix(horizon,zen,1.-exp(-3.8*pow(max(0.,reflected.y),.90)));
 vec3 reff=horizonColor;
 if(gulfQuality>.5)reff=mix(horizonColor,sky(reflected),.82);
 else{
  vec2 broad=(cameraPosition.xz+reflected.xz*min(2860.,max(21.,174.-cameraPosition.y)/max(.055,reflected.y)))*.00078
   +vec2(.025,-.11)+skyClock*vec2(.00028,.00019);
  float cl=smoothstep(.43,.76,texture2D(cloudMap,broad).r)*smoothstep(.025,.31,reflected.y);
  reff=mix(horizonColor,vec3(.8,.85,.86),cl*.44);
 }
 reff=mix(reff,horizonColor,mist*.39);
 float g=1.-v,g2=g*g;
#ifdef WET_OPTICS
 float reflectionWeight=.023+(.73-.12*mist)*g2*g2*g;
 vec4 object=sceneGlint(p,slopes,leaf,range);
 if(gulfContinuity>.5&&gulfHarborOptIn>.5)object.a*=smoothstep(54.,68.,departureRange(cameraPosition.xz));
 reff=mix(reff,object.rgb,object.a*(.94-.38*mist));
 reflectionWeight=mix(reflectionWeight,.095+.66*g2,max(0.,object.a-.07)*(1.-.44*mist));
 c=mix(c,reff,reflectionWeight);
#else
 c=mix(c,reff,.023+(.73-.12*mist)*g2*g2*g);
#endif
#ifdef HARBOR_PHOTO
 if(harborEnabled>.5){
  vec4 port=harborBlend(p,norm,eye,slopes,range,c,reff);
  float continuationGate=gulfContinuity>.5?departureHandoff(cameraPosition):1.;
  c=mix(c,port.rgb,port.a*.94*continuationGate);
 }
#endif
 // A narrow, angle-dependent sun lane instead of a sheet of white spots.
 float hilite=clamp(dot(norm,normalize(eye+light)),0.,1.);
 float sun=(pow(hilite,118.)*.61+pow(hilite,47.)*.13)*(.52+.41*leaf);
 if(gulfContinuity>.5){
  float rough=clamp(length(fwidth(slopes))*3.2+.18*smoothstep(23.,155.,range),0.,.8);
  float pin=exp2(-(1.-hilite)*mix(265.,132.,rough));
  float tails=exp2(-(1.-hilite)*mix(83.,64.,rough));
  float filtered=(pin*.46+tails*.12)*(.64+.23*leaf)*(1.-.46*rough);
  sun=mix(sun,filtered,.81);
 }
 c+=sunc*sun*(1.-.86*mist)*(1.-.83*rain)*(.50+.50*field);
 // Foam follows the existing signed shore. A leading lip and a weak,
 // broken wash behind it remain two different moving events.
 float swashDepth=depth+p.y;
 float lip=.043+.059*sin(T*2.01+n(q*.42)*5.2)+.061*peak;
 float center=swashDepth-lip,aa=clamp(fwidth(depth),.013,.048);
 float line=smoothstep(-aa,.007,center)*(1.-smoothstep(.040,.108+aa,center));
 float wash=smoothstep(.045,.134,swashDepth)*(1.-smoothstep(.124,.296,swashDepth));
 float gaps=smoothstep(.36,.78,.68*leaf+.32*run);
 float pigment=line*(.45+.27*peak)*gaps+wash*smoothstep(.57,.85,run)*.17;
 vec3 local=outsideSwash(q,range,T,peak,p.y,leaf,run,gulfQuality);
 c=mix(c,vec3(.103,.407,.389)*(.89+.23*run),local.y*.66);
 c=mix(c,vec3(.46,.66,.61),local.z*.11);
 c=mix(c,vec3(.75,.85,.80),clamp(pigment*(1.-.78*local.y),0.,.78)*(1.-smoothstep(40.,126.,range)));
 c=mix(c,vec3(.90,.94,.86),min(.72,local.x));
#ifdef WET_OPTICS
 float contactWash=quayFoam(q,swell.x,T,range,d,leaf);
 c=mix(c,vec3(.81,.87,.79),min(.78,contactWash));
#endif
 // The optional photo-port has its own original shadow/refraction geometry.
 #ifndef HARBOR_PHOTO
 vec2 berthing=berthContact50(q,range,swell.x,T,leaf,run);
 c*=1.-berthing.x;
 c=mix(c,vec3(.75,.85,.80),berthing.y);
 #endif
 float motor=gulfChurn.x;
 if(gulfChurn.y>.5&&range<27.&&d>.027){
  vec2 local=q-gulfBoat.xy;
  float along=dot(local,gulfBoat.zw),side=dot(local,vec2(gulfBoat.w,-gulfBoat.z));
  float band=pow(abs(along)/1.15,2.38)+pow(abs(side)/.481,2.26);
  float contact=(1.-smoothstep(.76,1.74,band))*.41;
  c=mix(c,c*vec3(.40,.53,.60),contact);
  float fwd=smoothstep(.04,.98,along);
  float waterLip=smoothstep(.68,.96,band)*(1.-smoothstep(1.06,1.67,band));
  float breakUp=smoothstep(.46,.78,leaf+.16*sin(side*28.+along*9.-T*6.6));
  float foam=waterLip*breakUp*(.065+motor*(.25+.27*fwd));
  if(gulfHull>.5){
   float sternJoin=smoothstep(-gulfStern.x-.61,-gulfStern.x-.12,along)*(1.-smoothstep(-gulfStern.x-.02,-gulfStern.x+.49,along));
   float row=1.-smoothstep(.032,.134,abs(abs(side)-gulfStern.y));
   foam+=sternJoin*row*breakUp*motor*.59;
  }
  vec2 across=q-gulfBoat.xy;
  if(dot(across,across)<160.){
   float lane=0.;
   for(int i=0;i<24;i++){
    if(float(i)>=trailCount)break;
    vec4 h=trailPath[i];
    vec2 r=q-h.xy;float age=h.w;
    if(age<0.||age>1.)continue;
    float ya=h.z;
    vec2 f=vec2(sin(ya),cos(ya));float tQ=dot(r,f),tX=dot(r,vec2(f.y,-f.x));
    float wisps=sin(tQ*13.2+tX*11.3+age*4.8);
    float laneWidth=.18+.76*age;
    float core=(1.-smoothstep(.14,.71,abs(tQ)))*(1.-smoothstep(.29,1.,abs(tX)/laneWidth));
    float wing=1.-smoothstep(.052,.238,abs(abs(tX)-(.17+.68*age)));
    float spread=1.-smoothstep(.07,.60,abs(tQ));
    float brk=.18+.82*smoothstep(.34,.78,run*.74+.26*wisps);
    if(gulfHull>.5){
     vec2 energy=wakeData[i];
     // Both ribbons are separate from the hull once deposited. The outside
     // turn edge carries more energy; no world trail rotates with the hull.
     float opening=gulfStern.y+age*(.31+.86*energy.x);
     float modEdge=(.80+.20*sin(q.x*15.+q.y*12.+age*10.));
     float edgeSdf=abs(abs(tX)-opening)-.027*modEdge;
     float soft=.04+.12*age;
     float split=(1.-smoothstep(.012,soft,edgeSdf))*(1.-smoothstep(.12,.39+age*.11,abs(tQ)));
     float crumbs=.29+.71*smoothstep(.35,.79,run*.47+leaf*.17+wisps*.36);
     float outside=clamp(1.-energy.y*sign(tX)*.30,.62,1.3);
     float fade=(1.-age)*(1.-.57*age);
     lane=max(lane,(.74*split*crumbs*outside+.092*core*brk)*fade*energy.x);
    }else lane=max(lane,(.76*core+.34*wing*spread)*brk*(1.-age)*(1.-age));
   }
   foam+=lane*(gulfHull>.5?.87:.48);
  }
  c=mix(c,vec3(.89,.94,.87),clamp(foam,0.,.85)*(1.-.25*mist));
 }
 c=cinePlanarDisplayWater(c,p,norm,eye);
 vec3 aerial=airColor(normalize(p-cameraPosition),.45*cameraPosition.y);
 float hazeAmount=fog(range)*.51+airAmount(p,range)*.41;
 c=mix(c,aerial,hazeAmount*(.74+mist*.20));
 gl_FragColor=vec4(c,1.);
}
