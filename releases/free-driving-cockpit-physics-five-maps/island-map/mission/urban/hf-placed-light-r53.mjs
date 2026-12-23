// R53. Static source geometry only: conservative oriented envelopes from
// the already placed district buildings. Both receivers use this same field.
// RGBA = diffuse sky occlusion, wall contact, sunward horizon, sunward softness.
// Three absolute heights stacked vertically. The explicit bounds make this a
// local transfer function, never a screen-space effect or a change of weather.
export const COURT_LIGHT53=Object.freeze({x:493.5,z:326.5,cell:.42,w:206,h:153,y:[2.72,4.30,7.05]});
const S=COURT_LIGHT53,C=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const dirs=Array.from({length:16},(_,i)=>{
 const a=(i+.5)*Math.PI/8;return [Math.cos(a),Math.sin(a)];
});
const SUN_A=Math.atan2(-.66,.79);
const sunDirs=[-.095,0,.095].map(k=>[Math.cos(SUN_A+k),Math.sin(SUN_A+k)]);
const encodeH=t=>C(t/(1+t));
const smooth=(a,b,x)=>{let u=C((x-a)/(b-a));return u*u*(3-2*u);};

// Ray enters the two-dimensional oriented slab. Horizontal division and
// half-open parallel handling keep the bake stable on grid-aligned plots.
export function rayBox53(u,v,dx,dz,w,d,maxDistance=14){
 let start=0,end=maxDistance;
 if(Math.abs(dx)<1e-8){if(Math.abs(u)>w)return Infinity;}
 else{const a=(-w-u)/dx,b=(w-u)/dx;start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b));}
 if(Math.abs(dz)<1e-8){if(Math.abs(v)>d)return Infinity;}
 else{const a=(-d-v)/dz,b=(d-v)/dz;start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b));}
 return end>=start?start:Infinity;
}
export function bakeCourtLight53(placed,setting=S){
 const {x,z,w,h,cell,y}=setting;
 const roof=placed.map(p=>({...p,c:Math.cos(p.angle),s:Math.sin(p.angle),W:p.width*.50,D:p.depth*.50,pad:p.top+.026}));
 const data=new Uint8Array(w*h*4*y.length),delta=new Float64Array(dirs.length*y.length),
   sun=new Float64Array(3*y.length),contact=new Float64Array(y.length);
 const encode=(i,v)=>{data[i]=Math.round(C(v)*255);};
 let open=0,affected=0,directSamples=0,contactPeak=0,skyPeak=0;
 for(let iz=0;iz<h;iz++)for(let ix=0;ix<w;ix++){
  const X=x+(ix+.5)*cell,Z=z+(iz+.5)*cell;
  delta.fill(0);sun.fill(0);contact.fill(0);
  for(const b of roof){
   const xx=X-b.x,zz=Z-b.z;
   if(Math.max(Math.abs(xx),Math.abs(zz))>19.5)continue;
   const u=xx*b.c-zz*b.s,v=zz*b.c+xx*b.s;
   const distance=Math.hypot(Math.max(0,Math.abs(u)-b.W),Math.max(0,Math.abs(v)-b.D));
   if(distance>16)continue;
   for(let j=0;j<y.length;j++){
    // Contact is localized to real footings, not a uniform rectangle painted
    // on the grass. A high facade cannot receive "ground" contact.
    const base=smooth(b.bottom-.43,b.bottom+.18,y[j])*(1-smooth(b.pad+.05,b.pad+1.46,y[j]));
    contact[j]=Math.max(contact[j],base*(1-smooth(.15,1.68,distance)));
   }
   for(let i=0;i<dirs.length+3;i++){
    const [a,d]=i<dirs.length?dirs[i]:sunDirs[i-dirs.length];
    const reach=i<dirs.length?13.6:16.;
    const hit=rayBox53(u,v,a*b.c-d*b.s,a*b.s+d*b.c,b.W,b.D,reach);
    if(!Number.isFinite(hit))continue;
    const r=Math.max(.31,hit);
    const fall=(1-smooth(reach-4.2,reach,hit));
    for(let j=0;j<y.length;j++){
     if(y[j]<b.bottom-.8||y[j]>b.newTop)continue;
     // Limit a conservative roof envelope where shallow rays leave its top.
     const H=Math.max(0,b.newTop-y[j]-.10)/r*fall;
     if(i<dirs.length){
      const k=j*dirs.length+i;delta[k]=Math.max(delta[k],H);
     }else{const k=j*3+i-dirs.length;sun[k]=Math.max(sun[k],H);}
    }
   }
  }
  for(let j=0;j<y.length;j++){
   let sky=0;
   for(let a=0;a<dirs.length;a++){
    const slope=delta[j*dirs.length+a];
    sky+=slope*slope/(1+slope*slope)/dirs.length;
   }
   const k=4*(ix+(iz+j*h)*w);
   const D=[sun[j*3],sun[j*3+1],sun[j*3+2]];
   const core=encodeH(D[1]),spread=encodeH(Math.max(...D))-encodeH(Math.min(...D));
   encode(k,sky);encode(k+1,contact[j]);encode(k+2,core);encode(k+3,spread);
   if(data[k]||data[k+1]||data[k+2])affected++;else open++;
   if(core>.26)directSamples++;
   skyPeak=Math.max(skyPeak,sky);contactPeak=Math.max(contactPeak,contact[j]);
  }
 }
 return {data,stats:{receivers:[w,h,y.length],bytes:data.length,plots:placed.length,open,affected,directSamples,skyPeak,contactPeak}};
}
const G=n=>Number.isInteger(n)?n+'.':String(n);
const {x,z,cell,w,h,y}=S;
export const courtLight53GLSL=/* glsl */`
 uniform sampler2D courtLightField53;
 uniform float courtLightReady53;
 float hfArea53(vec3 q){
  vec2 r=(q.xz-vec2(${G(x)},${G(z)}))/vec2(${G(w*cell)},${G(h*cell)});
  return smoothstep(0.,.085,min(min(r.x,r.y),min(1.-r.x,1.-r.y)))*
     (1.-smoothstep(7.65,10.05,q.y))*smoothstep(1.45,2.48,q.y)*courtLightReady53;
 }
 vec4 hfAt53(vec3 q){
  vec2 r=clamp((q.xz-vec2(${G(x)},${G(z)}))/${G(cell)}-.5,vec2(0.),vec2(${G(w-1)},${G(h-1)}));
  float h=q.y<${G(y[1])}?smoothstep(${G(y[0])},${G(y[1])},q.y):1.+smoothstep(${G(y[1])},${G(y[2])},q.y);
  float i=min(1.,floor(h));
  vec2 uv=(r+.5+vec2(0.,i*${G(S.h)}))/vec2(${G(w)},${G(S.h*3)});
  return mix(texture2D(courtLightField53,uv),texture2D(courtLightField53,uv+vec2(0.,.333333333)),h-i);
 }
 float hfDirect53(vec4 f,vec3 sun){
  float q=max(0.,sun.y)/max(.001,length(sun.xz));q=q/(1.+q);
  float edge=.047+.22*f.a;
  return smoothstep(q-edge,q+edge,f.b);
 }
`;
// Modify reflected terms before tone mapping and before the existing R32 air
// expression. Preserve inherited custom program, VARYINGS and fog exactly.
export function applyCourtFacade53(mat,u){
 const original=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey.bind(mat);
 mat.onBeforeCompile=(s,...rest)=>{
  original(s,...rest);
  for(const k of ['courtLightField53','courtLightReady53'])s.uniforms[k]=u[k];
  s.fragmentShader=courtLight53GLSL+s.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
   vec3 outward53=inverseTransformDirection(normal,viewMatrix);
   // The facade contains recessed frames inside the conservative casting box.
   // Look from the street-facing plane, rather than occlude the reveal twice.
   vec3 receiver53=streetW+outward53*mix(.29,.57,1.-abs(outward53.y));
   float amount53=hfArea53(receiver53);
   if(amount53>.0001){
    vec4 field53=hfAt53(receiver53);
    float diffuse53=min(.48,field53.r*.78+field53.g*.17);
    float front53=max(0.,dot(outward53,district_light));
    // Sky access cannot remove direct light. Only an actual sunward roof
    // silhouette dims direct incidence. Open faces keep the old response.
    reflectedLight.indirectDiffuse*=vec3(1.)-vec3(1.,.90,.72)*(diffuse53*amount53);
    reflectedLight.directDiffuse*=1.-amount53*hfDirect53(field53,district_light)*
        smoothstep(0.,.25,front53)*(.76-.43*district_mist);
   }
  `);
 };
 mat.customProgramCacheKey=()=>key()+'+placed-sky-r53';
}
