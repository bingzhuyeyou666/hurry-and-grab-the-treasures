/* Cosmetic presentation for the already stopped original-islands rival pickup.
   The actor, collision shape, parking and score are never written by this file. */
export const SMOKE_AGE=2.34, CHIPS_AGE=.94, DAMAGE_AT=1.16;
export const warningText='目标动力不稳';
export const stoppedText='目标皮卡已失效';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const ramp=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
export function damagePose(age,reduced){
 if(reduced)return {beat:'settled',dent:1,lamp:1};
 const dent=.37*ramp(0,.14,age)+.63*ramp(.23,.86,age);
 const lamp=ramp(.10,.36,age);
 return {beat:age<.19?'power-cut':age<DAMAGE_AT?'buckling':'settled',dent,lamp};
}
export function createRivalStop(){
 let before=0,age=0,shown='none',after=0;
 return {
  reset(){before=age=after=0;shown='none';},
  read({enabled,targetHp,stopped,reduced,paused,now,tick,hitTick,terminal}){
   const next=!enabled||!Number.isFinite(targetHp)?'none':targetHp===0&&stopped?'stopped':targetHp>0&&targetHp<=25?'warning':'none';
   if(next!=='stopped'){age=after=0;}
   else if(!paused&&Number.isInteger(tick)&&Number.isInteger(hitTick)){
    // Visual origin is the exact existing zero-HP hit, not the next draw.
    // Only an immediate settlement preview needs a render-only tail.
    if(terminal&&shown==='stopped'&&Number.isFinite(now))after+=clamp(now-before,0,.10);
    age=Math.min(SMOKE_AGE,Math.max(0,(tick-hitTick)/60)+after);
   }else if(!paused&&shown==='stopped'&&Number.isFinite(now))age=Math.min(SMOKE_AGE,age+clamp(now-before,0,.10));
   const motion=next==='stopped'?damagePose(age,reduced):{beat:next,dent:0,lamp:0};
   if(Number.isFinite(now))before=now;
   shown=next;
   return {state:shown,age,...motion,smoke:shown==='stopped'&&!reduced&&age<SMOKE_AGE,
    chips:shown==='stopped'&&!reduced&&age<CHIPS_AGE,reduced:!!reduced,
    text:shown==='warning'?warningText:shown==='stopped'?stoppedText:''};
  }
 };
}
// Deliberately tiny, dissipating abstracting flakes; no collision or extra impact.
export const emberlessChip=(i,t)=>({
 x:.71+Math.cos(i*2.57)*(.07+.18*t),
 y:1.29+.34*t-(.72+.06*(i%3))*t*t,
 z:2.64+Math.sin(i*2.57)*(.05+.24*t),roll:i*.21+t*(i%2?2.6:-3.1)
});
export function hazePuff(i,age){
 const u=clamp((age-.08-i*.09)/1.57),fade=(1-u)*(1-u)*Math.sin(u*Math.PI)*1.89;
 return {u,fade,x:.71+.09*Math.sin(i*2.1)+u*.32,
  y:1.24+u*(1.15+.07*(i%3)),z:2.48+.10*Math.sin(i*4.2)+u*.34,
  radius:.25+u*.58};
}
