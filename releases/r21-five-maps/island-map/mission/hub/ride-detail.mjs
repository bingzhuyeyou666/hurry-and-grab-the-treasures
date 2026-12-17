// Preview language follows the selected map, not generic fleet marketing.
import {NOMINAL} from '../feedback.mjs'
const legacy=[
 '起飞后追近目标，让对方迫降。',
 '在陆路追逐时可选，遇障可刹车或绕行。',
 '在陆路追逐时可选，迫降后仍能改选。',
 null,null,'抵达南部码头后换乘；艇可操控时才开始计算 120 秒。'
];
const note='预览不会改变出发选择；按 1–4 预览原四款。';
export function rideDetail(ride,map,scenario){
 const v=ride.kind;
 if(v===6)return map.id==='tidal-port'?['潮汐货港 · 速度表上限约 46 km/h。','在备战设为落地首选；穿柜捷径可走左侧窄门。撞停后松开加速，长按刹车倒离。',note]:[map.name+'仅可预览这台 ATV；潮汐货港才能设为落地首选。',note];
 if(!scenario)return ['三岛海域 · 速度表标称 '+Math.round(NOMINAL[v]*72)+' km/h · 初始耐久 100%',legacy[v],note];
 if(v===1)return [map.name+'不使用这台摩托，仍可在三岛海域驾驶。',note];
 const spec=scenario.ride;
 const lines=[map.name];
 const cap=spec?.speed?.[v];
 if(typeof cap==='number')lines.push('游戏速度表上限约 '+Math.round(cap*3.6)+' km/h。');
 else if(Array.isArray(cap))lines.push('按分支的速度表上限约 '+cap.map(n=>Math.round(n*3.6)).join(' / ')+' km/h。');
 const purpose=spec?.purpose?.[v];
 if(purpose)lines.push(purpose);
 if(v===5)lines.push('行动限时 '+scenario.limit+' 秒'+(spec?.bonus?'；扫灯锚点可加 '+spec.bonus+' 秒':'')+(spec?.freeTransfer?'，两次换乘不扣时。':'，按整段行动计时。'));
 lines.push(note);
 return lines
}
