import {mapFor} from './map-catalog.mjs'
import {LIMIT,ASSISTED_LIMIT,TIDE} from '../tidal/time-budget.mjs';

// A real propulsion choice, not the independent contact-recovery toggle.
export function trueTidalSkiControls(mapId,rules={}){
 return mapId==='tidal-port'&&(rules.formalRapierSki===true||rules.physicalSkiPractice===true);
}
export function handlingGuide(mapId,label,{physicalFinish=false,tidalAssisted=false,tidalManualDock=false,activeRun=false,keyboardFlight=false,mouseFlight=false,formalRapierSki=false,physicalSkiPractice=false,skiControlLesson=false}={}){
 const id=mapFor(mapId).id;
 const k=(id,scope='common')=>String(label?.(id,scope)||'未绑定'),pair=(a,b,scope)=>k(a,scope)+' / '+k(b,scope),
  pedals=pair('gas','brake'), turn=pair('left','right'),height=pair('up','down','flight'),
  airTurn=pair('left','right','flight'), landTurn=pair('left','right','pickup'), waterTurn=pair('left','right','boat'),
  waterPedals=pair('gas','brake','boat'),
  confirm=k('interact'),airConfirm=keyboardFlight?k('interact','flight'):confirm,
  roll=pair('rollLeft','rollRight','flight'),boost=k('boost','flight'),
  airControls=mouseFlight?'鼠标左右实际转向／上下实际俯仰 · 滚轮控速（加速／巡航／减速） · 停手默认保持机头；按住左 Shift 单独观察。按住 '+boost+' 加力'+(id==='islands'?'（仅返航段）':''):
   pair('gas','brake','flight')+' 控速 · '+airTurn+' 转向 · '+height+' 升降'+
   (keyboardFlight?' · '+roll+' 滚转；鼠标前推下降、后拉上仰，横向小幅压翼；按住左 Shift 单独观察。按住 '+boost+' 加力'+(id==='islands'?'（仅返航段）':''):'');
 const trueSki=trueTidalSkiControls(id,{formalRapierSki,physicalSkiPractice}),boatBrake=k('brake','boat');
 const reverse=boatBrake+' 刹停；停稳后先完全松开，再长按 '+boatBrake+' 倒艇，松开取消反向推力。';
 const craft=trueSki?waterPedals+' 加速／减速，'+waterTurn+' 转动艇艏。真实物理艇：'+reverse+' 有水才能推进。':
  waterPedals+' 加速／减速，'+waterTurn+' 转动艇艏。艇不倒车，静止打舵不会横移。';
 // These are distinct no-score sessions, with no hunt or race timer. The
 // whole operating guide follows the actually mounted practice vehicle.
 if(id==='tidal-port'&&physicalSkiPractice===true)return {
  headings:['练习内容：','真实艇操控：','练习目标：'],
  air:'从原码头直接驾驶真艇；没有飞行、陆车或换乘。静水浮力，海浪只影响画面。',
  land:craft,sea:(skiControlLesson?'自主完成起步、刹停、倒艇、转向和最后停稳五步。':'自由驶行、绕开实体岸边障碍，自主刹停或倒离。')+' 不计正式成绩、不入藏、不发奖励；可随时暂停退出。',
  keys:[[waterPedals+' · '+waterTurn,'真艇：油门／刹车及艇艏转向。'],[boatBrake,reverse],
   [k('pause'),'暂停／继续；可退出返回备战。Esc 也可暂停。'],[k('help'),'打开或关闭操作指南。']],
  quick:waterPedals+' 真艇控速 · '+waterTurn+' 转向'};
 const qualified=k('jam')+' 两次有效缓速，或让目标艇失去动力。';
 const reward=qualified+(physicalFinish?
  '本局为实碰回收：实际碰到目标艇身，等两艇停稳后才会回收；只靠近不算。':
  '符合条件后靠近可自动回收。');
 const runway='自己对正跑道，'+k('down','flight')+' 缓降、'+k('brake','flight')+' 减速；进入青框并停稳，再按 '+airConfirm+' 下机。';
 const dock='驶进 B2 青框，用 '+k('brake','pickup')+' 停稳，再按 '+confirm+' 换艇。';
 const tideDock=tidalManualDock?'在 B2 青框完全停稳，再按 '+confirm+' 确认换艇；不确认可继续驾驶，时间照常。':'在 B2 青框低速入位会自动换艇，不需要按 '+confirm+'。';
 const lorry=landTurn+' 转动车头，松开 '+k('gas','pickup')+' 后，可在停车时按住 '+k('brake','pickup')+' 倒车。';
 const handoffLorry=landTurn+' 转动车头。用 '+k('brake','pickup')+' 刹停；要倒车，停稳后先松开、再按住 '+k('brake','pickup')+'。';
 const prep='1 / 2 可查看路线提示；不会替你打方向。';
 let air='', land='', sea='', landRow='', interRow='', routeRow='';
 switch(id){
 case 'tidal-port':
  air=airControls+'。实际穿过 2 座信标可保留潮门通行权。'+runway+' 看到预告可用 '+k('brake','flight')+' 先降到 20 km/h，再滑到停车提示。若在青框前提早停稳，'+k('gas','flight')+' 慢行入框，'+k('brake','flight')+' 停车。驶过青框后飞机不能倒车；'+k('pause')+' 暂停可返回备战。';
  land=handoffLorry+' ATV 能走左窄门，皮卡从右侧绕；也可自行走外堤。'+tideDock;
  const duration=activeRun?(tidalAssisted?'本局新手 '+ASSISTED_LIMIT+' 秒。':'本局标准 '+LIMIT+' 秒。'):
   '标准 '+LIMIT+' 秒；选新手为 '+ASSISTED_LIMIT+' 秒。';
  sea=craft+' 潮门关闭且无通行权时自行转向外海。'+duration+' 潮窗仍为 '+TIDE+' 秒。'+reward;
  landRow='皮卡：'+handoffLorry+' ATV '+pair('left','right','atv')+' 转向，'+pair('gas','brake','atv')+' 控速；倒车不要同时踩油门。';
  interRow=tidalManualDock?'仅在跑道青框停稳时下机。B2 也需停稳后主动确认。':'仅在跑道青框停稳时下机。B2 是低速入框自动换艇。';
  routeRow='航标与文字指路，不接管驾驶。潮窗条件决定内港是否可驶入。';
  break;
 case 'ridge-reservoir':
  air=airControls+'。自行对准并穿过山谷信标。'+runway;
  land=handoffLorry+' 回头弯前减速，或驶入较缓的观景长路。'+dock;
  sea=craft+' 水流仍会推艇，顺／逆流都要自己绕开浮台；全程 82 秒。'+reward;
  landRow='皮卡：'+lorry;
  interRow='青框停稳后下机或登艇，不会替你停车。';
  routeRow=prep;
  break;
 case 'white-reef-lagoon':
  air=airControls+'。看圆圈内礁或菱形外沙洲，自行穿标。'+runway;
  land=handoffLorry+' 湿沙减速；看到蓝标坡道，自己转上高架。'+dock;
  sea=craft+' 红菱标是实体。若显示航迹前方水浅，先用 '+k('brake','boat')+' 减速；左前／右前按艇艏提示较深水面，需自行绕行。全程 86 秒。'+reward;
  landRow='皮卡：'+lorry+' 按蓝标找高架坡道；按键不会把你挪到高架。';
  interRow='青框停稳后下机或登艇，不会替你停车。';
  routeRow=prep;
  break;
 case 'polar-lantern-bay':
  air=airControls+'。穿过实框真信标，别跟断线 ×。'+runway;
  land=handoffLorry+' 自驾扫灯近路或常亮隧道，扫灯实际照到锚点且站位正确才加 6 秒。'+dock;
  sea=craft+' 真艇未辨认时先减速补扫，再看船灯形状和刻痕；基础 80 秒。'+reward;
  landRow='皮卡：'+lorry;
  interRow='青框停稳后下机或登艇，不会替你停车。';
  routeRow=prep;
  break;
 default:
  air=airControls+'。对手完成三圈后，自行从白塔岛跑道一端低速对正，按 '+airConfirm+' 确认降落。';
  land='降落停稳后，1 选摩托、2 选皮卡，'+airConfirm+(keyboardFlight?'':' 或空格')+' 换乘。皮卡刹停后松开、再按住 '+k('brake','pickup')+' 倒车；摩托停稳后同时按住 '+k('reverse','bike')+' / '+k('brake','bike')+' 慢挪。B2 青框停稳后换艇。';
  sea=craft+' 换艇后才开始 120 秒。'+reward+(physicalFinish?'':' 自动回收距离 8 米。');
  landRow='皮卡：刹停后松开，再按住 '+k('brake','pickup')+' 倒车。摩托停稳后同时按住 '+k('reverse','bike')+' / '+k('brake','bike')+' 低速挪车。';
  interRow=keyboardFlight?'下车登艇，或车辆碰停后的合法交互；飞机用 '+airConfirm+'。':'对正跑道后确认降落；停稳后换车或登艇。也可用空格。';
  routeRow='1 / 2 选择摩托或皮卡；公路岔口和水面航标只是指路。';
 }
 const keys=[
  [mouseFlight?'鼠标横纵移动 · 滚轮':pair('gas','brake','flight')+' · '+airTurn,mouseFlight?'飞机：真实机头转向／俯仰、滚轮控速。':'飞机：油门／刹车和转向。'],
  [pair('gas','brake','pickup')+' · '+landTurn,'皮卡：踏板和前轮转向。'],
  ...(id==='islands'?[[pair('gas','brake','bike')+' · '+pair('left','right','bike'),'摩托：油门、刹停和转向。']]:[]),
  ...(id==='tidal-port'?[[pair('gas','brake','atv')+' · '+pair('left','right','atv'),'ATV：踏板和转向。']]:[]),
  [waterPedals+' · '+waterTurn,trueSki?'真实物理摩托艇：'+reverse:'摩托艇：油门／减速和艇艏转向，不能倒车。'],
  [height,'飞机抬升／下降；按实际高度和跑道位置降落。'],
  [k('brake','pickup'),landRow],
  ...(keyboardFlight?[[airConfirm,id==='tidal-port'?(tidalManualDock?'飞机在青框停稳后下机；B2停稳后用地面交互键确认。':'飞机在青框停稳后下机；B2低速入框自动换艇。'):'飞机确认降落／停稳后离机。'],[confirm+' / 空格',id==='tidal-port'?(tidalManualDock?'地面通用交互；B2停稳后主动确认换艇。':'地面通用交互；B2低速入框自动换艇。'):'地面通用交互／青框停车换艇。']]:[[confirm+' / 空格',interRow]]),
  ['1 / 2',routeRow],
  [k('jam'),physicalFinish?'连续缓速两次才可实碰回收；也可先让目标艇失力。':'海上使用缓速道具，连续生效两次才可正常靠近回收。'],
  [k('action'),'游戏内原有脉冲可让目标载具失效。']
 ];
 if(id==='islands')keys.push([k('use'),'使用已拾取的道具。'],[k('skip'),'跳过当前换乘动画，不改变胜负。']);
 keys.push([pair('weather','pause'),'切换天气／暂停或继续（Esc 也可暂停）。'],[k('help'),'打开或关闭操作指南。']);
 return {air,land,sea,keys,quick:mouseFlight?'鼠标全向飞行 · 滚轮控速':pair('gas','brake','flight')+' 飞机控速 · '+airTurn+' 转向 · '+height+' 升降'};
}

// Positive is player-left when looking along a boat traveling toward -Z.
export function boatBearingFromBow(x,z,yaw,goalX,goalZ){
 const dx=goalX-x,dz=goalZ-z;
 if(![dx,dz,yaw].every(Number.isFinite)||Math.hypot(dx,dz)<.015)return null;
 const a=Math.atan2(-dx,-dz)-yaw;return Math.atan2(Math.sin(a),Math.cos(a));
}
export function boatTurnHint(bearing,key){
 if(!Number.isFinite(bearing))return '';
 const brake=key('brake');
 if(Math.abs(bearing)>2.87)return '目标在艇尾方向 · '+brake+' 减速后任选一侧转向';
 if(Math.abs(bearing)<.22)return '目标在正前方 · 保持艇艏方向';
 return '目标在'+(bearing>0?'左侧 · '+key('left'):'右侧 · '+key('right'))+' 转向';
}
