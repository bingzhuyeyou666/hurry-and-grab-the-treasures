/* Relative input splitter for the fictional game aircraft. It does not request locks itself. */
export function createFlightPointerRoute({feel=()=>null}={}){
 let active=false,watching=false,turn=0,lift=0,yaw=0,pitch=0,dxSum=0,dySum=0;
 const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
 const reset=()=>{turn=lift=yaw=pitch=dxSum=dySum=0;};
 return {
  setCapture(eligible){const next=eligible===true;if(active!==next){active=next;watching=false;reset();}},
  observe(held){if(!active)return;const next=held===true;if(watching!==next){watching=next;reset();}},
  motion({dx,dy,trusted}){
   if(!active||trusted!==true||!Number.isFinite(dx)||!Number.isFinite(dy))return;
   // Net relative travel comes before the stick limit; an opposite packet
   // in the same update batch must not acquire a sign through saturation.
   dxSum+=clamp(dx,-1000000,1000000);dySum+=clamp(dy,-1000000,1000000);
  },
  // The caller uses this only once per actual flight simulation tick.
  tick(dt=1/60){
   if(!active)return {mouseSteer:0,mouseLift:0};
   const profile=feel(),keyboard=profile?.mode==='keyboard',primary=profile?.mode==='mouse',modern=keyboard||primary;
   if(watching)return modern?{mouseSteer:0,mouseLift:0,mouseRoll:0,pitchCaptured:true,pitchAutoLevel:profile.autoLevel===true,pitchDelta:0,...(primary?{mousePrimary:true}:{})}:{mouseSteer:0,mouseLift:0};
   const turnDelta=-dxSum*(modern ? .020*profile.horizontal : .037);
   // With the mouse as the sole steering controller, a new opposite
   // relative motion cancels the old mouse-stick tail. The virtual body
   // still turns through its existing continuous physical response.
   if(primary&&turnDelta*turn<0)turn=0;
   turn=clamp(turn+turnDelta,-1,1);
   // Physical mouse travel forward is negative Y. For the keyboard-led
   // profile this requests a downward nose, not a camera tilt.
   lift=clamp(lift-dySum*(keyboard ? -.048*profile.vertical : .037),-1,1);
   // Integrate the *real relative packets* at the virtual game's fixed steps.
   // Unlike the old temporary lift stick, total travel is not decayed or
   // saturated before the actual game's bounded pitch intent receives it.
   const pitchDelta=modern?(dySum*(primary?-.0026:.0026)*(profile.vertical||1)*(profile.invertY?-1:1)||0):0;
   dxSum=dySum=0;
   const out=primary?{mousePrimary:true,mouseSteer:turn,mouseLift:0,mouseRoll:0,pitchCaptured:true,pitchAutoLevel:profile.autoLevel===true,pitchDelta}
    :keyboard?{mouseSteer:0,mouseLift:lift,mouseRoll:-turn,pitchCaptured:true,pitchAutoLevel:profile.autoLevel===true,pitchDelta}:{mouseSteer:turn,mouseLift:lift};
   // Same physical release time at islands' 60 Hz and Reef's 120 Hz.
   const decay=.84**((Number.isFinite(dt)&&dt>0?Math.min(dt,1/30):1/60)*60);
   turn=Math.abs(turn)<.0001?0:turn*decay;lift=Math.abs(lift)<.0001?0:lift*decay;
   return out;
  },
  view(){
   if(!active||!watching)return {yaw:0,pitch:0};
   yaw=clamp(yaw-dxSum*.004,-1.35,1.35);pitch=clamp(pitch-dySum*.003,-.50,.50);
   dxSum=dySum=0;
   return {yaw,pitch,...(feel()?.mode!=='legacy'&&feel()?.mode?{observing:true}:{})};
  }
 };
}

// These four scenarios travel toward -Z with positive right input. The
// original Three Islands game uses a separate signed flight controller.
// A requested mouse-primary aircraft taxi can also read the pointer. Never
// read it for a different vehicle; legacy keyboard override stays intact.
export function scenarioFlightAxes(input,airborne,dt){
 const primary=input.airMousePrimary===true;
 const mouse=(airborne||primary)&&typeof input.readFlightPointer==='function'?input.readFlightPointer(dt):null;
 const axis=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
 return {turn:!primary&&(input.left||input.right)?(+!!input.right)-(+!!input.left):-axis(mouse?.mouseSteer)||0,
  lift:primary?0:input.climb||input.descend?(+!!input.climb)-(+!!input.descend):axis(mouse?.mouseLift)};
}

