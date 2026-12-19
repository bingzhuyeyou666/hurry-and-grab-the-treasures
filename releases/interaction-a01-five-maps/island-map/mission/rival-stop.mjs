/* Cosmetic presentation for the already stopped original-islands rival pickup.
   The actor, collision shape, parking and score are never written by this file. */
export const SMOKE_AGE=1.42, CHIPS_AGE=.52;
export const warningText='目标动力不稳';
export const stoppedText='目标动力已停';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function createRivalStop(){
 let before=0,age=0,shown='none';
 return {
  reset(){before=age=0;shown='none';},
  read({enabled,targetHp,stopped,reduced,paused,now}){
   const next=!enabled||!Number.isFinite(targetHp)?'none':targetHp===0&&stopped?'stopped':targetHp>0&&targetHp<=25?'warning':'none';
   if(next!=='stopped'||shown!=='stopped')age=0;
   else if(!paused&&Number.isFinite(now))age+=clamp(now-before,0,.10);
   if(Number.isFinite(now))before=now;
   shown=next;
   return {state:shown,age,smoke:shown==='stopped'&&!reduced&&age<SMOKE_AGE,
    chips:shown==='stopped'&&!reduced&&age<CHIPS_AGE,reduced:!!reduced,
    text:shown==='warning'?warningText:shown==='stopped'?stoppedText:''};
  }
 };
}
// Deliberately tiny, dissipating abstracting flakes; no collision or extra impact.
export const emberlessChip=(i,t)=>({
 x:.67+Math.cos(i*2.57)*(.06+.20*t),
 y:1.12+(.18+.032*(i%3))*Math.sin(Math.PI*clamp(t)),
 z:2.28+Math.sin(i*2.57)*(.06+.29*t),roll:i*.21+t*(i%2?2.6:-3.1)
});
export function hazePuff(i,age){
 const u=clamp((age-i*.048)/1.2),fade=(1-u)*(1-u)*Math.sin(u*Math.PI)*1.55;
 return {u,fade,x:.71+.09*Math.sin(i*2.1)+u*.32,
  y:1.18+u*(.91+.09*(i%3)),z:2.26+.10*Math.sin(i*4.2)+u*.40,
  radius:.29+u*.44};
}
