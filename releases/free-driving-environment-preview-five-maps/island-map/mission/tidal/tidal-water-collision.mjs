import R from '@dimforge/rapier3d-compat'
import {DT,V,solids} from './routes.mjs'
import {EAST_TERMINAL_QUAY} from './terminal-shapes.mjs'
import {planarBoat,waterMotion} from './tidal-ski-motion.mjs'
const turn=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
export const OUTLET=Object.freeze({split:318,tidePost:281,basinLeft:-42,basinRight:97,back:246,front:520});
const c=(id,x,s,hx,hz)=>Object.freeze({id,type:'water-boundary',center:Object.freeze({x,y:.22,z:-s}),half:Object.freeze({x:hx,y:.73,z:hz}),yaw:0});
export const WATER_BOUNDARIES=Object.freeze([
 // Physically connect both original lock posts to their existing stone walls,
 // so a free hull is no longer able to use the spaces outside a closed door.
 c('lock-return-west',-17.24,335,1.91,.39),c('lock-return-east',-.76,335,3.91,.39),
 // Exact original four large buoy centres. Smaller numbered navigation buoys
 // remain advisory and are handled by their separate source fit.
 c('buoy-nine',9,410,1.11,1.11),c('buoy-outer',73,427,.98,.98),
 c('buoy-quay',-21,420,.81,.81),c('buoy-terminal',-12,552,1.40,1.40)
]);
export function addWaterBoundaries(r){
 return WATER_BOUNDARIES.map(o=>{
  const p=o.center,h=o.half, q=r.world.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(p.x,p.y,p.z).setFriction(.21));
  q.setEnabled(false);r.refs.set(q.handle,o);return q;
 });
}
export function beginBoat(r){
 r.boat=planarBoat(r.location);r.freeBoatGroundSpeed=0;r.activeWaterway=null;r.waterwayProof={side:null,ticks:0};for(const q of r.waterBoundaries)q.setEnabled(true);
 // The optional rigid hull already installs the original terminal. Only
 // the older free hull missed this visible contact at the east quay.
 if(!r.formalRigidSki&&!r.legacyEastQuay){
  const {id,x,y,s,w,h,d}=EAST_TERMINAL_QUAY;
  const col=r.world.createCollider(R.ColliderDesc.cuboid(w*.5,h*.5,d*.5).setTranslation(x,y,-s).setFriction(.21));
  r.refs.set(col.handle,{id,type:'quay'});r.legacyEastQuay=col;
 }
}
export function stopBoat(r){
 if(r.legacyEastQuay){
  const col=r.legacyEastQuay;r.refs.delete(col.handle);r.world.removeCollider(col,false);r.legacyEastQuay=null;
 }
 r.boat=null;r.freeBoatGroundSpeed=null;r.waterAccess=null;r.activeWaterway=null;r.waterwayProof=null;for(const q of r.waterBoundaries)q.setEnabled(false);
}
// Resolve the actual hull between the original solid walls. At the open
// fork and merge there is no new classification; keep the last unambiguous
// physical channel. This does not replace the historical branch or gate.
const [divider,quay,outer,gate]=['breakwater','northQuay','outer','lock-gate'].map(id=>solids.find(o=>o.id===id));
const CHANNEL_CONFIRM=20,edgeMargin=.30;
export function observeWaterway(r,raw,yaw){
 const h=r.shape.halfExtents,a=Math.abs(Math.sin(yaw)),c=Math.abs(Math.cos(yaw)),s=-raw.z;
 const xHalf=h.x*c+h.z*a+edgeMargin,zHalf=h.x*a+h.z*c+edgeMargin;
 const insideSpan=s-zHalf>=-divider.center.z-divider.half.z&&s+zHalf<=-divider.center.z+divider.half.z;
 let proposed=null;
 if(insideSpan&&!r.hit){
  if(r.open&&s-zHalf>=-gate.center.z+gate.half.z&&raw.x+xHalf<=divider.center.x-divider.half.x&&raw.x-xHalf>=quay.center.x+quay.half.x)
   proposed='lock';
  if(raw.x-xHalf>=divider.center.x+divider.half.x&&raw.x+xHalf<=outer.center.x-outer.half.x)proposed='ocean';
 }
 const q=r.waterwayProof;
 if(!proposed||proposed===r.activeWaterway){q.side=null;q.ticks=0;return;}
 if(proposed!==q.side){q.side=proposed;q.ticks=0;}
 if(++q.ticks>=CHANNEL_CONFIRM){r.activeWaterway=proposed;q.side=null;q.ticks=0;}
}
// The first fork choice is historical. A free boat can lawfully commit to
// the other inlet before entering the real channel. Store the verified
// waterway actually traversed (retained through the merge and recovery).
// Legacy runs with no physical channel confirmation keep the old fallback.
export const recoveredTidalLocation=r=>(r.activeWaterway??r.sea)==='lock'?'sea:tidal-inner':'sea:tidal-outer';
const smooth=t=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)};
function eastQuayRetreat(raw,dx,dz){
 // This solid runs either side of the launch station. Bound its existing
 // collision retreat by the real navigable bay, not progress along a route.
 // The original Rapier cast below still clips every increment against solids.
 const pad=.025,s=-raw.z;
 const toSide=dx>0?(OUTLET.basinRight-pad-raw.x)/dx:
  dx<0?(raw.x-OUTLET.basinLeft-pad)/-dx:Infinity;
 const toBack=dz>0?(s-OUTLET.back-pad)/dz:Infinity;
 return Math.max(0,Math.min(5.4,toSide,toBack));
}
export function freeBoatStep(r,gas,brake,dir){
 const p=r.boat, raw=r.body.translation(), current={...p,x:raw.x,z:raw.z};
 const isSolid=c=>r.refs.has(c.handle)&&c.isEnabled();
 const cast=(yaw,vx,vz)=>r.world.castShape(raw,turn(yaw),{x:vx,y:0,z:vz},r.shape,.005,DT,false,undefined,undefined,r.collider,r.body,isSolid);
 const fitting=yaw=>r.world.intersectionWithShape(raw,turn(yaw),r.shape,undefined,undefined,r.collider,r.body,isSolid)===null;
 observeWaterway(r,raw,p.yaw);
 const cap=(r.activeWaterway??r.sea)==='ocean'?18:19;
 let want=waterMotion(current,{direction:dir,gas:!!gas,brake:!!brake},DT,cap);
 let hx=want.vx,hz=want.vz, yaw=want.yaw;
 if(!fitting(yaw)){
  yaw=current.yaw;
  const p2=waterMotion(current,{direction:0,gas:!!gas,brake:!!brake},DT,cap);
  hx=p2.vx;hz=p2.vz;want={...want,bank:p.bank,rudder:p.rudder};
 }
 if(r.hit){
  const hit=r.hit,elapsed=r.t-hit.at;
  const delta=hit.recoil*(smooth((elapsed-.40)/.96)-smooth((elapsed-DT-.40)/.96))/DT;
  hx=delta*hit.dx;hz=delta*hit.dz;yaw=p.yaw;want={...want,bank:p.bank*.90,pitch:0,rudder:0};
  if(cast(yaw,hx,hz)){hx=0;hz=0;}
  if(elapsed>1.36){r.hit=null;r.event('restart')}
 }else{
  const impact=cast(yaw,hx,hz),speed=Math.hypot(hx,hz);
  if(impact&&speed>.055){
   const o=r.refs.get(impact.collider.handle);
   // Same recovery window; clip actual backwards travel by shape in this
   // world, not a station-derived backward location or a snap-to-centre.
   const dx=-hx/speed,dz=-hz/speed;
   const recoil=o.id===EAST_TERMINAL_QUAY.id?eastQuayRetreat(raw,dx,dz):Math.min(5.4,Math.max(0,r.s-250));
   r.hit={id:o.id,at:r.t,stop:r.s,recoil,dx,dz};
   r.strikes++;r.event('impact',{object:o.id});hx=0;hz=0;
  }
 }
 r.body.setRotation(turn(yaw),true);r.body.setLinvel({x:hx,y:0,z:hz},true);r.world.step();
 const body=r.body.translation();
 // Actual elapsed planar travel for both speed displays. During impact
 // recoil the driving vx/vz below intentionally stay zero; do not feed
 // this observed displacement back into propulsion or collision recovery.
 r.freeBoatGroundSpeed=Math.hypot(body.x-raw.x,body.z-raw.z)/DT;
 r.s=-body.z;r.boat={...want,x:body.x,z:body.z,yaw,vx:r.hit?0:(body.x-raw.x)/DT,vz:r.hit?0:(body.z-raw.z)/DT};
 r.v=Math.hypot(r.boat.vx,r.boat.vz);r.steer=r.boat.rudder;
 r.location={x:body.x,y:body.y-r.lift,z:body.z,yaw,ratio:1};
}
export function slowBoat(r){
 if(!r.boat)return;
 const now=Math.hypot(r.boat.vx,r.boat.vz);
 const k=now>0?Math.min(1,r.v/now):0;
 r.boat.vx*=k;r.boat.vz*=k;
}
