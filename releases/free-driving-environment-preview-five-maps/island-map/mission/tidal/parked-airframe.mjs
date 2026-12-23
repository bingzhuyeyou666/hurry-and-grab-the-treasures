// The fictional parked craft remains visible through apron/land. Reuse the
// same render-derived cells at its actual stopped pose, no start-line wall.
import R from '@dimforge/rapier3d-compat'
import {FIT_AIRFRAME} from './airframe-contact.mjs'
export function placeParkedAirframe(r,pose){
 const yaw=pose.yaw,c=Math.cos(yaw),s=Math.sin(yaw),turn={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},made=[];
 for(const [,x0,y0,z0,x1,y1,z1]of FIT_AIRFRAME){
  // Beyond the real driver's ground envelope, the fin/upper glass cannot
  // obstruct; the lower physical cells, wings and gear remain present.
  if(y0>1.39)continue;
  const x=(x0+x1)*.5,y=(y0+y1)*.5,z=(z0+z1)*.5;
  const pos={x:pose.x+x*c+z*s,y:pose.y+y,z:pose.z+z*c-x*s};
  const ext={x:Math.max(.010,(x1-x0)*.5),y:Math.max(.010,(y1-y0)*.5),z:Math.max(.010,(z1-z0)*.5)};
  const col=r.world.createCollider(R.ColliderDesc.cuboid(ext.x,ext.y,ext.z).setTranslation(pos.x,pos.y,pos.z).setRotation(turn).setFriction(.26));
  const obstacle={id:'parked-player-airframe',type:'parked-airframe',center:pos,half:ext,yaw};
  r.refs.set(col.handle,obstacle);made.push(col);
 }
 return made;
}
export function clearParkedAirframe(r,objects){
 for(const c of objects){r.refs.delete(c.handle);r.world.removeCollider(c,true);}
 return [];
}
