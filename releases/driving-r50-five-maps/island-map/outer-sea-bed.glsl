uniform sampler2D gulfDepthMap;
uniform vec4 gulfBounds;
uniform vec2 gulfShape;
float gulfDepth(vec2 q){
 vec2 uv=(q-gulfBounds.xy+.5)/gulfBounds.zw;
 vec2 ed=min(uv,1.-uv);
 float raw=texture2D(gulfDepthMap,clamp(uv,.001,.999)).r;
 float dep=raw*gulfShape.y+gulfShape.x;
 return mix(3.0,dep,smoothstep(0.,.019,min(ed.x,ed.y)));
}
