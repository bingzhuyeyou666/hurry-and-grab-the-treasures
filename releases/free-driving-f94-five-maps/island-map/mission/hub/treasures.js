/* Original Archipelago Pursuit target catalog and versioned rotation. No network or renderer dependency. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.ArchipelagoTreasures=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const POOL_VERSION=1;
  const TARGETS=[
    {id:'tide_compass',name:'潮汐罗盘',silhouette:'翻盖圆盘与露出的指针',finish:'暖铜外圈与孔雀青潮纹',display:'为渡船绘制潮线的航海匠，把罗盘外环做成了能独立转动的潮刻。'},
    {id:'star_chart',name:'星图仪',silhouette:'三重交错环围住蓝晶球',finish:'蓝紫晶体与金色轨环',display:'瞭望人在雾散前抄下第一颗亮星，用三重倾斜的星轨环记下它的位置。'},
    {id:'obsidian_core',name:'玄岩晶芯',silhouette:'青裂纹尖晶立在三爪托座上',finish:'深色玄岩与青色晶脉',display:'山谷旧隧道凿出的样品。新切面在日落后仍反射出微弱的青色。'},
    {id:'coral_casket',name:'珊瑚匣',silhouette:'低矮椭圆匣与扇贝穹盖',finish:'珊瑚粉、珍珠白纹与铜扣',display:'港边工匠把扇贝的放射纹刻在匣盖上，用来装一张不许受潮的交接单。'},
    {id:'bridge_plaque',name:'旧桥铭牌',silhouette:'长牌匾、浮雕桥与四角铆钉',finish:'墨蓝绿底牌与琥珀铜浮雕',display:'旧桥大修时卸下的第一块铭牌。四角铆钉留下了两次翻修的痕迹。'},
    {id:'fog_beacon',name:'雾港航标',silhouette:'竖直灯罩、提环与可见的暖黄灯芯',finish:'海松绿灯帽、深色护框与暖黄灯芯',display:'它曾挂在雾港最外侧的浮筒上，给归船留下最后一个看得见的方向点。'}
  ].map(Object.freeze);
  const indexed=new Map(TARGETS.map(x=>[x.id,x]));
  const nodes={A:'白塔岛',B:'云脊岛',C:'风轮岛',S:'山口',H:'崖壁公路',T:'货运道',F:'港城',N:'港城东口',P:'滨海道',D:'码头'};
  const roadKeys=['AB','BC','AS','BS','CS','SH','HS','HT','HF','TN','TF','FN','NP','FP','PD'];
  const places=Object.freeze(Object.fromEntries([
    ['sea:outer-bay','南部码头以外 · 外湾'],
    ['sea:tidal-inner','潮汐货港 · 潮门内港'],
    ['sea:tidal-outer','潮汐货港 · 外海防波堤'],
    ['sea:ridge-quiet','云脊水库 · 逆流稳线'],
    ['sea:ridge-rapid','云脊水库 · 顺流远线'],
    ['sea:ridge-main','云脊水库 · 开阔水面'],
    ['sea:reef-channel','白礁泻湖 · 窄礁口'],
    ['sea:reef-outer','白礁泻湖 · 外圈深渠'],
    ['sea:reef-open','白礁泻湖 · 开阔水面'],
    ['sea:polar-quiet','极夜灯湾 · 防波稳线'],
    ['sea:polar-rapid','极夜灯湾 · 外水快线'],
    ['sea:polar-open','极夜灯湾 · 开阔水面'],
    ...['A','B','C'].map(x=>['land:'+x,nodes[x]+' · 陆地']),
    ...roadKeys.map(x=>['land:'+x,nodes[x[0]]+'—'+nodes[x[1]]])
  ]));
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj??{},key);
  const targetWorth=id=>typeof id==='string'&&indexed.has(id);
  const emptyRotation=()=>({pool:POOL_VERSION,draws:0,seed:null,lastTargetId:null,remaining:[]});
  const copyRotation=r=>({pool:r.pool,draws:r.draws,seed:r.seed,lastTargetId:r.lastTargetId,remaining:r.remaining.slice()});
  function validRotation(r){
    if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==5||
      !['pool','draws','seed','lastTargetId','remaining'].every(k=>own(r,k))||r.pool!==POOL_VERSION||
      !Number.isSafeInteger(r.draws)||r.draws<0||r.draws>1000000000||!Array.isArray(r.remaining))return false;
    if(r.draws===0)return r.seed===null&&r.lastTargetId===null&&!r.remaining.length;
    if(!validSeed(r.seed))return false;
    const expect=(TARGETS.length-r.draws%TARGETS.length)%TARGETS.length;
    return targetWorth(r.lastTargetId)&&r.remaining.length===expect&&new Set(r.remaining).size===expect&&
      r.remaining.every(id=>targetWorth(id)&&id!==r.lastTargetId);
  }
  const validSeed=x=>Number.isSafeInteger(x)&&x>=1&&x<=0xffffffff;
  function seedFrom(random=Math.random){
    let v=.5;
    try{const raw=random();if(Number.isFinite(raw))v=Math.min(.999999999,Math.max(0,raw));}catch(_){}
    return Math.floor(v*0xffffffff)+1;
  }
  function draw(r,sessionSeed){
    if(!validRotation(r)||r.draws>=1000000000)return null;
    const bag=r.remaining.slice();
    const seed=r.seed??sessionSeed;
    if(!validSeed(seed))return null;
    if(!bag.length){
      bag.push(...TARGETS.map(t=>t.id));
      // Each refill has a deterministic per-profile permutation so preview and begin agree.
      let rng=(seed^Math.imul(r.draws+1,0x9e3779b9))||0x21f0aaad;
      for(let j=bag.length-1;j>0;j--){
        rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;
        const i=Math.floor((rng>>>0)/4294967296*(j+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
      if(bag[0]===r.lastTargetId)[bag[0],bag[1]]=[bag[1],bag[0]];
    }
    const targetId=bag.shift();
    return {targetId,rotation:{pool:POOL_VERSION,draws:r.draws+1,seed,lastTargetId:targetId,remaining:bag}};
  }
  function getTarget(id){const t=typeof id==='string'?indexed.get(id):null;return t?{...t}:null;}
  function getTargets(){return TARGETS.map(t=>({...t}));}
  function locationLabel(id){return typeof id==='string'&&own(places,id)?places[id]:null;}
  function validLocation(reason,value){
    if(reason==='land-recovery')return typeof value==='string'&&value.startsWith('land:')&&locationLabel(value)!==null;
    if(reason==='sea-recovery')return ['sea:outer-bay','sea:tidal-inner','sea:tidal-outer','sea:ridge-quiet','sea:ridge-rapid','sea:ridge-main','sea:reef-channel','sea:reef-outer','sea:reef-open','sea:polar-quiet','sea:polar-rapid','sea:polar-open'].includes(value);
    return ['fuel','tidal-timeout','tidal-missed','ridge-timeout','ridge-missed','reef-timeout','reef-missed','polar-timeout','polar-missed','polar-unidentified','polar-decoy'].includes(reason)&&value===null;
  }
  function collect(runs){
    const recovered=new Map();
    for(const r of runs){
      if(r.outcome!=='won'||!targetWorth(r.targetId))continue;
      const old=recovered.get(r.targetId);
      if(old)old.count++;
      else recovered.set(r.targetId,{count:1,firstRunId:r.id,firstLocationId:r.locationId,firstLocation:locationLabel(r.locationId)});
    }
    return {total:TARGETS.length,discovered:recovered.size,items:TARGETS.map(target=>{
      const roll=recovered.get(target.id);
      return {...target,targetId:target.id,owned:!!roll,count:roll?.count??0,
        firstRunId:roll?.firstRunId??null,firstLocationId:roll?.firstLocationId??null,firstLocation:roll?.firstLocation??null};
    })};
  }
  return {POOL_VERSION,emptyRotation,copyRotation,validRotation,seedFrom,draw,getTarget,getTargets,locationLabel,validLocation,collect};
});

