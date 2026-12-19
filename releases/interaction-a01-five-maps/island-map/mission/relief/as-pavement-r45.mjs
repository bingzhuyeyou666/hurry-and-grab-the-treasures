// Render-only pavement coordinates from the original road vertices.
export const PAVEMENT45=Object.freeze({from:331,to:422,enter:341,exit:416,scale:64,width:320,height:2048});
export function pavementWeight45(s){
 const smooth=(lo,hi,x)=>{const q=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));return q*q*(3-2*q)};
 return smooth(PAVEMENT45.from,PAVEMENT45.enter,s)*(1-smooth(PAVEMENT45.exit,PAVEMENT45.to,s));
}
export function pavementBuffer45(count,samples){
 const data=new Int16Array(count*2).fill(-1);
 for(const [i,cross,station] of samples){
  if(!Number.isInteger(i)||i<0||i>=count||cross<0||cross>1||!Number.isFinite(station))throw RangeError('AS pavement coordinate outside known road');
  data[2*i]=Math.round(cross*2048);data[2*i+1]=Math.round(station*PAVEMENT45.scale);
 }
 return data;
}
export const pavement45Declarations="uniform sampler2D pavement45Atlas; uniform float pavement45Active; varying vec2 route45;";
export const pavement45Fragment=`
 if(pavement45Active>.5&&route45.x>=0.&&route45.y>${PAVEMENT45.from}.&&route45.y<${PAVEMENT45.to}.){
  float mask=smoothstep(${PAVEMENT45.from}.,${PAVEMENT45.enter}.,route45.y)*(1.-smoothstep(${PAVEMENT45.exit}.,${PAVEMENT45.to}.,route45.y));
  float along45=(route45.y-${PAVEMENT45.from}.)/${PAVEMENT45.to-PAVEMENT45.from}.;
  vec4 paving45=texture2D(pavement45Atlas,vec2(route45.x,mix(.5,1775.5,along45)/2048.));
  // Sample another region of the same packed texture, using unwrapped
  // gradients so derivatives do not spike across the tiny world repeats.
  float close45=1.-smoothstep(9.,31.,d);
  vec2 grainSpace45=vec2(.83*p.x-.34*p.z,.34*p.x+.83*p.z);
  vec2 dh45=dFdx(grainSpace45)*vec2(312./320.,248./2048.);
  vec2 dv45=dFdy(grainSpace45)*vec2(312./320.,248./2048.);
  float fine45=0.;
  if(close45>.001){
   vec2 grainUV45=(vec2(4.,1796.)+fract(grainSpace45)*vec2(312.,248.))/vec2(320.,2048.);
   vec2 mineral45=textureGrad(pavement45Atlas,grainUV45,dh45,dv45).rg;
   fine45=(mineral45.r-.5)*.52+(mineral45.g-.57)*.022;
  }
  float dryGloss=pow(max(0.,dot(normal,normalize(light-v))),mix(90.,9.,paving45.g))*(1.-paving45.g);
  float granule=mix(.50,paving45.b,1.-smoothstep(11.,31.,d));
  vec3 material45=vec3(.91,.913,.904)*(paving45.r*.88+.015);
  material45*=mix(vec3(.78,.84,.92),vec3(1.045,1.012,.986),cloudshade);
  material45*=.82+granule*.33;
  material45+=vec3(.97,1.005,1.025)*fine45*close45;
  material45+=vec3(.94,.92,.85)*dryGloss*.091*(1.-rain)*(1.-snow);
  float graz=pow(1.-clamp(abs(v.y),0.,1.),4.);
  material45+=mix(vec3(.060,.069,.084),vec3(.084,.102,.131),1.-paving45.g)*graz;
  c=mix(c,material45,mask*.91);
  cover=mix(cover,clamp(.78-(.81-paving45.g)*1.06,.18,.94),mask*.86);
 }
`;
