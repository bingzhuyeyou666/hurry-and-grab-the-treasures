uniform float gulfContinuity,gulfHarborOptIn;

// World waves supply relief nearby. This analytic low-frequency set carries
// coherent reflected directions beyond the mesh's 33-56u displacement range,
// with attenuation in the actual pixel footprint instead of a world-space ring.
vec2 continuousNormal(vec2 q,vec2 base,float range,float t,float d){
 vec2 swellA=vec2(.267,.190),swellB=vec2(-.236,.294),wind=vec2(.713,-.423);
 float u=dot(q,swellA)-1.18*t;
 float v=dot(q,swellB)-.84*t+.74*sin(dot(q,vec2(.027,.019))+.089*t);
 float w=dot(q,wind)-1.57*t+.85*sin(dot(q,vec2(.061,.036))-.18*t);
 float au=1.-smoothstep(.70,2.55,fwidth(u));
 float av=1.-smoothstep(.66,2.46,fwidth(v));
 float aw=1.-smoothstep(.51,2.08,fwidth(w));
 float shore=.66+.34*smoothstep(.12,2.18,d);
 vec2 extra=cos(u)*swellA*(.143*au)+cos(v)*swellB*(.113*av)+cos(w)*wind*(.026*aw);
 float crossOver=smoothstep(18.,58.,range);
 float afar=1.-smoothstep(286.,745.,range);
 return base+crossOver*extra*shore*afar;
}
float departureRange(vec2 q){return length(q-vec2(751.,433.));}
float departureHandoff(vec3 eye){
 // R32's local color/depth and planar captures are still torn down at 30u.
 // Nothing visually relies on either one after that point.
 return (1.-smoothstep(18.7,29.65,departureRange(eye.xz)))*
  smoothstep(.24,.62,eye.y)*(1.-smoothstep(6.6,7.93,eye.y));
}
float adaptedBottom(vec2 q,float measured){
 if(gulfHarborOptIn<.5||abs(q.x-751.)>57.||q.y>484.||q.y<417.)return measured;
 // The analytic visual shelf is exactly the one used by R32's actual local
 // sand geometry. Only carried into attenuation, never into water navigation.
 float near=smoothstep(0.,1.,(484.-q.y)/45.)*
  smoothstep(0.,1.,(56.-abs(q.x-751.))/48.);
 float sed=-.38-.075*max(0.,q.y-431.)+.10*sin(q.x*.53+q.y*.21)+.09*sin(q.y*.89-q.x*.23);
 float floorDepth=clamp(min(measured,4.2-(sed+4.2)*near),.115,4.6);
 float edge=smoothstep(417.,426.,q.y)*(1.-smoothstep(467.,484.,q.y));
 return mix(measured,floorDepth,edge);
}
vec3 shoreVolume(vec2 q,float d,float cosView,float coast,float ripple,float range){
 // Band-limited world sediment, not a new heightmap or a second scene draw.
 // Model a single transmitted path plus scattering in the same sunlight.
 float bed=adaptedBottom(q,d);
 float snell=sqrt(max(.36,1.-.5625*(1.-cosView*cosView)));
 float lengthWet=bed/max(.63,snell);
 float grain=smoothstep(.19,.83,n(q*vec2(.159,.198)));
 float geography=smoothstep(.18,.84,n(q*.021+vec2(.73,-.98)));
 float shelf=coast*(1.-smoothstep(.12,3.0,bed));
 vec3 absorption=mix(vec3(1.53,.88,.64),vec3(1.13,.68,.51),shelf);
 vec3 T=exp(-lengthWet*absorption);
 vec3 deep=mix(vec3(.0038,.039,.066),vec3(.0058,.064,.087),geography);
 vec3 inWater=mix(deep,vec3(.009,.083,.092),shelf*.68);
 vec3 bottom=mix(vec3(.115,.165,.137),vec3(.318,.303,.202),grain);
 bottom*=.89+.15*ripple;
 vec3 water=inWater*(1.-T)+bottom*T;
 return pow(max(water,vec3(0.)),vec3(.454545));
}
