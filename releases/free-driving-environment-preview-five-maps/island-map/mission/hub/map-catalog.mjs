export const MAPS=Object.freeze([
 Object.freeze({id:'islands',number:'01',name:'三岛海域',legs:['空中追击','陆路拦截','外湾追击'],steps:[
  '先在空中逼对方迫降，或等对方飞满三圈。',
  '落地可改选摩托或皮卡，截停后靠近即可追回。',
  '若目标逃到外湾，换艇后限时 120 秒。让对方停下，再接近到 8 米内。']}),
 Object.freeze({id:'tidal-port',number:'02',name:'潮汐货港',legs:['空中信标','双陆路追逐','潮门拦截'],steps:[
  '飞机穿越三座信标中的两座，保留潮门通行权。',
  '落地驾驶备战选择的载具；轻型 ATV 可穿堆场左窄门，皮卡适合走外堤。',
  '全程限时 65 秒。潮窗关闭而无通行权时改走外海，用艇艏转向靠近目标艇。'],
  hint:{land:'自动换上备战所选陆车，1/2 选路。'}}),
 Object.freeze({id:'ridge-reservoir',fixedLandVehicle:'pickup',number:'03',name:'云脊水库',legs:['空中爬升穿标','回头弯或缓路','逆流或顺流'],steps:[
  '转动机头并调整高度，穿过山谷信标后自行对正山口跑道。',
  '回头弯少绕路但要在弯前减速；观景长路更宽、缓。',
  '全程限时 82 秒。逆流稳线和顺流远线水势不同，顺／逆流都需绕开浮台再截艇。'],
  vertical:true,hint:{land:'自动换皮卡，1/2 选路，回头弯先减速。'}}),
 Object.freeze({id:'white-reef-lagoon',fixedLandVehicle:'pickup',number:'04',name:'白礁泻湖',legs:['双线低空认礁','潮滩或高架','窄礁或深渠'],steps:[
  '按圆圈内礁或菱形外沙洲指引实际穿标，自行对正跑道并停稳。',
  '潮滩湿沙需要减速；按 2 预约下一处蓝标坡道，可改走高架。',
  '全程 86 秒。红菱形标表示浅脊边，圆环为外圈。槽深接近艇底时换线。'],
  hint:{land:'初段 1/2 选空线，落地再选潮滩或高架。'}}),
 Object.freeze({id:'polar-lantern-bay',fixedLandVehicle:'pickup',number:'05',name:'极夜灯湾',legs:['辨别真假信标','扫灯或常亮','核对船灯拦截'],steps:[
  '飞过实框，不追断线 × 标；至少两枚真信标可提前识别目标。',
  '扫灯照到锚点且站位准确可加 6 秒；常亮隧道不必等扫灯。',
  '80 秒基础时间，换乘时任务钟冻结。核对船灯形状和刻痕；没认出时在海上减速补扫。'],
  vertical:true,hint:{land:'辨别实框与断线，陆路可选扫灯近道或常亮。'}})
]);
export const mapFor=id=>MAPS.find(m=>m.id===id)||MAPS[0]
