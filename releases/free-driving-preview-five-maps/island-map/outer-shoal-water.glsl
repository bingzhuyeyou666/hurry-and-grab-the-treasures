uniform sampler2D shoreSigned;
uniform vec4 shoreBounds;
uniform vec2 shoreScale;
uniform float shoreSwashOn;
vec3 outsideSwash(vec2 q,float reach,float T,float crest,float waterY,float leaf,float run,float quality){
 if(shoreSwashOn<.5||reach>71.||abs(q.x-921.)>34.||abs(q.y-515.)>21.)return vec3(0.);
 vec2 uv=((q-shoreBounds.xy)*4.+.5)/shoreBounds.zw;
 float d=texture2D(shoreSigned,clamp(uv,vec2(0.),vec2(1.))).r*shoreScale.y+shoreScale.x;
 d+=clamp(waterY,-.19,.19);
 if(d<-.035||d>1.01)return vec3(0.);
 float width=clamp(fwidth(d),.031,.21);
 vec2 rel=q-vec2(921.,515.);
 float side=n(rel*vec2(.21,.147));
 float knot=n(rel*vec2(.74,.53));
 float speed=mix(.59,.78,smoothstep(.18,.82,side));
 float phase=fract(T*speed+side*.65+rel.x*.032-rel.y*.054+knot*.12);
 // The same advancing front lands later at neighbouring shore segments.
 // The pale bubbly retreat behind it is a distinct, slower-decaying phase.
 float arrival=smoothstep(.04,.15,phase)*(1.-smoothstep(.41,.60,phase));
 float advance=mix(.83,.115,smoothstep(.025,.53,phase))+.12*(knot-.5);
 float lip=(1.-smoothstep(.018+width*.29,.105+width*.65,abs(d-advance)))*arrival;
 float returnRim=.09+.57*smoothstep(.51,.98,phase)+.055*knot;
 float lace=(1.-smoothstep(.060+width*.13,.245+width*.32,abs(d-returnRim)));
 float backwash=smoothstep(.39,.60,phase)*(1.-smoothstep(.76,.98,phase))*lace;
 float grain=quality>.5?n(q*vec2(11.4,17.3)+vec2(.55,-.19)*T):leaf;
 float holes=smoothstep(.36,.75,knot*.51+grain*.36+run*.13);
 float undertow=smoothstep(.17,.67,knot*.46+leaf*.54);
 float points=smoothstep(.50,.86,grain*.73+run*.27);
 float gaps=smoothstep(.24,.71,knot*.68+side*.22+leaf*.10);
 float white=(lip*(.62+.19*crest)*(.34+.66*gaps)+backwash*.64*points)*holes;
 float footprint=(1.-smoothstep(.16,.98,d))*(.72+.28*undertow);
 float rangeMask=1.-smoothstep(28.,71.,reach);
 return vec3(white*rangeMask*(.82+.18*quality),footprint*rangeMask,backwash*rangeMask);
}
