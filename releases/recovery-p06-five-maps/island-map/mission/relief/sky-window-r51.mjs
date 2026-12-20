// Static geometry-derived irradiance visibility, not a tint map or a camera filter.
// GL and the offline generator use one contract, fixed to the original AS corridor.
export const SKY_WINDOW51=Object.freeze({minX:276,minZ:197,step:2.2,nx:77,nz:46,heightFloor:-4,heightSpan:92});
const {minX,minZ,step,nx,nz,heightFloor,heightSpan}=SKY_WINDOW51;
const spans=[2.4,3.7,5.4,7.9,11.4,16.2,22.8,31.5,43.7,58.7,76,98];
const dirs=Array.from({length:20},(_,i)=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10)]);
const sat=x=>Math.min(1,Math.max(0,x));
const smooth=(a,b,p)=>{const x=sat((p-a)/(b-a));return x*x*(3-2*x);};
export function windowWeight51(x,z){
 return smooth(276,304,x)*(1-smooth(415,443.2,x))*smooth(197,219,z)*(1-smooth(276,296,z));
}
export function visibleSky51(terrain,x,y,z) {
 let sky=0,exposure=0;
 for(const [u,v] of dirs){
  let angleT=0;
  for(const r of spans)angleT=Math.max(angleT,(terrain(x+u*r,z+v*r)-y)/r);
  const h=1/(1+angleT*angleT);
  sky+=h;
  // Directional stability from the open southern (+Z) ocean sector.
  // On even slopes the fill cannot flip with camera movement.
  exposure+=h*Math.max(0,v);
 }
 return [sky/dirs.length,exposure/6.313751514675044];
}
export function lightWindowAtlas51(terrain){
 const data=new Uint8Array(nx*nz*4);
 const byte=v=>Math.round(255*sat(v));
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
  const xw=minX+x*step,zw=minZ+z*step,Y=terrain(xw,zw);
  const [floor,ocean]=visibleSky51(terrain,xw,Y+.18,zw);
  const [high]=visibleSky51(terrain,xw,Y+8.10,zw);
  const i=(z*nx+x)*4;
  data.set([byte(floor),byte(high),byte((Y-heightFloor)/heightSpan),byte(ocean)],i);
 }
 return data;
}
export const skyWindow51=/* glsl */`
uniform sampler2D skyWindowAtlas51;
float windowWeight51(vec3 p){
 return smoothstep(276.,304.,p.x)*(1.-smoothstep(415.,443.2,p.x))*smoothstep(197.,219.,p.z)*(1.-smoothstep(276.,296.,p.z));
}
vec4 openSky51(vec3 p){
 vec2 uv=((p.xz-vec2(${minX}.,${minZ}.))/${step}+.5)/vec2(${nx}.,${nz}.);
 return texture2D(skyWindowAtlas51,uv);
}
vec3 ridgeGround51(vec3 initial,vec3 p,vec3 normal,vec4 lit,float d){
 // Weathering follows actual slope, coastal altitude and directional exposure.
 // No spot decals. The same former cliff and loam scans are now used as
 // continuous neighboring materials, including the bright segment before the bridge.
 float incline=1.-max(0.,normal.y);
 float drainage=n(p.xz*vec2(.23,.26));
 float soil=smoothstep(.24,.76,incline*.94+.29*drainage+.09*(1.-lit.a));
 float salt=smoothstep(.24,.68,incline)*smoothstep(.5,2.45,p.y)*(1.-smoothstep(7.,14.,p.y));
 vec3 organic=texture2D(loam,p.xz*.55).rgb;
 vec2 rockUV=vec2((p.x+p.z)*.26,(p.y+.18*p.z)*.33);
 vec3 stone=texture2D(cliff,rockUV).rgb;
 float coarse=n(p.xz*.093);
 // Stable broad leaf/soil contrast, plus detail that attenuates over distance.
 vec3 grass=mix(vec3(.25,.35,.173),vec3(.46,.53,.31),smoothstep(.19,.84,coarse*.72+drainage*.28));
 grass*=mix(vec3(.77,.85,.88),vec3(1.13,1.14,1.07),clamp(organic*1.34,0.,1.));
 vec3 dry=stone*vec3(.98,1.00,1.025)*(.87+.26*coarse);
 dry=mix(dry,vec3(.56,.535,.45),salt*.26);
 vec3 mixed=mix(grass,dry,soil*.94);
 // The pale native tidal margin is not a meadow. Let only the emerged
 // soil join the meadow; the old shore spectrum may receive light but is kept.
 float surfaceAmount=(1.-smoothstep(75.,152.,d))*smoothstep(.92,2.44,p.y);
 float grain=dot(organic,vec3(.2126,.7152,.0722));
 float detail=1.-smoothstep(26.,91.,d);
 mixed*=mix(1.,mix(.86,1.17,smoothstep(.27,.67,grain)),detail);
 // Keep original recognizable far silhouette & the authored ravine facets.
 return mix(initial,mixed,surfaceAmount*mix(.82,.44,soil)*(.97-smoothstep(10.,44.,p.y)*.39));
}
vec3 diffuseWindow51(vec3 base,vec3 old,float shading,float l,vec3 p,vec3 normal,vec4 window,float material){
 float above=p.y-(window.b*${heightSpan}.+${heightFloor}.);
 float sky=mix(window.r,window.g,smoothstep(.57,7.9,above));
 float yUp=max(0.,normal.y);
 // Sky and terrain fill are distinct from occluded direct sunlight. Nothing is
 // added to the shadow-map render, the sky dome, or any other map.
 float sunSeen=(1.-.89*shading)*(1.-.29*mist)*(1.-.38*rain);
 float dryDirect=(.25+.51*l)*sunSeen;
 vec3 key=mix(vec3(1.02,1.00,.95),vec3(1.08,.87,.67),evening*.60);
 vec3 skyHue=mix(vec3(.65,.78,.92),vec3(.79,.85,.91),mist*.62+rain*.17);
 vec3 bounce=mix(vec3(.43,.43,.355),vec3(.54,.48,.35),evening*.60);
 float fillSky=(.21+.39*sky)*(.62+.38*yUp);
 float fillGround=(.12+.13*window.a)*(1.-yUp*.79);
 vec3 separate=base*(key*dryDirect+skyHue*fillSky+bounce*fillGround);
 float preserve=material>.14&&material<.60?.68:1.;
 return mix(old,separate,.82*preserve);
}
`;
