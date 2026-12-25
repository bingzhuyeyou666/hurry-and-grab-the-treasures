/* Tidal Port quad readout. Only live Rack/Rapier drive data enters here.
   No invented gearbox, condition, or limits; route and recovery remain with the map. */
const finite=Number.isFinite;
export function atvDisplay({speedKmH,signedSpeed,blocked,braking,impactCoast}={}){
  const speed=finite(speedKmH)&&speedKmH>=0?String(Math.round(speedKmH)):'—';
  const backing=finite(signedSpeed)&&signedSpeed<-.05;
  const action=impactCoast&&blocked?'impact-coast':backing?'reverse':blocked?'stopped':braking&&finite(signedSpeed)&&signedSpeed>.05?'brake':'';
  const status={reverse:'倒车',stopped:'撞停',brake:'减速','impact-coast':'碰后漂移'}[action]||'';
  return {speed,action,status};
}
export function createAtvInstruments(doc,toggle){
  const id=k=>doc.getElementById(k);
  const root=id('atv-instruments'),button=id('atv-view-control'),keycap=id('atv-view-key'),label=id('atv-view-label');
  const panel=id('atv-speed-panel'),value=id('atv-speed-value'),motion=id('atv-motion');
  const hidden=(e,v)=>{if(e.hidden!==v)e.hidden=v};
  const text=(e,v)=>{if(e.textContent!==v)e.textContent=v};
  const attr=(e,k,v)=>{if(v){if(e.getAttribute(k)!==v)e.setAttribute(k,v)}else if(e.hasAttribute(k))e.removeAttribute(k)};
  button.addEventListener('click',event=>{if(!root.hidden)toggle(event)});
  return {paint(next={}){
    const available=!!next.possible,rider=available&&next.view==='rider';
    const pickup=next.kind==='pickup',boat=next.kind==='boat';
    hidden(root,!available);hidden(panel,!rider);doc.body.classList.toggle('atv-rider',rider);
    if(available)attr(root,'aria-label',boat?'摩托艇视角与航速':pickup?'皮卡视角与车速':'ATV 地面仪表');
    if(!available)return;
    const key=typeof next.key==='string'?next.key.trim():'';
    text(keycap,key);hidden(keycap,!key);
    text(label,rider?'返回跟随':boat?'艇首视角':pickup?'皮卡驾驶席':'ATV 骑手视角');
    const title=id('atv-unit-vehicle');if(title)text(title,boat?'摩托艇':pickup?'皮卡':'ATV');
    attr(button,'aria-label',(rider?(boat?'返回摩托艇第三人称跟随':pickup?'返回皮卡第三人称跟随':'返回 ATV 第三人称跟随'):
      boat?'切到摩托艇艇首视角':pickup?'切到皮卡驾驶席':'切到 ATV 骑手视角')+(key?'（'+key+'）':''));
    attr(button,'aria-keyshortcuts',/^[a-z0-9]$/i.test(key)?key.toUpperCase():'');
    const inspect=id('atv-inspect-hint');
    if(inspect){hidden(inspect,!rider||boat||pickup||!next.inspectKey);if(rider&&!boat&&!pickup&&next.inspectKey)text(inspect,next.inspecting?'松开 '+next.inspectKey+' 返回道路':'按住 '+next.inspectKey+' 查看实体仪表');}
    if(!rider)return;
    const display=atvDisplay(next);
    text(value,display.speed);
    text(motion,boat&&display.action==='reverse'?'倒艇':display.status);hidden(motion,!display.status);
    if(panel.dataset.action!==display.action)panel.dataset.action=display.action;
  }};
}
