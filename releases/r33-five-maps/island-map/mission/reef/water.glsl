uniform sampler2D heightfield,surfaceGrain;
uniform vec4 reefGrid; // local origin + number of x/s cells; see reef-height.mjs
uniform vec3 reefEncoding; // step, minimum height, height span
uniform float reefDetail; // 0 = low; 1 = standard and above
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
 // s=-z, so the two horizontal slopes have opposing signs in world coordinates.
 vec3 normal=normalize(vec3(tilt.x,1.,-tilt.y));
 float view=clamp(dot(normal,eye),0.,1.);
 float through=exp2(-d*(.83+.29*d));
 vec3 sand=mix(vec3(.32,.40,.27),vec3(.70,.64,.47),smoothstep(.12,.79,terrain.b));
 sand*=.88+.26*terrain.a;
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
 c=mix(c,sky,.023+(.71-mist*.15)*f2*f2*f0);
 float glint=clamp(dot(normalize(light+eye),normal),0.,1.);
 c+=vec3(.76,.78,.66)*pow(glint,82.)*(.20+.46*terrain.a+detail*.27)*(1.-mist*.82);
 // Only the actual wet seabed intersection can emit swash. No foam
 // baked onto a channel center. Foam is broken by substrate and softens into open water.
 float push=.045*sin(ripple*1.17)+.033*cos(dot(q,vec2(.39,.25))+t*.59);
 float side=dep-push;
 float soft=.040+min(.063,fwidth(dep))+.068*terrain.b;
 float swash=smoothstep(-soft,.029,side)*(1.-smoothstep(.037,.117+soft,side));
 float flecks=smoothstep(.44,.77,terrain.a*.71+terrain.b*.29+detail*.095+.061*cos(ripple));
 c=mix(c,vec3(.80,.89,.82),swash*flecks*.64*(.72+.28*calm));
 c=mix(c,lagoonVeil(),smoothstep(29.,mist>.5?130.:525.,dist)*.83);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}
