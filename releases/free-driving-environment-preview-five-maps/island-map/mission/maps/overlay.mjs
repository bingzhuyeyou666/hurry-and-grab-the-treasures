import {pursuitLine} from './sea-pursuit.mjs'
const $=id=>document.getElementById(id);
const put=(id,x)=>{const e=$(id);if(e&&e.textContent!==x)e.textContent=x};
// The same live figures belong to the task panel when no pursuit panel
// is shown. Restore their original parent for every formal session.
export function placeScenarioFigures(doc,practice){
 const figures=doc.getElementById('tidal-figures'),owner=doc.getElementById(practice?'goal':'enemy');
 if(figures.parentElement!==owner)owner.appendChild(figures);
}
let hintsReady=false,focusedTip=null,hoveredTip=null;
const dismissed=new Set();
function showRouteTip(){
 const tip=$('map-route-info'),b=focusedTip||hoveredTip;
 const text=b&&!dismissed.has(b)&&!$('tidal-choice').hidden?b.dataset.routeNote:'';
 tip.hidden=!text;if(text)put('map-route-info',text)
}
export function dismissScenarioTip(){
 if($('map-route-info').hidden||$('hud').hidden)return false;
 // A keyboard-focused route hint owns its first Escape. A merely
 // hovered hint must close without stealing the driver's pause key.
 const consumes=focusedTip!==null&&focusedTip===document.activeElement;
 if(focusedTip)dismissed.add(focusedTip);
 if(hoveredTip)dismissed.add(hoveredTip);
 showRouteTip();return consumes
}
function initRouteTips(){
 if(hintsReady)return;hintsReady=true;
 for(let i=1;i<=2;i++){
  const b=$('tidal-route-'+i);b.setAttribute('aria-describedby','map-route-desc-'+i);
  b.addEventListener('mouseenter',()=>{hoveredTip=b;if(focusedTip!==b)dismissed.delete(b);showRouteTip()});
  b.addEventListener('mouseleave',()=>{hoveredTip=null;showRouteTip()});
  b.addEventListener('focus',()=>{focusedTip=b;dismissed.delete(b);showRouteTip()});
  b.addEventListener('blur',()=>{focusedTip=null;showRouteTip()})
 }
}
export function renderScenarioHud(a,{target,key,guide,describe,flightControl}){
 const ph=a.phase,air=ph==='air',land=ph==='land',sea=ph==='sea',dock=ph==='dock',apron=ph==='apron';
 const ui=describe(a,key,{guide,flightControl});initRouteTips();
 const practice=a.practice==='atv'||a.practice==='physical-pickup'||a.practice==='physical-ski';
 put('leg',air?'01':land||apron?'02':'03');put('phase',a.atvLesson?'ATV 窄门与停车训练':a.skiLesson?'真艇操控入门训练':a.practice==='physical-ski'?'真实物理摩托艇练习':a.practice==='physical-pickup'?'真实物理皮卡练习':practice?'ATV 自由练习':a.name);put('lap',ui.status);
 put('tidal-clock',a.atvLesson?'路线训练 · 不计正式成绩':a.skiLesson?'分步训练 · 不计正式成绩':practice?'自由练习 · 不计正式成绩':a.physicalRecovery?.contact?'已接触 · 等两艇停稳':(a.assistedClock?'新手限时 ':'行动限时 ')+a.left.toFixed(1)+' 秒');
 $('tidal-clock').classList.toggle('tidal-urgent',!practice&&a.left<10&&!a.physicalRecovery?.contact);
 const atv=a.landVehicle==='trail_atv',landName=atv?'轻型 ATV':'重装皮卡';
 put('vehicle',air?'云隼飞机':apron?'飞机 → '+(atv?'ATV':'皮卡'):dock?(atv?'ATV':'皮卡')+' → 摩托艇':sea?(a.formalRapierSki?'单人摩托艇 · 真实物理':'单人摩托艇'):landName);
 // Cloud Ridge publishes actual water displacement including current.
 // Its scalar a.v is only the propulsion component, not the speed gauge.
 const waterTravel=sea?a.waterSteering?.groundSpeed:undefined;
 put('velocity',String(Math.round((a.practicePickup?.speed??a.physicalGroundSpeed??waterTravel??(air?a.flight?.speed:undefined)??Math.abs(a.v))*3.6)));
 $('tach-fill').style.width=Math.round(Math.min(1,Math.abs(waterTravel??a.v)/(air?35:sea?19:atv?12.65:16))*100)+'%';
 // The pursuit objective still points to scripted AI after genuine
 // contact. While coasting, report the two live hull centres instead.
 const hull=sea&&a.physicalRecovery?.contact?a.physicalRecovery:null;
 const own=a.location;
 const gap=hull?[hull.x,hull.z,own?.x,own?.z].every(Number.isFinite)
  ?Math.hypot(hull.x-own.x,hull.z-own.z):NaN:(a.objectiveDistance??a.objective);
 put('metres',sea&&a.confirmed!==false&&Number.isFinite(gap)?String(Math.max(0,Math.round(gap))):'—');
 put('enemyCargo','携带 · '+target);
 put('tidal-figures',ui.figures||('信标 '+a.passes+' / 3　碰撞 '+a.strikes+' 次'));
 $('slot').hidden=true;$('target').hidden=true;$('nextAction').hidden=true;
 $('tidal-choice').hidden=!ui.routes;
 if(ui.routes)for(let i=1;i<=2;i++){
  const b=$('tidal-route-'+i);
  put('tidal-route-'+i,i+'　'+ui.routes[i-1]);
  const text=ui.notes?.[i-1]||'';
  if(b.dataset.routeNote!==text){dismissed.delete(b);b.dataset.routeNote=text;put('map-route-desc-'+i,text)}b.setAttribute('aria-pressed',String(ui.choice===i));
 }
 showRouteTip();
 const pursuit=sea&&!a.hit&&pursuitLine(a,key);
 // An actionable, physically parked transfer is not a tutorial. It
 // must beat the generic stationary throttle hint, even without guides.
 const parkedLand=land&&(a.truck?.park||a.driving?.park)&&ui.hint;
 const held=a.handoffSteerHeld||0;
 const handoff=held&&!a.hit?'换乘已就绪 · 松开 '+(held&1?key('left'):'')+
  (held===3?' / ':'')+(held&2?key('right'):'')+' 再转向':'';
 const line=ui.warning||pursuit||parkedLand||handoff|| (a.hit?'撞停 · 自动退车后重新加速':
  !practice&&(land||sea)&&a.v<.32&&a.timeInStage>.65?'按 '+key('gas')+' 加速':ui.hint);
 $('quiet').hidden=!line||(!guide&&!a.hit&&!dock&&!ui.critical&&!a.reversing&&!pursuit&&!parkedLand&&!handoff);
 put('quiet',line)
}
