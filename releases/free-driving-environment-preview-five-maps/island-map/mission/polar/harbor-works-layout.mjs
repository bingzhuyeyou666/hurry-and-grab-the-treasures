// Decorative inspection wharf. Fixed original shore-side footprint. Coordinates: station=-world z.
export const wharf=Object.freeze({x:37.05,s:165.55,angle:Math.atan2(1.65,2.19),lo:-16.4,hi:16.5,width:8.4,slabTop:.355});
export const pods=Object.freeze([
 {a:-13.2,l:4.5,w:3.25,h:2.28,z:.27,tone:0x536074},
 {a:-7.3,l:5.05,w:3.76,h:2.80,z:.53,tone:0x586174},
 {a:.0,l:6.75,w:4.55,h:3.68,z:.69,tone:0x556073},
 {a:8.1,l:5.00,w:3.60,h:2.51,z:.36,tone:0x546275},
 {a:13.45,l:3.85,w:3.30,h:1.89,z:.17,tone:0x4c586a}
].map(Object.freeze));
// Real waterline parts shared by the visible mesh and the free-water colliders.
export const wharfWaterSlab=Object.freeze({id:'harbor-works-slab',a:.05,y:.12,z:0,w:32.9,h:.47,d:8.30});
export const wharfWaterFenders=Object.freeze(Array.from({length:10},(_,i)=>Object.freeze({
 id:'harbor-works-fender-'+i,a:-14.75+i*3.22,y:.015,z:4.17,w:.42,h:.53,d:.22
})));
export const localToWorld=(a,y,z)=>{
 const C=Math.cos(wharf.angle),S=Math.sin(wharf.angle);return [wharf.x+a*C+z*S,y,-wharf.s-a*S+z*C];
};
export const serviceLights=Object.freeze(pods.map(o=>Object.freeze({
 x:o.a-.26,y:.355+o.h*.78,z:o.z+o.w/2+.28,floor:.355,
 reach:Math.max(2.55,o.h+1.23)
})));
export function fallsOnWharf(x,y,z,nx,ny,nz){
 // Local, fixed wall lamps; their louvers angle down and slightly toward the wall/deck.
 // This term contributes only to the wharf's own received direct diffuse lighting.
 let lit=0;
 for(const p of serviceLights){
  const dx=p.x-x,dy=p.y-y,dz=p.z-z;
  if(dy<.015||z<p.z-.44||z>4.2)continue;
  const d=Math.hypot(dx,dy,dz);
  if(d>=p.reach||d<.005)continue;
  const toward=(dy+.19*dz)/d, cosine=Math.max(0,(nx*dx+ny*dy+nz*dz)/d);
  const edge=Math.max(0,Math.min(1,(toward-.37)/.44));
  const reach=1-(d/p.reach)**2;
  lit+=cosine*edge*edge*reach*reach*1.8/(.54+.40*d*d);
 }
 return Math.min(1.25,lit);
}
