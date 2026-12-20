// The real AS route center at the sample is near z=248..252, y=3.
// Bounded pockets occupy the north cut and the south wet slopes; none is a
// sheet attached to the eye. Rendering and its CPU proof share constants.
const pocket=(center,extent,density,shear=[0,0])=>Object.freeze({center:Object.freeze(center),extent:Object.freeze(extent),density,shear:Object.freeze(shear)});
export const VALLEY_POCKETS=Object.freeze([
 pocket([377.8,8.38,240.25],[33.0,2.95,5.95],.0490,[.028,-.092]),
 pocket([403.6,6.43,262.4],[45.2,3.32,8.37],.0504,[.032,.088]),
 pocket([436.0,16.7,235.1],[40.7,7.60,12.5],.0214),
 pocket([466.5,15.0,279.8],[55.3,9.75,16.85],.0186)
]);
export const AIR_CLEAR_NEAR=19.2, AIR_DENSITY_CAP=.535;
const sat=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{const a=sat(x);return a*a*(3-2*a)};
const inner=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
export function valleyAirWeight(player,stage,weather,span){
 if(stage!=='land'||weather!==2||player?.road!=='AS'||!Number.isFinite(player.cursor))return 0;
 const station=player.reverse&&Number.isFinite(span)?span-player.cursor:player.cursor;
 return smooth((station-336)/25)*smooth((475-station)/32);
}
export function rayBankColumn(eye,direction,end,volume,near=AIR_CLEAR_NEAR){
 const [m,n]=volume.shear||[0,0], W=eye.map((v,i)=>v-volume.center[i]);
 const a=[direction[0],direction[1]-m*direction[0]-n*direction[2],direction[2]].map((v,i)=>v/volume.extent[i]);
 const o=[W[0],W[1]-m*W[0]-n*W[2],W[2]].map((v,i)=>v/volume.extent[i]);
 const A=inner(a,a),B=inner(a,o),C=inner(o,o)-1,D=B*B-A*C;
 if(D<=0||A<=1e-12||end<=near)return 0;
 const mid=-B/A,half=Math.sqrt(D)/A,l=Math.max(near,mid-half),r=Math.min(end,mid+half);
 if(r<=l)return 0;
 const u=(l-mid)/half,v=(r-mid)/half;
 return volume.density*Math.max(0,(D/A)*half*((v-u)-(v*v*v-u*u*u)/3));
}
export function valleyOpticalDepth(eye,target,weight=1,near=AIR_CLEAR_NEAR){
 const span=target.map((v,i)=>v-eye[i]),len=Math.hypot(...span);
 if(weight<=0||len<=near)return 0;
 const u=span.map(x=>x/len);
 return Math.min(AIR_DENSITY_CAP,weight*VALLEY_POCKETS.reduce((s,v)=>s+rayBankColumn(eye,u,len,v,near),0));
}
const glslNumber=x=>Number.isInteger(x)?x+'.':String(x);
const vec3=a=>'vec3('+a.map(glslNumber).join(',')+')';
const vec2=a=>'vec2('+a.map(glslNumber).join(',')+')';
export const valleyAirFragment=/* glsl */`
uniform float valleyAirWeightR36;
float bankColumn36(vec3 e,vec3 v,float d,vec3 ctr,vec3 axes,vec2 shear){
 vec3 o=e-ctr,a=v;
 o.y-=dot(o.xz,shear);a.y-=dot(a.xz,shear);
 o/=axes;a/=axes;
 float A=dot(a,a),B=dot(a,o),C=dot(o,o)-1.0;
 float D=B*B-A*C;
 if(D<=0.0||A<=1e-12)return 0.0;
 float middle=-B/A,halfSpan=sqrt(D)/A;
 float left=max(${glslNumber(AIR_CLEAR_NEAR)},middle-halfSpan),right=min(d,middle+halfSpan);
 if(right<=left)return 0.0;
 float u=(left-middle)/halfSpan,w=(right-middle)/halfSpan;
 return max(0.0,(D/A)*halfSpan*((w-u)-(w*w*w-u*u*u)*.333333333));
}
vec3 displayLinear36(vec3 c){
 c=clamp(c,0.0,1.0);
 return mix(c*.07739938,pow((c+.055)*.9478673,vec3(2.4)),step(vec3(.04045),c));
}
vec3 linearDisplay36(vec3 c){
 c=max(vec3(0.0),c);
 return mix(c*12.92,1.055*pow(c,vec3(.416666667))-.055,step(vec3(.0031308),c));
}
vec3 valleyAir36(vec3 authored,vec3 end){
 if(valleyAirWeightR36<.0001)return authored;
 vec3 u=end-cameraPosition;
 float d=length(u);
 if(d<=${glslNumber(AIR_CLEAR_NEAR)})return authored;
 vec3 v=u/d;
 // One parabolic density integral per intersected bounded pocket.
 float nearTau=0.0,farTau=0.0;
 ${VALLEY_POCKETS.map((p,i)=>`${i<2?'nearTau':'farTau'} += ${glslNumber(p.density)}*bankColumn36(cameraPosition,v,d,${vec3(p.center)},${vec3(p.extent)},${vec2(p.shear)});`).join(' ')}
 float optical=nearTau+farTau;
 float tau=min(${glslNumber(AIR_DENSITY_CAP)},optical*valleyAirWeightR36);
 if(tau<.0005)return authored;
 float T=exp(-tau);
 float forward=pow(max(0.0,dot(v,light)),5.0);
 // A cooler shadow-side shelf and a paler open-air pocket can overlap.
 // Color is extinction-weighted before final composition, not a new grade.
 vec3 lee=mix(haze,zen,.54)*vec3(.91,.95,1.0)+sunc*(.021+.065*forward);
 vec3 open=mix(originalHaze,horizon,.42)*vec3(.94,.985,1.0)+sunc*(.022+.070*forward);
 vec3 lit=mix(lee,open,farTau/max(.001,optical));
 return linearDisplay36(T*displayLinear36(authored)+(1.0-T)*displayLinear36(lit));
}
`;
