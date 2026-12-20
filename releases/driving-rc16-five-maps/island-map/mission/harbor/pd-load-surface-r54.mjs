import {trestleCargo54} from './r54-assets/cargo-geometry.generated.mjs';

// Fitted onto the existing terminal slab; not new colliders. The old flat red
// decorative boxes leaned across the PD lane and on top of its existing rail.
export const PD_LOAD54=Object.freeze([
 ['west-A',744.80,423.72,.09,.39,.27,.205],['west-B',744.80,424.68,.04,.24,.34,.355],
 ['west-C',744.80,425.64,.02,.36,.26,.196],['west-D',744.80,426.60,-.025,.33,.37,.367],
 ['east-A',757.48,421.10,-.02,.38,.28,.207],['east-B',757.48,422.08,.034,.25,.30,.39],
 ['east-C',757.48,423.10,-.019,.37,.34,.258],['east-D',757.48,424.08,.016,.38,.29,.224],
 ['east-transfer',754.74,423.34,.04,.39,.31,.223],['west-transfer',747.38,425.18,-.04,.29,.36,.357]
].map(([name,x,z,angle,r,g,b])=>Object.freeze({name,x,z,angle,rgb:[r,g,b]})));
export const BOX54=Object.freeze({width:2.22,depth:.72,y:2.986,height:.66}); // world units, like previous dock cargo
export function appendPDLoad54(append){
 const bytes=Uint8Array.from(atob(trestleCargo54),c=>c.charCodeAt(0));
 const src=new DataView(bytes.buffer),S=65534,W=BOX54,read=(i,k)=>src.getUint16(i+k*2,true);
 for(const o of PD_LOAD54){
  const C=Math.cos(o.angle),S0=Math.sin(o.angle);
  for(let i=0;i<src.byteLength;i+=12){
   const X=(read(i,2)/S-.5)*W.width, Z=(read(i,0)/S-.5)*W.depth,
         y=W.y+read(i,1)/S*W.height;
   const body=read(i,5)===0;
   const shade=.73+.16*(y-W.y)/W.height;
   const c=o.rgb.map(s=>s*shade*(body?1:.55));
   append([o.x+X*C+Z*S0,y,o.z+Z*C-X*S0],c,body?15.61:15.74,
    body?[2048*read(i,3)/S,64*read(i,4)/S]:null);
  }
 }
 return {fitted:PD_LOAD54.length,facesPer:664,oldBoxReference:14,collidersChanged:0};
}
export const cargo54Declarations=/* glsl */`
uniform sampler2D cargo54Diffuse;uniform float cargo54Ready;
float joint54(float x,float spacing,float halfWidth,float d){
 float rr=abs(fract(x/spacing+.5)-.5)*spacing;
 return (1.-smoothstep(halfWidth,halfWidth+max(.006,fwidth(rr)*.60),rr))*(1.-smoothstep(37.,90.,d));
}
vec3 transferDeck54(vec3 old,vec3 p,vec3 v,float d){
 vec2 uv=p.xz-vec2(741.5,419.5);
 // Slab size follows the working faces and near set-down slots; original side
 // walls, concrete barriers, water and handoff landing remain separate.
 float seam=max(.78*joint54(uv.x-.22,2.88,.019,d),joint54(uv.y-.11,2.23,.021,d));
 vec2 cells=floor((uv+vec2(1.22,1.005))/vec2(2.88,2.23));
 float panel=n(cells*1.92+vec2(.43,.39));
 float cloud=.66*n(uv*.61)+.34*n(uv*2.61);
 vec3 mat=mix(vec3(.383,.365,.336),vec3(.635,.596,.523),.35+.44*panel+.14*cloud);
 if(runway49Ready>.5){
  vec3 existing=texture2D(concrete49,uv*vec2(.66,.94)).rgb;
  float q=dot(existing,vec3(.29,.50,.21));
  mat*=.75+.54*q;
 }
 // Shuttle paths point toward the two actual lifting bays, not into the sea.
 float landside=1.-smoothstep(7.82,10.42,uv.y);
 float track=1.-smoothstep(.10,.24,abs(abs(p.x-(751.5+(p.x>=751.5?3.1:-3.55)))-.49+.068*sin(uv.y*.55)));
 mat*=1.-(.065+.075*cloud)*track*landside;
 mat*=1.-.36*seam;
 float film=pow(1.-abs(v.y),6.)*smoothstep(.41,.70,cloud)*rain;
 mat=mix(mat,mat*.77+vec3(.13,.16,.18)*film,.76*rain);
 return mix(old,mat,.86);
}
`;
export const cargo54Fragment=/* glsl */`
 if(k<15.30){
  c=transferDeck54(c,p,v,d);cover=.43;
 }else if(k<15.67){
  vec3 a=vec3(.56);
  if(cargo54Ready>.5)a=texture2D(cargo54Diffuse,route45).rgb;
  float g=dot(a,vec3(.57,.31,.12));
  // True source fittings/recesses and color atlas, no static fake labels.
  c=mix(a,vec3(g),.79)*(.39+c*.97)+c*.17;
  float facing=pow(max(0.,dot(normal,normalize(light-v))),7.);
  c+=facing*.045*vec3(.86,.94,1.);
  cover=smoothstep(.28,.77,normal.y);
 }else{
  c*=vec3(.67,.717,.74);cover=.31;
 }
`;