const flightSeats=Object.freeze({
 'tidal-port':race=>race.fly?.ground===false,
 'ridge-reservoir':race=>race.ridgePlane?.ground===false,
 'white-reef-lagoon':race=>race.reefPlane?.onDeck===false,
 'polar-lantern-bay':race=>race.polarPlane?.onDeck===false,
});
export const hasScenarioFlightPointer=map=>Object.hasOwn(flightSeats,map);
export function scenarioFlightPointerSeat(map,view,race,mouseTaxi=false){
 const staged=view==='run'&&race?.stage==='air'&&!race.done&&hasScenarioFlightPointer(map);
 if(!staged)return false;
 const plane=race.fly??race.ridgePlane??race.reefPlane??race.polarPlane;
 return flightSeats[map](race)||mouseTaxi===true&&!!plane;
}

// Existing F94 default camera when unset. Apply the angular look only to
// rendered points; never write to a player pose from this presenter.
export function observeFlightChase(eye,target,pos,heading,view,ground){
 if(!view.yaw&&!view.pitch)return false;
 const range=Math.hypot(eye.x-pos.x,eye.y-pos.y,eye.z-pos.z);
 if(!(range>0))return false;
 const angle=heading+view.yaw;
 const elevation=Math.max(-.40,Math.min(1.05,Math.asin((eye.y-pos.y)/range)-view.pitch));
 const radius=range*Math.cos(elevation),sx=Math.sin(angle),sz=Math.cos(angle);
 const x=pos.x-sx*radius,z=pos.z-sz*radius;
 const floor=ground(x,z),height=Number.isFinite(floor)?Math.max(0,floor)+.90:.90;
 eye.set(x,Math.max(height,pos.y+range*Math.sin(elevation)),z);
 const lead=Math.hypot(target.x-pos.x,target.z-pos.z);
 const f=Math.min(1,Math.max(Math.abs(view.yaw)/.75,Math.abs(view.pitch)/.50));
 target.set(pos.x+sx*(lead+(1.10-lead)*f),target.y,pos.z+sz*(lead+(1.10-lead)*f));
 return true;
}

