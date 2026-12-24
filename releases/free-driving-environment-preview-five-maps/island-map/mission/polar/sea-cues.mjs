import {solids} from './routes.mjs';

const quietFloat=solids.find(o=>o.id==='float-quiet3');
// The tail of the real oriented collider, plus a conservative all-headings hull bound.
// This is only a display cutoff. The existing live hull sweep supplies any actual warning.
const quietCenter=-quietFloat.center.z;
export const quietFirstClear=quietCenter+Math.abs(Math.sin(quietFloat.yaw))*quietFloat.half.x+
 Math.abs(Math.cos(quietFloat.yaw))*quietFloat.half.z+Math.hypot(.462,1.135)+.014;

export function quietFirstFloatCue(a,key){
 if(a.phase!=='sea'||a.sea!=='quiet'||!a.craft||a.hit||!(a.s>258&&a.s<=quietFirstClear))return '';
 return a.s<quietCenter?'前方水域有浮台 · '+key('brake')+' 减速观察后绕行':'浮台附近 · 留出艇身空间';
}

// The actual second float on the outside lane. Compare the far end of its
// rotated collider to the farthest possible longitudinal reach of the ski
// safety cuboid in sim.mjs (half width .462, half length 1.135; shape skin .014).
const f=solids.find(o=>o.id==='float-rapid6');
export const rapidSecondClear=-f.center.z+Math.abs(Math.sin(f.yaw))*f.half.x+
 Math.abs(Math.cos(f.yaw))*f.half.z+Math.hypot(.462,1.135)+.014;

// This helper only arranges HUD instructions. Scanning, collision and
// identification stay in Race.step; a displayed cue never marks a boat.
export function unconfirmedSeaCue(a,key){
 // A mounted free-steering craft can cross the real scan strip without
 // having travelled enough in either named current to pick a route label.
 if(a.confirmed||(!a.sea&&!a.craft)||!(a.s>343))return null;
 if(a.sea==='rapid'&&a.s<=rapidSecondClear){
  const turn=a.side>-2.56?key('left')+' 先向左绕浮台':'先保持左线绕过浮台';
  return {kind:'float',text:turn+' · 可用 '+key('brake')+' 减速'};
 }
 const braking=a.v>8.1;
 if(a.s<353)return {kind:'prepare',text:'即将进入补扫区 · '+(braking?key('brake')+' 提前减速':'驶入后保持适速')};
 if(!(a.objective> -3))return {kind:'passed',text:'已越过补扫区 · 尚未识别'};
 return {kind:'scan',text:'补扫 '+Math.floor(a.decodeProgress/40*100)+'% · '+(braking?key('brake')+' 减到 29 km/h 内':a.v<2.2?'轻按 '+key('gas')+' 保持 8 km/h 以上':'保持速度，读取灯形和刻痕')};
}
