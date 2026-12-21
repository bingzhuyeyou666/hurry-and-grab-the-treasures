import {solids} from './routes.mjs'
import {waterFixtureLookahead} from '../maps/water-fixture-lookahead.mjs'

const tender=solids.find(o=>o.id==='tender');
const centre=-tender.center.z;
const isTender=o=>o?.id===tender.id;
const neutral={kind:'neutral'};

// Read the already-authored floating platform and current hull footprint.
// This estimate is optional HUD, not routing, steering, or a clearance
// promise. If the present swept line is unclear there is no directional key.
export function tenderGuide(r){
 const p=r.boat,h=r.shape?.halfExtents;
 if(!p||!h||r.stage!=='sea'||r.hit)return null;
 const {x,z,yaw,vx,vz}=p;
 if(![x,z,yaw,vx,vz,h.x,h.z].every(Number.isFinite))return null;
 const s=-z,along=Math.cos(yaw),c=Math.abs(along),a=Math.abs(Math.sin(yaw));
 const hullX=h.x*c+h.z*a,hullZ=h.z*c+h.x*a;
 const near=centre-tender.half.z,far=centre+tender.half.z;
 if(s<=centre-38||s>=far+hullZ||Math.abs(x-tender.center.x)>14)return null;
 const threat=waterFixtureLookahead(r,yaw,vx,vz,isTender);
 if(threat)return {kind:'on-track'};
 const speed=Math.hypot(vx,vz);
 if(speed<2.5||vz>-.65||along<.55)return neutral;
 const begin=Math.max(0,near-s-hullZ)/-vz;
 const end=(far-s+hullZ)/-vz;
 if(end*speed>15)return neutral;
 const x0=x+vx*begin,x1=x+vx*end,buffer=tender.half.x+hullX+.23;
 if(Math.max(x0,x1)<tender.center.x-buffer)return {kind:'clear',side:'left'};
 if(Math.min(x0,x1)>tender.center.x+buffer)return {kind:'clear',side:'right'};
 return neutral;
}

export function tenderText(d,key){
 if(d.kind==='clear')return '当前航迹预计从浮台'+(d.side==='left'?'左':'右')+'侧通过 · 不必硬转';
 const prefix=d.kind==='on-track'?'当前航迹有浮台':'附近有实体浮台';
 return prefix+' · '+key('brake')+' 减速，观察两侧空隙';
}
