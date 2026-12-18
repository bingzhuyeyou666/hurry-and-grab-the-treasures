uniform sampler2D harborColor,harborDepth,harborMirror;
uniform mat4 harborPV,harborInvProj,harborCam,harborMirrorPV;
uniform float harborEnabled,harborMirrorOn;
uniform vec2 harborSize,harborMirrorSize;
vec3 harborUnproject(vec2 uv,float depth){
 vec4 q=harborInvProj*vec4(uv*2.-1.,depth*2.-1.,1.);
 return (harborCam*vec4(q.xyz/q.w,1.)).xyz;
}
vec2 harborUV(mat4 pv,vec3 q){
 vec4 z=pv*vec4(q,1.);
 return z.xy/max(.001,z.w)*.5+.5;
}
float harborEdge(vec2 q){return smoothstep(.002,.041,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));}
vec3 fromDisplay(vec3 c){return pow(max(vec3(0.),c),vec3(2.2));}
vec3 toDisplay(vec3 c){return pow(max(vec3(0.),c),vec3(1./2.2));}
vec4 harborBlend(vec3 p,vec3 normal,vec3 view,vec2 ripple,float dist,vec3 waterTone,vec3 skyTone){
 float region=(1.-smoothstep(28.,51.,distance(p.xz,vec2(751.,434.))))*(1.-smoothstep(33.,72.,dist));
 if(region<.003)return vec4(waterTone,0.);
 vec2 uv=gl_FragCoord.xy/harborSize;
 float raw=texture2D(harborDepth,uv).r;
 vec3 first=harborUnproject(uv,min(.99998,raw));
 float alive=step(raw,.99998)*step(first.y,-.012)*smoothstep(.04,.13,length(first-p));
 vec3 col=fromDisplay(waterTone);
 if(alive>.002){
  vec3 into=refract(-view,normal,1./1.333);
  float probe=clamp((p.y-first.y)/max(.18,-into.y),.06,8.5);
  vec2 warp=uv+clamp(harborUV(harborPV,p+into*probe)-uv,vec2(-.081),vec2(.081))*.85;
  vec2 dUV=clamp(warp,.003,.997);
  float measured=texture2D(harborDepth,dUV).r;
  vec3 hit=harborUnproject(dUV,min(.99998,measured));
  float merge=harborEdge(warp)*step(measured,.99998)*step(hit.y,-.012)*smoothstep(.03,.18,length(hit-p));
  float distanceWater=mix(length(first-p),length(hit-p),merge);
  vec3 hitLight=mix(texture2D(harborColor,uv).rgb,texture2D(harborColor,dUV).rgb,merge);
  vec3 T=exp(-distanceWater*vec3(.86,.40,.215));
  vec3 scattering=vec3(.019,.126,.147)+(max(0.,dot(into,-light))*.022)*vec3(.55,.78,.68);
  vec3 absorbed=hitLight*T+scattering*(1.-T);
  col=mix(col,absorbed,alive*(.98-.60*mist));
 }
 vec3 mirrored=fromDisplay(skyTone);float oc=0.;
 if(harborMirrorOn>.5){
  vec2 pos=harborUV(harborMirrorPV,vec3(p.x,0.,p.z))+
   ripple*vec2(-.087,.071)*(1.-smoothstep(22.,65.,dist));
  vec2 stepUV=1./harborMirrorSize;
  vec4 M=texture2D(harborMirror,pos)*.55;
  M+=texture2D(harborMirror,pos+vec2(stepUV.x*2.0,stepUV.y))*.225;
  M+=texture2D(harborMirror,pos-vec2(stepUV.x*1.4,stepUV.y*1.2))*.225;
  oc=M.a*harborEdge(pos);
  mirrored=mix(mirrored,M.rgb/max(.18,M.a),oc*(1.-.57*mist));
 }
 float g=1.-clamp(dot(view,normal),0.,1.);
 float fresnel=.0205+.9795*pow(g,5.);
 float w=mix(fresnel, .058+.64*g*g, oc*.88);
 vec3 result=mix(col,mirrored,w);
 return vec4(toDisplay(result), region*max(alive,oc));
}
