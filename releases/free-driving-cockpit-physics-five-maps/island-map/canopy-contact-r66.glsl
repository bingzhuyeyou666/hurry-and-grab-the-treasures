uniform sampler2D canopyContact66;
uniform float canopyContactReady66;
vec3 applyCanopyReceiver66(vec3 p,vec3 normal,vec3 c,float k,float shade,float d){
 if(canopyContactReady66<.5||k<.75||k>1.25||p.y<2.05||d>94.)return c;
 vec2 xy=(p.xz-vec2(334.,207.))/vec2(122.,75.);
 if(any(lessThan(xy,vec2(0.)))||any(greaterThan(xy,vec2(1.))))return c;
 vec3 t=texture2D(canopyContact66,xy).rgb;
 float contact=t.r*(.41+.59*smoothstep(.1,.85,normal.y));
 float direct=mix(t.g,t.b,evening)*(1.-.85*shade)*(1.-.83*mist-.85*rain);
 float fade=(1.-smoothstep(53.,94.,d))*(1.-.79*snow);
 // Newly occluded sky and the filtered original directional key. No change
 // to shadow texture, road marks or weather; bounded below the old key.
 float absorb=(contact*.33+direct*.36)*fade;
 return c*(vec3(1.)-vec3(1.06,1.00,.87)*absorb);
}
