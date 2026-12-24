/* Fictional game coordinates only. The overlay neither simulates flight
   nor references any real systems, aircraft parameters, or scoring/aim logic. */
const finite=Number.isFinite;
const compass=['北','东北','东','东南','南','西南','西','西北'];
const degree=n=>((Math.round(n)%360)+360)%360;
export function flightDisplay({speedKmH,height,heading,phase,braking}={}){
  const speed=finite(speedKmH)&&speedKmH>=0?String(Math.round(speedKmH)):'—';
  const alt=finite(height)?String(Math.round(height)):'—';
  let direction='';
  if(finite(heading)){
    const deg=degree(heading);
    direction=compass[Math.round(deg/45)%8]+' '+String(deg).padStart(3,'0')+'°';
  }
  const state=phase==='climb'?'抬升':phase==='descend'?'下降':braking?'减速':'';
  return {speed,height:alt,direction,state};
}
export function flightPose({pitch,bank}={}){
  if(!finite(pitch)||!finite(bank))return '';
  const p=Math.round(pitch*180/Math.PI)||0,b=Math.round(bank*180/Math.PI)||0;
  return (p>0?'机头仰 '+p+'°':p<0?'机头俯 '+(-p)+'°':'机头平')+' · '+
   (b>0?'左倾 '+b+'°':b<0?'右倾 '+(-b)+'°':'无侧倾');
}
export function createAirInstruments(doc,onSwitch){
  const id=k=>doc.getElementById(k);
  const root=id('air-instruments'),button=id('air-view-control'),cap=id('air-view-key'),label=id('air-view-label');
  const speedPanel=id('air-speed-panel'),heightPanel=id('air-height-panel'),speed=id('air-speed-value'),height=id('air-height-value');
  const motion=id('air-motion'),heading=id('air-heading'),attitude=id('air-attitude'),terrain=id('air-terrain-gap'),route=id('air-route-guidance');
  const hidden=(e,v)=>{if(e.hidden!==v)e.hidden=v};
  const text=(e,v)=>{if(e.textContent!==v)e.textContent=v};
  const data=(e,k,v)=>{if(e.dataset[k]!==v)e.dataset[k]=v};
  const attr=(e,k,v)=>{if(v){if(e.getAttribute(k)!==v)e.setAttribute(k,v)}else if(e.hasAttribute(k))e.removeAttribute(k)};
  button.addEventListener('click',event=>{if(!root.hidden)onSwitch(event)});
  return {paint(next={}){
    const available=!!next.possible,inside=available&&next.view==='cockpit';
    hidden(root,!available);doc.body.classList.toggle('air-cockpit',inside);
    if(!available)return;
    data(root,'view',inside?'cockpit':'chase');
    const key=next.key||'';
    text(cap,key);hidden(cap,!key);
    text(label,inside?'返回跟随':'进入座舱');
    attr(button,'aria-label',(inside?'返回第三人称跟随':'切到飞行座舱')+(key?'（'+key+'）':''));
    attr(button,'aria-keyshortcuts',/^[A-Za-z0-9]$/.test(key)?key.toUpperCase():'');
    hidden(speedPanel,!inside);hidden(heightPanel,!inside);
    if(!inside)return;
    const d=flightDisplay(next);
    text(speed,d.speed);text(height,d.height);text(motion,d.state);hidden(motion,!d.state);
    text(heading,d.direction);hidden(heading,!d.direction);
    if(attitude){const pose=flightPose(next);text(attitude,pose);hidden(attitude,!pose);}
    if(terrain){const show=finite(next.below)&&next.below>=0;text(terrain,show?'距下方地面 '+Math.round(next.below)+' u':'');hidden(terrain,!show);}
    if(route){const hint=next.routeText||'';text(route,hint);hidden(route,!hint);}
  }};
}
