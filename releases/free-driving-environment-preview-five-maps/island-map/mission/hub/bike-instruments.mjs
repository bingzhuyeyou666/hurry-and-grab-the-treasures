/* Original-island motorcycle instruments, not simulation. State never comes from
   a fabricated transmission or round-trip from the DOM; the main loop owns it. */
import {pickupBearing} from './truck-instruments.mjs';
const finite=Number.isFinite;
// Mechanical-only practice has a real dynamic body and measured support
// rays, but deliberately no damage/HP simulation. Report only that data.
export function mechanicalBikeReadout(pose,scale){
 const speedKmH=finite(pose?.groundSpeed)&&finite(scale)&&scale>0?Math.round(Math.max(0,pose.groundSpeed)*scale):null;
 const support=pose?.steps>0&&Array.isArray(pose.tire)&&pose.tire.length<=2?pose.tire.filter(t=>finite(t.load)&&t.load>0).length:null;
 return {speedKmH,support,label:support===null?'—':support+'/2',fill:support===null?0:support*50};
}
export function bikeDisplay({speedKmH,hp,bearing,stalled,reversing,braking,nextRoad}={}){
  const val=finite(speedKmH)&&speedKmH>=0?Math.round(speedKmH):null;
  const health=finite(hp)?Math.round(Math.max(0,Math.min(100,hp))):null;
  const motion=stalled?'stall':reversing?'reverse':braking&&val?'brake':'';
  const states={stall:'熄火',reverse:'倒车',brake:'减速'};
  return {speed:val===null?'—':String(val),health,motionName:states[motion]||'',motion,
    direction:pickupBearing(bearing),fork:typeof nextRoad==='string'&&nextRoad.trim()?nextRoad:''};
}
export function createBikeInstruments(doc,onSwitch){
  const id=k=>doc.getElementById(k);
  const root=id('bike-instruments'),button=id('bike-view-control'),keycap=id('bike-view-key'),label=id('bike-view-label');
  const panel=id('bike-speed-panel'),speed=id('bike-speed-value'),motion=id('bike-motion'),integrity=id('bike-integrity'),fill=id('bike-integrity-fill'),conditionLabel=id('bike-condition-label');
  const nav=id('bike-bearing-row'),bearing=id('bike-bearing'),arrow=id('bike-bearing-icon'),fork=id('bike-fork');
  const text=(e,v)=>{if(e.textContent!==v)e.textContent=v};
  const hidden=(e,v)=>{if(e.hidden!==v)e.hidden=v};
  const data=(e,k,v)=>{if(e.dataset[k]!==v)e.dataset[k]=v};
  const attr=(e,k,v)=>{if(v){if(e.getAttribute(k)!==v)e.setAttribute(k,v)}else if(e.hasAttribute(k))e.removeAttribute(k)};
  button.addEventListener('click',()=>{if(!root.hidden)onSwitch()});
  return {paint(next={}){
    const available=!!next.possible,rider=available&&next.view==='rider';
    hidden(root,!available);hidden(nav,!rider);doc.body.classList.toggle('bike-rider',rider);
    if(!available)return;
    data(root,'view',rider?'rider':'chase');
    const key=next.key||'';
    text(keycap,key);hidden(keycap,!key);
    text(label,rider?'返回跟随':'骑手视角');
    attr(button,'aria-label',(rider?'返回第三人称跟随':'切到骑手视角')+(key?'（'+key+'）':''));
    attr(button,'aria-keyshortcuts',/^[A-Za-z0-9]$/.test(key)?key.toUpperCase():'');
    hidden(panel,!rider);
    if(!rider)return;
    const d=bikeDisplay(next), targetDirection=d.direction.id==='unknown'?'方位不明':d.direction.text;
    const mechanical=next.mechanical??null;
    text(speed,d.speed);text(integrity,mechanical?mechanical.label:d.health===null?'—':d.health+'%');
    if(conditionLabel)text(conditionLabel,mechanical?'接地轮数':'车况');
    const width=(mechanical?mechanical.fill:(d.health??0))+'%';
    if(fill.style.width!==width)fill.style.width=width;
    data(panel,'low',String(mechanical?mechanical.support!==null&&mechanical.support<2:d.health!==null&&d.health<=32));data(panel,'action',d.motion);
    text(motion,d.motionName);hidden(motion,!d.motionName);
    text(bearing,targetDirection);data(arrow,'sector',d.direction.id);
    const degrees=d.direction.degrees+'deg';
    if(arrow.style.getPropertyValue('--bike-direction')!==degrees)arrow.style.setProperty('--bike-direction',degrees);
    // Selected junction supplied by the existing real branch selector.
    text(fork,d.fork?'岔路 '+d.fork:'');hidden(fork,!d.fork);
  }};
}
