// Original island A visible slab: shared rendering and actual local support.
// Dimensions are fictional game units. The shoulder decoration, road, boarding
// path and other runways retain their original geometry and behavior.
export const airfield49=Object.freeze({x:192,z:310,hw:1.95,halfLength:27.5,deck:2.81,
 face:12.10,edge:12.26,parking:12.42,outer:12.58,grit:12.73});
// The original visible Box top, same corners and diagonal as land.js box().
export function whiteTowerRunwayTop(){
 const {x,z,hw,halfLength,deck}=airfield49;
 return [[x-hw,deck,z-halfLength],[x+hw,deck,z-halfLength],
  [x+hw,deck,z+halfLength],[x-hw,deck,z+halfLength]];
}

const clamp=t=>Math.min(Math.max(t,0),1);
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
export function airfieldShoulder(d){
 return 1-ease((d-15)/19);
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export const shoulderPolys49=Object.freeze([
 // The small west boarding turnout follows the actual on-foot handoff.
 // No equivalent turnoff on the east: its green verge and tree roots stay intact.
 {kind:'pad',poly:[[190.05,293.30],[190.05,314.74],[188.34,312.99],[185.66,308.12],[185.75,301.21],[187.42,296.89]]},
 {kind:'west',poly:[[190.05,282.5],[190.05,337.5],[189.54,336.99],[189.54,283.01]]},
 {kind:'east',poly:[[194.52,283.07],[194.52,336.93],[193.95,337.5],[193.95,282.5]]},
]);
export function triangleClip49(a,shape){
 let list=a;
 const poly=shape.poly;
 for(let i=0;i<poly.length;i++){
  const left=poly[i],right=poly[(i+1)%poly.length],next=[];
  for(let j=0;j<list.length;j++){
   const u=list[j],v=list[(j+1)%list.length],c=cross(left,right,u),d=cross(left,right,v);
   if(c>=-1e-10)next.push(u);
   if((c<0)!==(d<0)){
    const f=c/(c-d);
    next.push([u[0]+f*(v[0]-u[0]),u[1]+f*(v[1]-u[1])]);
   }
  }
  list=next;if(list.length<3)break;
 }
 return list;
}
const fracture=(p,axis)=>{
 const u=p[0],v=p[1];
 return Math.abs(axis-u)<=.001?0:Math.sin((u+.23*v)*2.4)*.0013;
};
export function shoulders49(ground){
 const f=airfield49,mesh=[];
 for(const part of shoulderPolys49){
  const poly=part.poly,pad=part.kind==='pad',west=part.kind==='west';
  const lim=i=>[Math.floor(Math.min(...poly.map(p=>p[i]))),Math.ceil(Math.max(...poly.map(p=>p[i])))];
  const [L,R]=lim(0),[U,D]=lim(1);
  for(let x=L;x<R;x++)for(let z=U;z<D;z++){
   // Register every rendered face with the original elevation triangle.
   // This avoids green pieces piercing an approximation to that triangle.
   const points=[[x,z],[x+1,z],[x+1,z+1],[x,z+1]];
   for(const ids of [[0,1,2],[0,2,3]]){
    const list=triangleClip49(ids.map(i=>points[i]),part);
    if(list.length<3)continue;
    for(let t=1;t<list.length-1;t++){
     const ps=[list[0],list[t],list[t+1]];if(Math.abs(cross(...ps))<1e-8)continue;
     const un=pad?190.05:west?190.05:193.95;
     const h=ps.map(q=>{
      const base=ground(...q),fitted=pad?0:1-ease(Math.abs(q[0]-un)/(west?.50:.55));
      // The west separately clipped turnout remains just underneath the narrow
      // actual edge bevel, avoiding two coplanar skin faces.
      const foot=pad?.010:west?.025:.023;
      const lift=foot+fracture(q,un);
      return [q[0],base+lift+fitted*Math.max(0,f.deck-base-lift),q[1]];
     });
     mesh.push({v:h.reverse(),color:pad?0x8c8b80:0xa19f90,kind:pad?f.parking:f.edge});
    }
   }
  }
 }
 return mesh;
}
export const runway49Declarations='uniform sampler2D concrete49;uniform float runway49Ready;';
export const runway49Fragment=`
 // The airfield geometry uses only this reserved kind and the usual shadow,
 // light, fog, ambient and cloud logic below. No global tint or new pass.
 float hubFloor=step(12.36,k)*(1.-step(12.66,k));
 float atShoulder=step(12.20,k), outer=step(12.66,k);
 float turf=step(12.68,k);
 vec2 xy=p.xz-vec2(192.,310.);
 vec2 uv=vec2(xy.x*.87+xy.y*.14,xy.y*.76-xy.x*.23);
 vec3 real49=vec3(.51,.71,.88);
 if(runway49Ready>.5)real49=texture2D(concrete49,uv).rgb;
 float speckle=real49.r-.5;
 float irregular=n(xy*vec2(.77,.36));
 float mortarDistance=min(abs(fract((xy.x+.44)/1.31)-.5)*1.31,abs(fract((xy.y+.17)/2.36)-.5)*2.36);
 float ink=max(.0035,.67*fwidth(mortarDistance));
 float seam=(1.-smoothstep(.004,.016+ink,mortarDistance))*(1.-smoothstep(27.,98.,d));
 float oldPass=n(xy*vec2(1.85,.17));
 float stain=smoothstep(.32,.78,oldPass);
 float running=(1.-smoothstep(.33,.76,abs(abs(xy.x)-.68)))*
     smoothstep(.25,.72,n(vec2(xy.x*9.,xy.y*.28)));
 float edgeFade=smoothstep(1.54,1.95,abs(xy.x));
 float mineral49=(.99+.32*speckle-.10*(1.-real49.b))*mix(.81,1.10,irregular);
 vec3 main49=mix(vec3(.298,.318,.342),vec3(.393,.412,.418),stain);
 main49*=1.-.08*running+.12*edgeFade;
 vec3 shoulder49=c*(1.03-.065*stain);
 shoulder49=mix(shoulder49,vec3(.422,.406,.372),outer*.54);
 vec3 integrated=mix(main49,shoulder49,atShoulder);
 integrated*=mineral49*(1.-(0.13*hubFloor+.070*(1.-hubFloor))*seam);
 if(turf>.5)integrated=mix(integrated,vec3(.388,.42,.27),.30+.26*irregular);
 float grazing=pow(1.-clamp(abs(v.y),0.,1.),4.);
 integrated=mix(integrated,integrated*(1.-.28*rain)+vec3(.046,.051,.064)*(1.-real49.g)*grazing,.59);
 c=integrated*mix(vec3(.77,.81,.88),vec3(1.062,1.04,1.),cloudshade);
 cover=mix(.11,.67,turf);
`;
