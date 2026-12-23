// Polar bay optics only. Coordinates are legacy plane local xz; world station is 78-p.y.
float fjordWaterScope(vec2 p){
    float s=78.-p.y;
    return smoothstep(137.,156.,s)*(1.-smoothstep(495.,575.,s))*(1.-smoothstep(115.,147.,abs(p.x)));
}

// The same sky's low-frequency angular radiance, averaged for the water lobe.
// Stars omitted: they should not give full-amplitude unstable pinpoints on rough water.
vec3 fjordSkyLobe(vec3 d,float quiet){
    float h=clamp(d.y*.76+.036,0.,1.);
    float t=atan(d.z,d.x);
    float lift=pow(h,.40);
    vec3 c=mix(vec3(.135,.268,.37),vec3(.021,.032,.121),lift);
    float auroraCenter=sin(t*2.5)*.15+.235+.024*sin(t*6.);
    float plume=exp(-pow((h-auroraCenter)*6.5,2.));
    float violet=exp(-pow((h-auroraCenter+.075)*9.4,2.));
    float tint=.35+.45*pow(.5+.5*sin(t*6.1),2.);
    c+=plume*vec3(.038,.254,.196)*tint*(1.-quiet*.35);
    c+=violet*vec3(.057,.087,.171)*tint;
    return c+vec3(.046,.020,.031)*(1.-smoothstep(0.,.12,h));
}

vec2 fjordWaveSlope(vec2 p,float age,float dist,out float swell){
    vec2 k1=vec2(.31,.71),k2=vec2(-.59,.28),k3=vec2(.95,1.42),k4=vec2(-1.39,.67);
    float gust=.76+.24*sin(dot(p,vec2(.078,.058))+.48*sin(p.x*.18));
    float bend=sin(dot(p,vec2(.210,-.116)));
    float w1=dot(p,k1)-.73*age+.48*bend,w2=dot(p,k2)-.59*age-.57*bend;
    float w3=dot(p,k3)-1.03*age+1.40*sin(w2),w4=dot(p,k4)-.89*age+1.16*sin(w1);
    float close=1.-smoothstep(31.,105.,dist),middle=1.-smoothstep(112.,245.,dist);
    // Derivatives of warped wave phases; high bands fade before becoming subpixel.
    vec2 db=cos(dot(p,vec2(.210,-.116)))*vec2(.210,-.116);
    vec2 g1=k1+.48*db,g2=k2-.57*db;
    vec2 g3=k3+1.40*cos(w2)*g2,g4=k4+1.16*cos(w1)*g1;
    swell=.44*sin(w1)+.27*sin(w2)+.19*close*sin(w3)+.10*close*sin(w4);
    return gust*(middle*( .137*cos(w1)*g1+.111*cos(w2)*g2)+close*(.071*cos(w3)*g3+.060*cos(w4)*g4));
}
vec2 fjordBankOptics(float s,float side){
    float u=clamp((s-fjordBankRangeR64.x)/(fjordBankRangeR64.y-fjordBankRangeR64.x),0.,1.);
    vec4 b=texture2D(fjordBankR64,vec2((.5+u*(fjordBankRangeR64.z-1.))/fjordBankRangeR64.z,.5));
    return (side<0.?b.rg:b.ba)*vec2(192.,104.);
}
float fjordRockReflection(vec2 p,vec3 r){
    // Approximate cloudy-bank radiance uses real water-to-crest relation in
    // reflected ray direction. This is not a planar mirror or a hit-test.
    float side=r.x<0.?-1.:1.,speed=max(.075,abs(r.x)),s=78.-p.y;
    vec2 profile=fjordBankOptics(s,side);
    float ray=clamp((profile.x-side*p.x)/speed,0.,416.);
    float targetS=s-ray*r.z;
    profile=fjordBankOptics(targetS,side);
    ray=clamp((profile.x-side*p.x)/speed,0.,416.);
    float reach=(1.-smoothstep(251.,391.,ray))*smoothstep(.08,.26,abs(r.x));
    return (1.-smoothstep(-9.,14.,ray*r.y-profile.y))*reach;
}
vec3 fjordWaterSky(vec2 p,vec3 ray,float age,float quiet,float dist){
    float swell;
    vec2 slope=fjordWaveSlope(p,age,dist,swell);
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
    float nv=max(dot(n,ray),0.);
    float a=1.-nv,a2=a*a;
    float fresnel=.0204+.9796*a2*a2*a;
    vec3 refl=reflect(-ray,n);
    float rock=fjordRockReflection(p,refl);
    float up=smoothstep(-.14,.19,refl.y);
    float crest=smoothstep(.35,.95,swell);
    float halfLight=smoothstep(-.21,.13,dot(slope,vec2(.42,-.87)));
    // Cold absorption in troughs and desaturated broken sky radiance on the
    // open facets, not a planar coloured reflection or a uniform line layer.
    vec3 body=mix(vec3(.018,.056,.087),vec3(.038,.112,.156),.52+.36*swell);
    vec3 sky=fjordSkyLobe(refl,quiet);
    vec3 bank=mix(vec3(.046,.086,.131),vec3(.208,.301,.387),.30+.50*up);
    vec3 env=mix(sky*.76,bank,rock*.90);
    float scatter=fresnel*(.45+.40*up)+.18*up;
    vec3 colour=mix(body,env,min(.86,scatter));
    vec3 highlight=mix(vec3(.017,.105,.132),vec3(.065,.108,.140),rock);
    float crossSwell=cos(dot(p,vec2(2.23,2.96))-.94*age+2.6*swell);
    float runnel=.42+.58*smoothstep(-.68,.76,crossSwell);
    float fine=1.-smoothstep(19.,66.,dist);
    colour+=highlight*crest*halfLight*(.36+.64*up)
        *mix(.77,runnel,fine)*(1.-smoothstep(88.,201.,dist));
    // Broad reflection of the exact authored directional moon light, using
    // short waves to break the edge rather than a bright fixed spotlight.
    float lunar=pow(max(0.,dot(refl,fjordMoonDirR64)),12.);
    colour+=vec3(.094,.150,.185)*lunar*(.20+.80*runnel)*(.25+.75*crest)*(.36+.64*fine);
    return mix(colour,vec3(.086,.159,.198),.47*(1.-exp(-.0022*dist)));
}
