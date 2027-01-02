uniform sampler2D heightfield,surfaceGrain,outerReefRock;
uniform vec4 outerReefBounds56;
uniform vec4 reefGrid; // local origin + number of x/s cells; see reef-height.mjs
uniform vec3 reefEncoding; // step, minimum height, height span
uniform float reefDetail; // 0 = low; 1 = standard and above
float contactReflect56(vec2 q,vec3 reflected,float dist){
 // Solo near-water field. Coordinates s=-z, same measurement space as the
 // original rocks. A ray can hit the actual silhouette, not a decal mirror.
 if(dist>98.||reflected.y<.016||q.x<63.||q.x>135.||q.y<318.||q.y>395.)return 0.;
 vec2 dir=vec2(reflected.x,-reflected.z);
 float stride=mix(2.0,1.52,reefDetail),at=.76;
 vec2 uv=(q-outerReefBounds56.xy)*outerReefBounds56.zw;
 vec2 du=dir*outerReefBounds56.zw;
 float likeness=0.;
 for(int k=0;k<11;++k){
  vec2 p=uv+du*at;
  bool inside=all(greaterThan(p,vec2(.004)))&&all(lessThan(p,vec2(.996)));
  if(inside){
   float hi=texture2D(outerReefRock,p).b*11.5,ray=reflected.y*at;
   float rough=.35+.035*at;
   float hit=smoothstep(-rough,rough+.22,hi-ray)*smoothstep(.16,.78,hi);
   // Further repeated atlas steps of one rock don't increase opacity.
   likeness=max(likeness,hit*(1.-at*.020));
  }
  at+=stride;
 }
 return likeness*(1.-smoothstep(63.,98.,dist));
}
void main(){
 vec3 delta=cameraPosition-vP;float dist=length(delta);
 vec3 eye=delta/max(dist,.001);
 vec2 q=vec2(vP.x,-vP.z),g=(q-reefGrid.xy)/reefEncoding.x;
 vec2 cell=floor(g),f=fract(g);
 vec4 h=texture2D(heightfield,(cell+.5)/reefGrid.zw);
 float low=h.r+(h.g-h.r)*f.x+(h.b-h.r)*f.y;
 float high=h.a+(h.b-h.a)*(1.-f.x)+(h.g-h.a)*(1.-f.y);
 float dep=-(reefEncoding.y+mix(low,high,step(1.,f.x+f.y))*reefEncoding.z);
 vec2 uv=g/reefGrid.zw,ed=min(uv,1.-uv);
 dep=mix(5.4,dep,smoothstep(0.,.071,min(ed.x,ed.y)));

 // Bed mottling is anchored in map space, independent of the advected surface.
 // It modulates sand, not the depth curve, channel border or grounded state.
 float d=max(dep,0.),t=clock,calm=1.-smoothstep(24.,158.,dist);
 vec2 orient=mat2(.927,.375,-.375,.927)*q;
 vec4 terrain=texture2D(surfaceGrain,orient*vec2(.017,.019));
 float ripple=dot(q,vec2(.82,-.49))-.88*t+(terrain.b-.5)*5.4;
 vec2 tilt=(terrain.rg-.5)*(.134*calm)+vec2(.026,-.017)*(cos(ripple)*calm*calm);
 float detail=0.;
 if(reefDetail>.5){
  vec2 against=mat2(.689,-.725,.725,.689)*q;
  vec4 small=texture2D(surfaceGrain,against*vec2(.082,.131)+vec2(.028,-.023)*t);
  tilt+=(small.rg-.5)*(.26*calm);
  detail=small.a-.5;
 }
 float lit=shelfAt(q);
 vec3 shoreSand=vec3(0.);
 if(lit>.001){
  vec2 uv=shelfUV(q);shoreSand=texture2D(reefShelfSand,uv).rgb;
  float brine=smoothstep(.04,.43,d)*(1.-smoothstep(.72,1.7,d))*calm;
  // Micro-normal remains an optical effect: the route bed/depth and shore trace do not move.
  vec2 skin=texture2D(reefShelfBump,uv*.82+vec2(t*.013,-t*.012)).rg-.5;
  tilt+=skin*(brine*lit*.173);
 }
 vec4 mooring63=lagoonContactsActive63>.5&&dist<74.?reefMark63(q):vec4(0.);
 float stub63=0.,foam63=0.,soft63=0.;
 vec2 refractRim63=vec2(0.);
 if(mooring63.w>.1){
  float pr=length(mooring63.xy),gap=max(.0,pr-mooring63.z);
  vec2 side=mooring63.xy/max(.007,pr);
  float dir=dot(side,vec2(.85,-.527)),near=1.-smoothstep(30.,74.,dist);
  float angleWave=5.1*dir+terrain.b*1.14;
  float swirl=cos((gap+.085*terrain.a)*15.7-t*3.16+angleWave);
  float envelope=(1.-smoothstep(.11,1.34,gap))*near*(.59+.41*dir);
  tilt+=side*(.092*swirl*envelope)*smoothstep(-.10,.055,pr-mooring63.z);
  vec2 axis=vec2(.49,.82);
  refractRim63=axis*(.084*sin(gap*8.9+terrain.b*4.1+angleWave-t*1.95))
    +vec2(axis.y,-axis.x)*(.11*(terrain.a-.5)*cos(gap*17.-t*2.6));
  stub63=(1.-smoothstep(.047,.31,gap))*near;
  float crest=exp(-25.*abs(gap-.098-.035*cos(t*2.45+angleWave)));
  float broken=smoothstep(.16,.78,dir*.43+terrain.a*.62+.12*cos(t*2.88+dir*6.2));
  foam63=crest*broken*near*(1.-mist*.51)*.38;
  soft63=near;
 }
 // s=-z, so the two horizontal slopes have opposing signs in world coordinates.
 vec3 normal=normalize(vec3(tilt.x,1.,-tilt.y));
 float view=clamp(dot(normal,eye),0.,1.);
 float through=exp2(-d*(.83+.29*d));
 vec3 sand=mix(vec3(.32,.40,.27),vec3(.70,.64,.47),smoothstep(.12,.79,terrain.b));
 sand*=.88+.26*terrain.a;
 // Submerged sand and the true dry shelf share the exact photo/coordinate scale.
 sand=mix(sand,(vec3(.35,.314,.261)+shoreSand*.65),lit*.67*(1.-smoothstep(.62,1.63,d)));

 vec3 body=mix(vec3(.023,.34,.38),vec3(.008,.169,.27),smoothstep(.76,4.41,d));
 vec3 c=mix(body,sand,through*(.64+.20*view));
 float offset=2.42*terrain.a+2.1*terrain.b;
 // Short broken caustic flecks: fade by true depth, angle, and range.
 // Low omits the second diffraction axis; standard adds a fine drifting roughness field.
 if(reefDetail>.5){
  float pattern=abs(sin(dot(q,vec2(2.79,-1.72))+.73*t+offset)-sin(dot(q,vec2(1.84,3.15))-.47*t+offset*.65));
  float focus=(1.-smoothstep(.046,.35,pattern))*smoothstep(.31,.66,terrain.a+detail*.13);
  c+=vec3(.105,.13,.099)*focus*through*view*calm*smoothstep(.06,.27,d);
 }else{
  float focus=smoothstep(.57,.91,terrain.a+.05*cos(ripple));
  c+=vec3(.058,.077,.055)*focus*through*view*calm;
 }
 // View-dependent sky reflection, not just a flat cyan glaze. Reuse the same
 // atmospheric gradient; broaden cloud/sun energy on rough water, no mirror pass.
 float f0=1.-view,f2=f0*f0;
 vec3 reflected=reflect(-eye,normal);
 vec3 sky=lagoonSkyColor(reflected);
 vec2 cloudCoord=reflected.xz/max(.21,.20+max(reflected.y,0.));
 float cloud=texture2D(surfaceGrain,cloudCoord*.135+vec2(.05+t*.00071,.216)).b;
 float cloudFade=smoothstep(.02,.37,reflected.y)*smoothstep(.48,.70,cloud);
 sky=mix(sky,vec3(.87,.915,.892),cloudFade*.50);
 sky=mix(sky,lagoonVeil(),mist*.63);
 vec3 calmReflected56=reflect(-eye,normalize(vec3(tilt.x*.73,1.,-tilt.y*.73)));
 float rockReflection56=contactReflect56(q,calmReflected56,dist);
 vec3 reflectedStone56=mix(vec3(.28,.32,.267),vec3(.544,.489,.348),smoothstep(88.,109.,q.x));
 reflectedStone56=mix(reflectedStone56,lagoonVeil(),mist*smoothstep(22.,100.,dist)*.42);
 sky=mix(sky,reflectedStone56,rockReflection56*(.78-.08*mist)*(.66+.34*terrain.a));
 c=mix(c,sky,.023+(.71-mist*.15)*f2*f2*f0);
 vec2 cutCoord=(q-outerReefBounds56.xy)*outerReefBounds56.zw;
 vec3 geometryLight56=vec3(0.);
 if(all(greaterThan(cutCoord,vec2(.001)))&&all(lessThan(cutCoord,vec2(.999)))){
  geometryLight56=texture2D(outerReefRock,cutCoord).rgb;
  // The original sun reaches the true projected physical face. Its dark
  // contact remains distinct from blue sky reflection and attenuates in fog.
  float shade56=geometryLight56.g*(1.-mist*.56);
  float foot56=pow(geometryLight56.r,1.45)*(1.-mist*.36);
  c*=1.-(.26*shade56+.30*foot56)*(1.-.36*f2);
 }
 float beaconShade63=0.,wetBody63=0.;
 if(lagoonContactsActive63>.5){
  vec3 stable63=reflect(-eye,normalize(vec3(tilt.x*.81,1.,-tilt.y*.81)));
  beaconShade63=castPillar63(q,light)*(1.-mist*.59)*(1.-smoothstep(132.,260.,dist));
  wetBody63=foundationShade63(q,stable63)*(1.-mist*.39)*(1.-smoothstep(53.,123.,dist));
  float nearMirror63=soft63>.01?cylinderGlance63(mooring63.xy+refractRim63,mooring63.z,mooring63.w>.6?.48:.415,stable63):0.;
  float waveLight63=mix(.64,.95,smoothstep(.12,.85,terrain.a));
  float contact=beaconShade63*(.29+.102*terrain.b)+wetBody63+stub63*.27+nearMirror63*.37*soft63*waveLight63;
  c*=1.-min(.57,contact);
 }
 float glint=clamp(dot(normalize(light+eye),normal),0.,1.);
 c+=vec3(.76,.78,.66)*pow(glint,82.)*(.20+.46*terrain.a+detail*.27)*(1.-mist*.82)*(1.-geometryLight56.g*.79)*(1.-beaconShade63*.87-wetBody63*.30);
 // Only the actual wet seabed intersection can emit swash. No foam
 // baked onto a channel center. Foam is broken by substrate and softens into open water.
 float push=.045*sin(ripple*1.17)+.033*cos(dot(q,vec2(.39,.25))+t*.59);
 float side=dep-push;
 float soft=.040+min(.063,fwidth(dep))+.068*terrain.b;
 float swash=smoothstep(-soft,.029,side)*(1.-smoothstep(.037,.117+soft,side));
 float flecks=smoothstep(.44,.77,terrain.a*.71+terrain.b*.29+detail*.095+.061*cos(ripple)+(shoreSand.r-.37)*lit*.31);
 c=mix(c,vec3(.80,.89,.82),swash*flecks*.64*(.72+.28*calm));
 // Additional thin broken lap only where this actual shelf's depth crosses the water plane.
 float lip=lit*smoothstep(.008,.052,dep)*(1.-smoothstep(.064,.122,dep));
 float brokenLip=smoothstep(.39,.79,.56*terrain.a+.34*shoreSand.r+.15*cos(ripple*1.28));
 c=mix(c,vec3(.69,.775,.735),lip*brokenLip*.46*calm);

 // A narrow broken ring only along actual mesh/water edges, never at
 // route markers. It is driven by the same local waves as the bed swash.
 float held56=geometryLight56.r;
 float crest56=smoothstep(.46,.85,terrain.a*.56+terrain.b*.23+.23*cos(ripple+ripple*held56*.30));
 float foam56=smoothstep(.31,.69,held56)*(1.-smoothstep(.91,.997,held56))*crest56*(.24+.16*(1.-mist));
 c=mix(c,vec3(.68,.80,.75),foam56*calm);
 c=mix(c,vec3(.70,.832,.82),foam63);
 c=cinePlanarWater(c,vP,normal,eye);
 c=mix(c,lagoonVeil(),cineFogAmount(cameraPosition,vP,mix(.0031,.013,mist),34.));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}
