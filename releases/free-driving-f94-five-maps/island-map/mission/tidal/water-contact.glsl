uniform vec4 berthEdges[5];
uniform vec4 shoreContactBounds;
uniform float shoreContactWidth;
uniform vec2 tidePostTops;
// True distance outside the waterline cut of each authored quay or tide-gate post.
// Square until the final nearest evaluation. No shadow target or new texture.
float portWallDistance2(vec2 xy,vec4 face){
 vec2 d=max(face.xy-xy,xy-face.zw);
 if(max(d.x,d.y)<0.)return 100.;
 vec2 outer=max(vec2(0.),d);
 return dot(outer,outer);
}
// Small local reflected silhouette of the only two red tide posts. This ray intersects
// their actual vertical span in the original scene, not a mask placed on the water.
// Fade short at the feet; the prior open-water sky reflection remains the background.
float postReflection(vec2 ps,vec3 ray,vec4 face,float top,float swell){
 vec2 r=vec2(ray.x,-ray.z);
 vec2 sg=mix(vec2(-1.),vec2(1.),step(vec2(0.),r));
 vec2 q=sg/max(abs(r),vec2(.0001));
 vec2 a=(face.xy-ps)*q,b=(face.zw-ps)*q;
 vec2 mn=min(a,b),mx=max(a,b);
 float hit=max(mn.x,mn.y),outward=min(mx.x,mx.y),h=hit*ray.y;
 if(hit<=0.||hit>=8.25||outward<hit||h>top+.15||h<0.)return 0.;
 float shoulder=smoothstep(.00,.38,outward-hit)*(1.-smoothstep(top*.77,top+.15,h));
 return shoulder*(1.-smoothstep(3.9,8.25,hit))*(.69+.31*swell);
}
vec3 portWaterContact(vec3 c,vec2 realXZ,float ripple,float swell,float fres,float dist,vec3 eye,vec3 wave){
 vec2 ps=vec2(realXZ.x,-realXZ.y);
 if(any(lessThan(ps,shoreContactBounds.xy))||any(greaterThan(ps,shoreContactBounds.zw)))return c;
 float quay=min(min(portWallDistance2(ps,berthEdges[0]),portWallDistance2(ps,berthEdges[1])),portWallDistance2(ps,berthEdges[2]));
 float post=min(portWallDistance2(ps,berthEdges[3]),portWallDistance2(ps,berthEdges[4]));
 if(post<68.1){
  vec3 waterNormal=normalize(mix(vec3(0.,1.,0.),wave,.27));
  vec3 r=reflect(-eye,waterNormal);
  float hit=max(postReflection(ps,r,berthEdges[3],tidePostTops.x,swell),
   postReflection(ps,r,berthEdges[4],tidePostTops.y,swell));
  // Painted gate steel, darkened by the mirrored viewing path. No unbounded scene ray,
  // no attempt to replace the sky reflection or change the original physical water.
  c=mix(c,vec3(.165,.065,.039),hit*(.44+.19*fres)*(1.-smoothstep(42.,84.,dist)));
 }
 float nearest=min(quay,post);
 if(nearest>=shoreContactWidth*shoreContactWidth)return c;
 float d=sqrt(nearest), small=step(post,quay);
 float contact=1.-smoothstep(.07,.68+small*.13,d);
 float penumbra=1.-smoothstep(.40,shoreContactWidth,d);
 // Under the bright surface, suppress the part in direct contact with the walls,
 // then leave some surface sheen. Post contact is round and weaker than a full quay.
 c*=1.-(.32*contact+.27*penumbra)*mix(1.,.82,small);
 c+=vec3(.009,.019,.022)*contact*(.50+.50*fres);

 // Existing wave phase, not a separate fixed stripe: fragments broaden where a
 // wave reaches the obstruction. Keep both edges of the driving lane clean.
 float level=clamp(ripple*.84+swell*.43-.22,0.,1.);
 float crest=.39+level*.43+.072*sin(ps.y*1.15+ps.x*.71+clock*.66);
 float thin=abs(d-crest);
 float lineAA=.035+max(0.,dist-12.)*.0016;
 float band=1.-smoothstep(.048,.16+min(.13,lineAA),thin);
 float flecks=smoothstep(.44,.86,level)*(.65+.35*abs(sin(ps.y*2.41+ps.x*1.71+clock*.8)));
 float foam=band*flecks*mix(.68,.91,small)*(1.-smoothstep(38.,93.,dist));
 vec3 foamColor=mix(vec3(.70,.78,.75),vec3(.72,.81,.82),mist);
 return mix(c,foamColor,foam*.54);
}
