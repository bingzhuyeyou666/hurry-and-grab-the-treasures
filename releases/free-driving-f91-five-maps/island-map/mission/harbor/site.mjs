export const HARBOR_ZONE=Object.freeze({x:751,z:433,landRadius:54,waterRadius:30,nearTerrain:58,drawMax:104,faceMax:110000});
export const moment=q=>Math.hypot(q.x-HARBOR_ZONE.x,q.z-HARBOR_ZONE.z);
export const considerPort=(stage,pos,grade,classic,reduce,enabled)=>enabled&&grade!=='low'&&!classic&&!reduce&&
 ['land','dock','sea','won','lost'].includes(stage)&&moment(pos)<HARBOR_ZONE.landRadius;
export const considerOptics=(stage,pos,show)=>show&&['sea','won','lost'].includes(stage)&&pos.y>.24&&pos.y<8&&moment(pos)<HARBOR_ZONE.waterRadius;
const power=(m)=>Math.min(1,Math.max(0,m));
const eased=m=>{const t=power(m);return t*t*(3-2*t)};
export function visualDepth(x,z,terrain){
 const floor=terrain(x,z);
 // Optical geometry only. The raised sand shoal does not enter Mission.
 const near=eased((484-z)/45)*eased((56-Math.abs(x-751))/48);
 const sediment=-.38-.075*Math.max(0,z-431)+Math.sin(x*.53+z*.21)*.10+Math.sin(z*.89-x*.23)*.09;
 return Math.max(-4.6,Math.min(-.115,Math.max(floor, -4.2+(sediment+4.2)*near)));
}