// Rotate the whole existing chase framing (eye and aim) with the real
// fictional game hull, not just a compressed change in a distant target Y.
// Preserve the authored level-flight camera composition and optional roll.
export function alignFlightChase(eye,target,pos,heading,pitch,framing,view,ground){
 const p=Number.isFinite(pitch)?Math.max(-1.35,Math.min(1.35,pitch)):0;
 const {distance,height,lead,aimHeight}=framing;
 const bias=Math.atan2(aimHeight-height,lead+distance);
 // Keep the small authored framing bias at normal attitudes. Only the
 // extreme camera angle is bounded short of vertical, so yaw never flips.
 const safe=Math.max(-1.48,Math.min(1.48,p+bias))-bias;
 const sx=Math.sin(heading),sz=Math.cos(heading),cp=Math.cos(safe),sp=Math.sin(safe);
 const dx=-distance*cp-height*sp,dz=lead*cp-aimHeight*sp;
 eye.set(pos.x+sx*dx,pos.y-distance*sp+height*cp,pos.z+sz*dx);
 target.set(pos.x+sx*dz,pos.y+lead*sp+aimHeight*cp,pos.z+sz*dz);
 if(view?.observing||view?.yaw||view?.pitch)observeFlightChase(eye,target,pos,heading,view,ground);
 else{
  const floor=ground(eye.x,eye.z);
  if(Number.isFinite(floor)&&eye.y<floor+.9){
   // A terrain-limited eye remains outside the ground; this is only a
   // presentation constraint, never a change in aircraft pose or input.
   const rise=floor+.9-eye.y;
   const hullX=pos.x-eye.x,hullZ=pos.z-eye.z,aimX=target.x-eye.x,aimZ=target.z-eye.z;
   if(framing.keepHullFramed===true&&hullX*aimX+hullZ*aimZ>1e-7){
    // An actual terrain-limited chase eye retains its range. Reframe
    // only the necessary camera pitch to preserve the already authored
    // angle between the view ray and the real hull centre.
    const hullDistance=Math.hypot(pos.x-eye.x,pos.z-eye.z),aimDistance=Math.hypot(target.x-eye.x,target.z-eye.z);
    const oldHullAngle=Math.atan2(pos.y-eye.y,hullDistance),oldAimAngle=Math.atan2(target.y-eye.y,aimDistance);
    eye.y+=rise;
    const newHullAngle=Math.atan2(pos.y-eye.y,hullDistance);
    const newAimAngle=Math.max(-1.48,Math.min(1.48,oldAimAngle+newHullAngle-oldHullAngle));
    target.y=eye.y+Math.tan(newAimAngle)*aimDistance;
   }else{eye.y+=rise;target.y+=rise;}
  }
 }
}
// A mouse-primary aircraft cannot be driven before the browser actually
// grants relative input. Waiting is not a lost flight or a keyboard
// override. A genuine already-eligible confirmation may still take the
// ordinary fixed step that owns the original landing/seat transition.
export function waitsForMouseFlightCapture({mouse,seat,captured,confirmReady,confirmation}={}){
 return mouse===true&&seat===true&&captured!==true&&!(confirmReady===true&&confirmation===true);
}
// A scroll notch selects a persistent ordinary game speed request. It is
// not a held pedal that can be released. Show the actual effective request
// without changing either the input or the existing parked eligibility.
export function parkedFlightHandoffCue(key,control){
 const action='按 '+key('interact')+' 离机换乘';
 if(control?.mouse!==true)return '青框就位 · 松开 '+key('gas')+'，'+action;
 if(control.speedLevel===1)return '青框就位 · 滚轮向下切至巡航/减速档，再'+action;
 if(control.speedLevel===0)return '青框就位 · 巡航档 · '+action;
 if(control.speedLevel===-1)return '青框就位 · 减速档 · '+action;
 return '青框就位 · 滚轮置于巡航/减速档，再'+action;
}
export function bindFlightPointer({doc,win,canvas,button,label,panel,allowed,visible,feel,waiting}){
 const route=createFlightPointerRoute({feel});
 const owns=()=>doc.pointerLockElement===canvas;
 let wanted=false,pending=0,serial=0,failed=false,timer=null,exiting=false;
 let prior=null,anchor=null,first=false,lockedAt=0,speedLevel=0;
 const point=e=>Number.isFinite(e?.clientX)&&Number.isFinite(e?.clientY)
   ?[Math.round(e.clientX),Math.round(e.clientY)]:null;
 const ready=()=>allowed()&&visible();
 const held=()=>wanted&&owns()&&ready()&&doc.activeElement===canvas;
 function paint(){
  const show=ready(), on=held();
  panel.hidden=!show;button.hidden=!show||on||!!pending;
  const f=feel?.(),primary=f?.mode==='mouse';
  let text=!show?'':on?(primary?'鼠标横向转向／纵向俯仰 · 滚轮 '+['减速','巡航','加速'][speedLevel+1]+' · 左 Shift 观察':f?.mode==='keyboard'?(f.autoLevel?'鼠标相对俯仰 · 停手渐回平 · 左 Shift 观察':'鼠标相对俯仰 · 停手保持机头 · 左 Shift 观察'):'移动鼠标操纵飞机 · 按住左 Shift 观察'):
    pending?'正在请求锁定鼠标…':primary?(failed?'未能锁定鼠标 · 点击重试；也可回备战选择兼容键盘模式':'点击获取鼠标 · 全鼠标驾驶'):(failed?'未能锁定鼠标 · 仍可用键盘，或点击重试':'点击获取鼠标 · 键盘仍可操纵');
  if(show&&primary&&!on&&waiting?.()===true)text+=' · 飞行与任务计时已暂停';
  if(label.textContent!==text)label.textContent=text;
 }
 function clearRequest(){
  pending=0;if(timer!==null){win.clearTimeout(timer);timer=null;}
 }
 function release(){
  wanted=false;clearRequest();failed=false;
  route.setCapture(false);first=false;anchor=null;
  if(owns()&&!exiting){exiting=true;try{doc.exitPointerLock();}catch{exiting=false;}}
  paint();
 }
 function fail(token){
  if(pending!==token)return;
  wanted=false;clearRequest();route.setCapture(false);first=false;anchor=null;
  failed=allowed();paint();
 }
 // Native start click/keydown is still handling a user gesture, but the
 // flight HUD may not be drawn until the next frame. Manual re-capture
 // requires a visible, actually running flight instead.
 function request(event,fromLaunch=false){
  if(event?.isTrusted!==true||event.pointerType==='touch'||!allowed()||(!fromLaunch&&!visible())||pending)return false;
  if(wanted&&owns())return true;
  if(typeof canvas.requestPointerLock!=='function'||typeof doc.exitPointerLock!=='function'){
   failed=true;paint();return false;
  }
  if(!fromLaunch)canvas.focus?.({preventScroll:true});
  const token=++serial;pending=token;wanted=true;failed=false;
  anchor=event.detail>0?point(event)??prior:prior;
  timer=win.setTimeout(()=>fail(token),1200);
  try{
   const value=canvas.requestPointerLock();
   value?.catch?.(()=>fail(token));
  }catch{fail(token);return false;}
  paint();return true;
 }
 doc.addEventListener('pointerlockchange',e=>{
  if(!owns()){exiting=false;release();return;}
  if(!wanted||!allowed()||doc.activeElement!==canvas){release();return;}
  // The actual new ownership event can arrive before an earlier exit's
  // notification. It is a new capture, so it cannot inherit a pending-exit
  // flag from the prior seat and swallow this seat's next release.
  exiting=false;clearRequest();failed=false;first=true;lockedAt=e.timeStamp;route.setCapture(true);paint();
 });
 doc.addEventListener('pointerlockerror',()=>{if(pending)fail(pending);});
 doc.addEventListener('mousemove',e=>{
  if(e.isTrusted!==true)return;
  if(!owns()){prior=point(e);return;}
  if(!held()||e.target!==canvas)return;
  const dx=e.movementX,dy=e.movementY;
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||(!dx&&!dy)) return;
  if(first){
   // Reject only a known initial warp, not an arbitrary fast first move.
   first=false;const since=e.timeStamp-lockedAt, a=anchor;
   anchor=null;
   if(a&&since>=0&&since<=140&&Math.hypot(...a)>=64&&Math.abs(dx+a[0])<=2&&Math.abs(dy+a[1])<=2)return;
  }
  route.motion({dx,dy,trusted:true});
 });
 // In the fictional mouse-primary mode a real trusted wheel notch selects
 // one of the existing ordinary movement requests. No boost/skill, physics
 // authority or world state is authored here.
 canvas.addEventListener('wheel',e=>{
  if(e.isTrusted!==true||!held()||feel?.()?.mode!=='mouse'||e.ctrlKey||e.metaKey||!Number.isFinite(e.deltaY)||!e.deltaY)return;
  e.preventDefault();speedLevel=Math.max(-1,Math.min(1,speedLevel+(e.deltaY<0?1:-1)));paint();
 },{passive:false});
 win.addEventListener('keydown',e=>{
  if(e.isTrusted===true&&!e.repeat&&!e.defaultPrevented&&e.code==='ShiftLeft'&&
     !e.ctrlKey&&!e.metaKey&&!e.altKey&&held())route.observe(true);
 });
 win.addEventListener('keyup',e=>{if(e.isTrusted===true&&e.code==='ShiftLeft')route.observe(false);});
 win.addEventListener('blur',release);
 win.addEventListener('pagehide',release);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)release();});
 canvas.addEventListener('blur',release);
 canvas.addEventListener('click',e=>{if(!ownedByOther()&&!owns())request(e);});
 button.addEventListener('click',e=>{if(!ownedByOther())request(e);});
 function ownedByOther(){return !!doc.pointerLockElement&&!owns();}
 return {
  launch:event=>!ownedByOther()&&request(event,true),
  release,
  sync(){if((owns()||wanted||pending)&&(!allowed()||doc.activeElement!==canvas))release();else paint();},
  permitsKeyboardLanding:focus=>focus===button&&!button.hidden&&!pending&&!doc.pointerLockElement&&ready(),
  held,
  resetSpeed(){speedLevel=0;paint();},
  speedLevel:()=>speedLevel,
  readTick:dt=>held()?route.tick(dt):null,
  view:()=>held()?route.view():{yaw:0,pitch:0},
 };
}
