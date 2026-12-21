/** Read only the original-islands pickup's telemetry. No simulation, fabricated gearing, or input interception. */
const TAU=2*Math.PI;
const finite=Number.isFinite;
const clipPct=v=>finite(v)?Math.max(0,Math.min(100,Math.round(v))):null;
export function pickupBearing(value) {
  if(!finite(value))return {id:'unknown',text:'方向不明',degrees:0};
  const angle=value/TAU;
  const rel=(angle-Math.round(angle))*360;
  const abs=Math.abs(rel);
  if(abs<21)return {id:'ahead',text:'前方',degrees:0};
  if(abs>149)return {id:'back',text:'后方',degrees:180};
  let degrees=abs<69?45:abs<111?90:135;
  if(rel<0)degrees=-degrees;
  const side=rel<0?'左':'右';
  return {id:side==='左'?'left':'right',text:side+(abs<69?'前':abs<111?'侧':'后'),degrees};
}
export function pickupDisplay({speedKmH,speed,hp,enemyHp,bearing,metres,stalled,nextRoad,target}={}) {
  const direction=pickupBearing(bearing);
  const speedText=finite(speedKmH)&&speedKmH>=0?String(Math.round(speedKmH)):'—';
  const hpPercent=clipPct(hp);
  const theirPercent=clipPct(enemyHp);
  const range=finite(metres)&&metres>=0?(metres>=12?Math.round(metres):metres.toFixed(1))+' m':'— m';
  return {direction,speedText,hpPercent,theirPercent,range,target:target||'当前目标',road:nextRoad||'',
    state:stalled?'熄火':finite(speed)&&speed<-.04?'倒车':'',stalled:!!stalled};
}
export function createTruckInstruments(doc,onSwitch,onRear) {
  const id=key=>doc.getElementById(key);
  const root=id('truck-instruments'), body=doc.body;
  const viewControl=id('truck-view-control'), viewKey=id('truck-view-key'), viewLabel=id('truck-view-label');
  const rearControl=id('truck-rear-control'),rearKey=id('truck-rear-key'),rearLabel=id('truck-rear-label');
  const speedPod=id('truck-speed-pod'), state=id('truck-state'), speed=id('truck-speed-value'), hp=id('truck-health-value'), hpBar=id('truck-health-bar');
  const navPod=id('truck-nav-pod'), arrow=id('truck-bearing-icon'), direction=id('truck-bearing'), range=id('truck-range');
  const target=id('truck-target'), targetHp=id('truck-target-health'), road=id('truck-route');
  const text=(node,v)=>{if(node.textContent!==v)node.textContent=v};
  const prop=(node,k,v)=>{if(node[k]!==v)node[k]=v};
  const data=(node,k,v)=>{if(node.dataset[k]!==v)node.dataset[k]=v};
  const attr=(node,k,v)=>{
    if(v){if(node.getAttribute(k)!==v)node.setAttribute(k,v)}
    else if(node.hasAttribute(k))node.removeAttribute(k);
  };
  viewControl.addEventListener('click',()=>{if(!root.hidden)onSwitch()});
  rearControl.addEventListener('click',()=>{if(!root.hidden&&!rearControl.hidden)onRear()});
  function paint(next={}) {
    const available=!!next.possible, cab=available&&next.view==='cab';
    prop(root,'hidden',!available);
    body.classList.toggle('truck-cab',cab);
    if(!available){attr(rearControl,'aria-pressed','false');return;}
    data(root,'view',cab?'cab':'chase');
    const closeRear=!!next.rearCheck,readyRear=!!next.rearPossible,keyRear=next.rearKey||'';
    if(!readyRear&&doc.activeElement===rearControl)viewControl.focus({preventScroll:true});
    prop(rearControl,'hidden',!readyRear);
    attr(rearControl,'aria-pressed',String(closeRear));
    attr(rearControl,'aria-label',closeRear?'返回先前视角':'查看车尾近景');
    attr(rearControl,'aria-keyshortcuts',/^[A-Za-z0-9]$/.test(keyRear)?keyRear.toUpperCase():'');
    prop(rearKey,'hidden',!keyRear);
    text(rearKey,keyRear);
    text(rearLabel,closeRear?'车尾近景 · 返回':'车尾近景');
    const baseCab=(next.baseView??next.view)==='cab';
    const lookingBack=baseCab&&(next.lookBack??(finite(next.speed)&&next.speed<-.055));
    const rear=!cab&&!!next.rear;
    const label=lookingBack?'观察后方':baseCab?'返回跟随':'驾驶席', key=next.key||'';
    const action=lookingBack?'切到车外观察后方':baseCab?'返回第三人称跟随':rear?'当前是后方观察，切到驾驶席':'切到驾驶席';
    text(viewLabel,label);
    text(viewKey,key);
    prop(viewKey,'hidden',!key);
    attr(viewControl,'aria-label',action+(key?'（'+key+'）':''));
    attr(viewControl,'title',lookingBack?'倒车时切到车外看后方，再按一次回驾驶席。':rear?'当前是后方观察；再按一次回驾驶席。':'');
    attr(viewControl,'aria-keyshortcuts',/^[A-Za-z0-9]$/.test(key)?key.toUpperCase():'');
    prop(speedPod,'hidden',!cab);
    prop(navPod,'hidden',!cab);
    if(!cab)return;
    const d=pickupDisplay(next);
    text(speed,d.speedText);
    text(state,d.state);
    prop(state,'hidden',!d.state);
    data(speedPod,'stalled',String(d.stalled));
    data(speedPod,'low',String(d.hpPercent!==null&&d.hpPercent<=32));
    text(hp,d.hpPercent===null?'—':d.hpPercent+'%');
    prop(hpBar.style,'width',(d.hpPercent??0)+'%');
    text(direction,d.direction.text);
    attr(direction,'aria-label','目标在'+d.direction.text.replace('方向不明','未知方向'));
    data(arrow,'sector',d.direction.id);
    const degrees=d.direction.degrees+'deg';
    if(arrow.style.getPropertyValue('--bearing')!==degrees)arrow.style.setProperty('--bearing',degrees);
    text(range,d.range);
    text(target,d.target);
    attr(target,'title',d.target);
    text(targetHp,d.theirPercent===null?'':'耐久 '+d.theirPercent+'%');
    prop(targetHp,'hidden',d.theirPercent===null);
    text(road,d.road?'岔路 · '+d.road:'');
    prop(road,'hidden',!d.road);
  }
  return {paint};
}
