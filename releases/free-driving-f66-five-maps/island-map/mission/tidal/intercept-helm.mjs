import {axis} from './routes.mjs';
import {DEPLOY,HAZARD,sweepContact} from './intercept.mjs';
import {boatBearingFromBow} from '../hub/handling-guide.mjs';

// Read-only advice. Evaluate the same obstacle/hull envelope as the real
// intercept, along the current physical travel line, without changing it.
export function interceptHelm(h,p){
 if(!h||!p||!HAZARD[h.kind]||!['warning','live'].includes(h.phase)||
    ![h.x,h.s,p.x,p.z,p.yaw,p.vx,p.vz].every(Number.isFinite)||Math.abs(h.clear)!==1)return null;
 const gap=h.s+p.z,speed=Math.hypot(p.vx,p.vz);
 const from={x:p.x,z:p.z};
 const relative=(x,z)=>boatBearingFromBow(p.x,p.z,p.yaw,x,z);
 const offset=h.clear<0?DEPLOY.left:DEPLOY.right;
 const aim=axis('ocean',h.s)+offset;
 if(gap< -2.2&&p.vz<=0)return {kind:'passed'};
 // When nearly stationary, use the bow only to describe direction, never
 // promise a clear trajectory from a hull that is stationary or sideways.
 if(speed<.7||p.vz>-.34||gap<0)return {kind:'look'};
 const ahead=(gap+2.65)/(-p.vz);
 const to={x:p.x+ahead*p.vx,z:p.z+ahead*p.vz};
 if(!sweepContact(h.kind,from,to,h.x,h.s))return {kind:'clear'};
 const bearing=relative(aim,-h.s);
 if(!Number.isFinite(bearing)||Math.abs(bearing)>1.45||gap<=3.2)return {kind:'look'};
 if(Math.abs(bearing)<.15)return {kind:'straight'};
 // This is relative to the actual bow, not the sign of h.clear.
 return {kind:'bearing',turn:bearing>0?'left':'right',bearing};
}
export function interceptHelmText(h,cue,key){
 const info=HAZARD[h.kind],safe=h.clear<0?'左':'右';
 const name=(h.phase==='warning'?'正在投放 ':'')+info.glyph+info.name;
 if(cue?.kind==='passed')return name+' 已驶过投放点';
 if(cue?.kind==='clear')return name+' · 当前航迹预计绕开，不必硬转';
 if(cue?.kind==='bearing')return name+' · '+key('brake')+' 减速，'+key(cue.turn)+' 朝可绕水面转';
 if(cue?.kind==='straight')return name+' · '+key('brake')+' 减速，保持艇艏再观察';
 // World side is geographic advice. It has no steering key attached.
 return name+' · '+key('brake')+' 减速观察，沿航道'+safe+'侧绕';
}
