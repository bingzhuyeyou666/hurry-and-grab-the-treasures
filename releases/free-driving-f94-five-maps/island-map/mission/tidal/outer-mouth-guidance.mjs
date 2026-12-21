import {axis,clamp,solids} from './routes.mjs';
import {boatBearingFromBow} from '../hub/handling-guide.mjs';

// The outer approach is east of the actual breakwater, below the solid's
// near face. These are local navigation points, not path/collision writes.
const breakwater=solids.find(o=>o.id==='breakwater');
const outerQuay=solids.find(o=>o.id==='outer');
const near=-breakwater.center.z-breakwater.half.z;
const clear=breakwater.center.x+breakwater.half.x+1.50;
const entranceX=clear+3.1, farEdge=outerQuay.center.x-outerQuay.half.x-4;
const entranceS=near-10;
export function outerMouthCue({x,z,yaw}={}){
 if(![x,z,yaw].every(Number.isFinite))return null;
 const s=-z;
 if(s<246||s>=near)return null;
 if(x<clear&&s>=near-7)return {kind:'turn-room',x,z:-(entranceS-5),bearing:null};
 const openWater=s<near-18||x<clear;
 const aimS=openWater?entranceS:near+14;
 const aimX=openWater?clamp(x,entranceX,farEdge):clamp(axis('ocean',aimS),entranceX,farEdge);
 const bearing=boatBearingFromBow(x,z,yaw,aimX,-aimS);
 return {kind:'mouth',x:aimX,z:-aimS,bearing};
}
export function outerMouthText(q,key){
 if(!q)return '';
 const b=key('brake'),prefix='潮门已关闭 · ';
 if(q.kind==='turn-room')return prefix+b+' 减速，先回到防波堤头前的开阔水面';
 if(!Number.isFinite(q.bearing)||Math.abs(q.bearing)<.19)return prefix+'外海入口在正前方 · 保持艇艏；'+b+' 可减速';
 if(Math.abs(q.bearing)>2.79)return prefix+'外海入口在艇尾方向 · '+b+' 减速，任选一侧转向';
 const side=q.bearing>0?'left':'right',name=side==='left'?'左':'右';
 return prefix+'外海入口在艇艏'+name+'侧 · '+key(side)+' 转向（'+b+' 减速）';
}
