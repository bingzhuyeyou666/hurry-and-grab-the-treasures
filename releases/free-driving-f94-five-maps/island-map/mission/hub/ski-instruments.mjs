/* View-only own-boat telemetry for the original islands. Fuel remains the single
   authoritative #lap; this code must not infer a gear, range, fuel, stall or shoal. */
const finite=Number.isFinite;
const pct=n=>finite(n)?Math.max(0,Math.min(100,Math.round(n))):null;
export function skiBearing(radians) {
  if(!finite(radians))return {dir:'unknown',word:'方位不明',arrow:0};
  const deg=Math.atan2(Math.sin(radians),Math.cos(radians))*180/Math.PI;
  const abs=Math.abs(deg);
  if(abs<=20+1e-8)return {dir:'ahead',word:'前方',arrow:0};
  if(abs>=160-1e-8)return {dir:'astern',word:'后方',arrow:180};
  const word=(deg<0?'左':'右')+(abs<64?'前':abs<=116?'侧':'后');
  const arrow=Math.sign(deg)*(abs<64?45:abs<=116?90:135);
  return {dir:deg<0?'port':'starboard',word,arrow};
}
export function skiDisplay({speedKmH,enemyHp,metres,bearing,target,braking,distanceLabel}={}) {
  const km=finite(speedKmH)&&speedKmH>=0?Math.round(speedKmH):null;
  const their=pct(enemyHp);
  return {speed:km===null?'—':String(km),state:km===null?'':km===0?'静止':braking?'减速中':'',
    enemy:their===null?'':their===0?'失去动力':'耐久 '+their+'%',
    direction:skiBearing(bearing),distance:typeof distanceLabel==='string'?distanceLabel:finite(metres)&&metres>=0?(metres<12?metres.toFixed(1):Math.round(metres))+' m':'— m',
    target:target||'当前目标'};
}
export function createSkiInstruments(doc,onSwitch){
  const by=id=>doc.getElementById(id);
  const root=by('ski-instruments'),button=by('ski-view-control'),keycap=by('ski-view-key'),label=by('ski-view-label');
  const speedBlock=by('ski-telemetry'),speed=by('ski-speed-value'),status=by('ski-status');
  const repeater=by('ski-target-repeater'),arrow=by('ski-aim-icon'),bearing=by('ski-bearing'),range=by('ski-distance');
  const name=by('ski-target-name'),enemy=by('ski-target-health');
  const text=(el,v)=>{if(el.textContent!==v)el.textContent=v};
  const hidden=(el,h)=>{if(el.hidden!==h)el.hidden=h};
  const data=(el,k,v)=>{if(el.dataset[k]!==v)el.dataset[k]=v};
  const attr=(el,k,v)=>{if(v){if(el.getAttribute(k)!==v)el.setAttribute(k,v)}else if(el.hasAttribute(k))el.removeAttribute(k)};
  button.addEventListener('click',()=>{if(!root.hidden)onSwitch()});
  return {paint(next={}){
    const available=!!next.possible,bow=available&&next.view==='bow';
    hidden(root,!available);doc.body.classList.toggle('ski-bow',bow);
    if(!available)return;
    data(root,'view',bow?'bow':'chase');
    const key=next.key||'';
    text(keycap,key);hidden(keycap,!key);
    text(label,bow?'返回跟随':'艇首视角');
    attr(button,'aria-label',(bow?'返回第三人称跟随':'切到艇首视角')+(key?'（'+key+'）':''));
    attr(button,'aria-keyshortcuts',/^[A-Za-z0-9]$/.test(key)?key.toUpperCase():'');
    hidden(speedBlock,!bow);hidden(repeater,!bow);
    if(!bow)return;
    const a=skiDisplay(next);
    text(speed,a.speed);text(status,a.state);hidden(status,!a.state);
    text(bearing,a.direction.word);
    data(arrow,'direction',a.direction.dir);
    const number=a.direction.arrow+'deg';
    if(arrow.style.getPropertyValue('--ski-bearing')!==number)arrow.style.setProperty('--ski-bearing',number);
    text(range,a.distance);text(name,a.target);text(enemy,a.enemy);hidden(enemy,!a.enemy);
  }};
}
