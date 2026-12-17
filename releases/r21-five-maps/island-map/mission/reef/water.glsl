uniform sampler2D heightfield;
uniform vec4 reefGrid; // local origin + number of x/s cells; see reef-height.mjs
uniform vec3 reefEncoding; // step, minimum height, height span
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
 float d=max(dep,0.),t=clock;
 float n1=n(q*vec2(.36,.57)+vec2(.15*t,.31*t)),n2=n(q*vec2(.91,1.32)+vec2(-.43*t,.39*t));
 vec3 normal=normalize(vec3((n1-.50)*.28,1.,(n2-.50)*.23));
 float view=max(0.,dot(normal,eye));
 float through=1./(1.+.43*d+.66*d*d);
 vec3 bottom=mix(vec3(.83,.78,.64),vec3(.16,.59,.49),smoothstep(.04,1.51,d));
 vec3 body=mix(vec3(.014,.36,.51),vec3(.012,.195,.35),smoothstep(2.48,5.35,d));
 vec3 c=mix(body,bottom*(.93+.16*n1),through);
 // A short, broken caustic. It falls off with depth and view angle, unlike painted grid-lines.
 float crest=abs(sin(dot(q,vec2(3.24,2.79))+.76*t+n1*4.2)-sin(dot(q,vec2(-2.24,3.64))-.56*t+n2*4.6));
 float caustic=(1.-smoothstep(.02,.31,crest))*through*view*smoothstep(.17,.41,n2);
 c+=vec3(.22,.25,.18)*caustic*.45*(1.-smoothstep(40.,200.,dist));
 float f0=1.-view,f2=f0*f0;
 c=mix(c,vec3(.52,.77,.83),.036+.64*f2*f2*f0);
 float glint=max(0.,dot(normalize(light+eye),normal));
 c+=vec3(.89,.98,1.)*pow(glint,68.)*(.18+n2*.38);
 // Foamy swash at the actual seabed intersection, with a broken band and AA at far range.
 float wave=.044*sin(t*1.43-q.y*.23)+.029*cos(q.x*.43-q.y*.15+t);
 float edge=abs(dep-.04-wave);
 float foam=(1.-smoothstep(.019,.093+min(.06,fwidth(dep)),edge))*smoothstep(.25,.79,n1*.76+n2*.24);
 c=mix(c,vec3(.94,.98,.91),foam*.69);
 c=mix(c,mix(vec3(.76,.89,.9),vec3(.70,.83,.82),mist),smoothstep(29.,mist>.5?130.:525.,dist)*.83);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}

