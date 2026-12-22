import {SEA_SUPPLY} from './pursuit-presence.mjs';

// Direction is relative to the ACTUAL helm heading. With +Z forward in
// Three/this camera, increasing +X is the player's left. No auto-steer or
// new pickup rules; the existing physical collection radius stays in rules.
export function kitDirection(player,kit,{active=true,guide=true,healthy=true}={}){
 if(!active||!guide||!healthy||!kit||kit.picked||!player?.p)return null;
 const dx=SEA_SUPPLY.x-player.p.x,dz=SEA_SUPPLY.z-player.p.z;
 const gap=Math.hypot(dx,dz);
 if(!Number.isFinite(gap+player.heading)||gap>16)return null;
 const diff=Math.atan2(dx,dz)-player.heading,m=Math.atan2(Math.sin(diff),Math.cos(diff)),deg=Math.abs(m)*180/Math.PI;
 if(deg<=22)return {half:'ahead',turn:null,back:false,gap};
 const turn=m>0?'left':'right';
 const half=deg<=65?'ahead':deg<112?'side':'behind';
 return {half,turn,back:half==='behind',gap};
}
export function kitGuideCopy(state,key){
 if(!state)return '';
 if(!state.turn)return '双杠浮标在正前方 · 驶过拾取两枚减速信标';
 const dir=state.turn==='left'?'左':'右';
 const where=state.half==='ahead'?dir+'前方':state.half==='side'?dir+'侧':dir+'后方';
 return '减速补给在'+where+' · '+key(state.turn)+(state.back?' 回转拾取':' 转向双杠浮标');
}
