// Fictional guided-course pursuit. All distances are the existing course's units.
// The race and fleet both read the same opponent state. No player-coordinate
// clamp, invulnerability wall or collision "denied" overlay is used.
export const RUNOUT=Object.freeze({tidal:520,ridge:495,reef:540,polar:495});
const J_RANGE=31,F_RANGE=32.5;
export const usableSide=p=>p.kind==='tidal'?9.5:2.55;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const smooth=v=>{const u=clamp(v,0,1);return u*u*(3-2*u)};
const make=(seed,end,velocity)=>({...seed,s:Math.min(seed.s,end-35),v:velocity,hp:100,chain:0,until:0,slowUntil:0});
export function beginPursuit(kind,real,alternate=null){
 const end=RUNOUT[kind],base={tidal:.82,ridge:.77,reef:1.02,polar:.43}[kind];
 return {kind,end,base,real:make(real,end,base),alternate:alternate?
   {...make(alternate,end+alternate.s-real.s,base),s:Math.min(real.s,end-35)+alternate.s-real.s}:null,
   charges:2,nextJ:0,nextF:0,heldJ:false,tick:0,cause:'',feedbackUntil:0};
}
export function fleetPose(pursuit,fallback,alternate=false){
 const q=alternate?pursuit?.alternate:pursuit?.real;
 return q||fallback;
}
export function physicalGap(craft,player){
 return Math.hypot(craft.s-player.s,craft.x-player.x);
}
export const hasBrake=(p,c)=>c.chain>=2&&p.tick<c.slowUntil;
const recoverable=(p,c)=>c.hp===0||hasBrake(p,c);
function advance(p,c,seed,player,step){
 // Shapes of the two Polar boats are deliberately irrelevant to this motion.
 // The existing named buoy signals remain separate from all proximity logic.
 const distance=c.s-player.s,retreat=smooth((43-distance)/26);
 const slow=p.tick<c.slowUntil;
 const want=c.hp===0?0:hasBrake(p,c)?p.base*.34:
    slow?p.base*.58+(13.4-p.base*.58)*retreat:p.base+(20.8-p.base)*retreat;
 c.v+=clamp(want-c.v,(slow?-37:-27)*step,14.5*step);
 c.s+=Math.max(0,c.v)*step;
 if(c.hp>0)c.x+=clamp(seed.x-c.x,-.6*step,.6*step);
}
export function pursuitCandidate(p,x){
 return p.alternate&&Math.abs(p.alternate.x-x)<Math.abs(p.real.x-x)?p.alternate:p.real;
}
export function advancePursuit(p,{player,real,alternate=null,input,step,notify}){
 const action=pursuitCandidate(p,player.x),dz=action.s-player.s;
 const aligned=Math.abs(player.x-action.x)<=usableSide(p);
 const gap=physicalGap(action,player);
 p.tick++;
 const cooldown=Math.round(.68/step),mark=(cause)=>{p.cause=cause;p.feedbackUntil=p.tick+Math.round(1.05/step)};
 if(input.jam&&!p.heldJ){
  if(gap<=J_RANGE&&dz>=-.3&&aligned&&action.hp>0&&p.charges>0&&p.tick>=p.nextJ){
   --p.charges;p.nextJ=p.tick+cooldown;
   action.chain=p.tick<=action.until?action.chain+1:1;
   action.until=p.tick+Math.round(4.5/step);
   action.slowUntil=p.tick+Math.round((action.chain>=2?4.6:1.55)/step);
   mark(action.chain>=2?'dual':'first');notify?.('fleet-brake',{charges:p.charges,chain:action.chain});
  }else mark(action.hp<=0?'stopped':p.charges===0?'empty':p.tick<p.nextJ?'cooldown':'approach');
 }
 p.heldJ=!!input.jam;
 if(input.action&&dz>=-.30&&aligned&&gap<=F_RANGE&&action.hp>0&&p.tick>=p.nextF){
  p.nextF=p.tick+Math.round(.22/step);
  action.hp=Math.max(0,action.hp-25);
  if(action.hp===0)action.v=0; // No artificial motion after true zero durability.
  mark(action.hp===0?'stopped':'action');notify?.(action.hp===0?'fleet-immobile':'fleet-action',{hp:action.hp});
 }
 advance(p,p.real,real,player,step);
 if(p.alternate&&alternate)advance(p,p.alternate,alternate,player,step);
 return p;
}
export function catchWindow(p,c,player,longitudinal,lateral){
 return recoverable(p,c)&&Math.abs(c.s-player.s)<=longitudinal&&Math.abs(c.x-player.x)<=lateral;
}
export function pursuedExit(p){return p.real.s>=p.end-1.8&&!recoverable(p,p.real);}
export function pursuitHint(p,player,confirmed=true){
 if(!p)return null;
 const selected=pursuitCandidate(p,player.x),gap=physicalGap(selected,player),side=selected.x-player.x;
 return {
  charges:p.charges,next:p.nextJ-p.tick,sideLimit:usableSide(p),
  gap,side,
  hp:confirmed?selected.hp:null,
  ready:confirmed?recoverable(p,selected):false,
  escaped:pursuedExit(p),
  mark:p.tick<p.feedbackUntil?p.cause:'',
  // Player-facing data here must not identify a Polar craft before scan.
  exit:confirmed?p.real.s>p.end-18:false
 };
}
export function pursuitLine(a,key){
 const p=a.pursuit;if(!p)return '';
 if(a.confirmed===false)return '';
 if(a.contactFinish&&a.physicalRecovery?.contact)return '已确认实碰 · 两艇滑停后回收';
 // Polar already discloses the correct symbol after an earned scan.
 // The nearby candidate's state must not be presented as the real
 // collectible carrier's state, but never identify it before that scan.
 const identity=a.confirmed===true?a.pursuitIdentity:null;
 if(identity?.different&&(p.ready||p.gap<=46)){
  const prefix=identity.nearby+(p.hp===0?' 已停机':p.ready?' 已两次减速':' 是当前邻近灯号');
  return prefix+' · 核对真灯 '+identity.verified;
 }
 if(p.ready){
  const allowed=p.hp===0?'目标艇已失去动力':'已两次减速';
  return allowed+(a.contactFinish?' · 减速，对准并实际碰到艇身':' · 减速贴近，自动回收');
 }
 if(p.gap>46)return '';
 // A real single application can consume the final charge without stacking
 // (e.g. a different already-identified craft). Never advertise a third use.
 if(p.charges===0){
  const rest=p.mark==='first'?'减速未叠加，道具已用完':'缓速道具已用完';
  return rest+' · '+(p.gap>32.5?'追近并对准后 ':'对准后 ')+key('action')+' 拦截';
 }
 if(p.gap>32.5)return '先跟上目标艇 · '+key('jam')+' 连续缓速，或 '+key('action')+' 使其失去动力';
 if(Math.abs(p.side)>p.sideLimit){
  if(Number.isFinite(p.approachBearing)){
   const b=p.approachBearing;
   if(Math.abs(b)<.16)return '轻推油门 · 沿艇艏对准目标艇';
   return (b<0?'向左 ':'向右 ')+key(b<0?'left':'right')+' 转动艇艏 · 对准目标艇';
  }
  return (p.side<0?'向左 ':'向右 ')+key(p.side<0?'left':'right')+' 对准目标艇 · 不能单靠加速';
 }
 if(p.mark==='first')return '第一次减速生效 · 松开 '+key('jam')+'，稍后再按一次';
 if(p.mark==='cooldown'||p.next>0)return '缓速道具冷却 · 保持在艇后';
 if(p.charges>0)return key('jam')+' 缓速（剩'+p.charges+'次） · '+key('action')+' 拦截';
 return key('action')+' 拦截 · 目标耐久 '+p.hp;
}
