/* One shared description of the existing fictional pulse and recovery tests.
 * Values are unchanged from the original game; this module never moves or
 * damages anything. UI forecasts the conditions, and failed input is read
 * from the subsequent simulation step where it actually was evaluated.
 */
export const SEA_PULSE_RANGE=8.8, SEA_PULSE_FACING=1.55, SEA_CONTACT_RANGE=.4;
const TAU=2*Math.PI;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function pulseGate(a,b,within,deadzone=Math.PI) {
 const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
 const target=Math.atan2(dx,dz);
 const turn=a.heading+clamp(wrap(target-a.heading),-Math.PI,Math.PI);
 const flat=Math.hypot(dx,dz);
 // Retain the original 3D pulse distance, signed bearing, and near-body
 // direction exception. Recovery uses a different (horizontal) distance.
 const d=b.p.distanceTo(a.p), facing=Math.abs(turn-a.heading);
 return {blocked:d>within?'range':facing>deadzone&&flat>.75?'direction':null,
  flat,d,bearing:wrap(a.heading-target)};
}
export function seaContact(a,b,cooldown) {
 const g=pulseGate(a,b,SEA_PULSE_RANGE,SEA_PULSE_FACING);
 if(b.hp===0)return {...g,state:g.flat<=SEA_CONTACT_RANGE?'returned':'recovery'};
 return {...g,state:g.blocked||(cooldown?'charge':'ready')};
}
export function seaBearing(angle) {
 if(!Number.isFinite(angle))return '目标方位未定';
 const d=angle/TAU*360,x=Math.abs(d);
 if(x<21)return '目标在前方';
 if(x>149)return '目标在后方';
 return '目标在'+(d<0?'左':'右')+(x<69?'前方':x<111?'侧':'后方');
}
export function seaDistance(m) {
 if(!Number.isFinite(m)||m<0)return '—';
 if(m>8&&Number(m.toFixed(1))===8)return '＞8.0';
 return m<12?m.toFixed(1):String(Math.round(m));
}
export function seaCopy(contact,keys={},physicalFinish=false) {
 const action=keys.action||'F',brake=keys.brake||'S',dir=seaBearing(contact.bearing);
 const side=keys.left||'A',other=keys.right||'D';
 const lines={
  range:['还未进入脉冲范围 · '+dir,'驶近仍有动力的目标艇。提示「可发脉冲」后，按 '+action+' 截停。'],
  direction:[dir+' · 转向对准后再按 '+action,'用 '+side+' / '+other+' 调整方向；目标在船头方向时才可截停。'],
  ready:['可发脉冲 · 按 '+action+' 截停目标艇',physicalFinish?
   '脉冲只能让目标艇失力；再减速驶至实际接触，待两艇停稳回收。':
   '脉冲只能让目标艇停下；停下后减速驶近，8 米内自动回收。'],
  charge:['脉冲充能中 · 继续跟随','充能完成后即可再发，保持目标在前方。'],
  recovery:physicalFinish?['目标艇失力 · 要实际碰到艇身','按 '+brake+' 减速接近并接触。仅靠近不算，接触后等两艇停稳；不用再按 '+action+'。']:
   ['目标艇已停 · 8 米内自动回收','按 '+brake+' 减速，驶近停下的目标艇。进入 8 米内会自动回收，不用再按 '+action+'。'],
  returned:['已回收','实物已带回。'],
 };
 const [message,detail]=lines[contact.state]||lines.range;
 return {message,detail,mode:contact.state,tag:contact.state==='recovery'?'◎　待回收':'◆　目标艇',direction:dir};
}
export function pulseRefusal(reason,physicalFinish=false) {
 return ({range:'脉冲未发：距离太远',direction:'脉冲未发：先转向对准目标',charge:'脉冲未发：仍在充能',
  recovery:physicalFinish?'不用再发脉冲：减速后实际碰到艇身':'不用再发脉冲：8 米内自动回收'})[reason]||'';
}
