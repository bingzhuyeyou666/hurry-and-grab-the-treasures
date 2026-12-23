uniform float reefShelfOn;
uniform vec4 reefShelfExtent;
uniform sampler2D reefShelfSand,reefShelfBump;
float shelfAt(vec2 p){
 vec2 bend=p-reefShelfExtent.xy;
 bend.x-=.246*bend.y+1.29*sin(bend.y*.109);
 float fall=length(bend/reefShelfExtent.zw);
 return reefShelfOn*(1.-smoothstep(.72,1.,fall));
}
vec2 shelfUV(vec2 p){
 return mat2(.94,.342,-.342,.94)*p*vec2(.34,.29);
}
