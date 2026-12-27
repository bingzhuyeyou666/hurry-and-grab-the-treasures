/* Optional player-interface exercise for this fictional arcade game only.
 * Observe the existing simulated object, camera selection and game meter;
 * never supply controls, change motion, aim at a target or alter the world. */
import {IslandsFlightPractice} from './islands-flight-practice.mjs';
import {signedAngle} from './islands-free-air-controls.mjs';

const TURN_GOAL=20*Math.PI/180;
const degrees=n=>Math.floor(n*180/Math.PI);
export function createFlightControlLesson(){
 let step=0,side='left',turn=0,travel=0,view=null,switched=0,baseline=0,activated=false,bonus=false;
 function restartPartial(boost){
  if(step===0){turn=travel=0;}
  if(step===2){baseline=boost?.activations??0;activated=bonus=false;}
 }
 function observe(before,after,input,energy){
  if(step===0){
   const correct=input.airMousePrimary===true?(side==='left'?input.lessonMouseTurn>0:input.lessonMouseTurn<0):input[side]===true&&!input[side==='left'?'right':'left'];
   const actual=Math.hypot(after.x-before.x,after.z-before.z);
   if(!correct||after.boundary){turn=travel=0;return;}
   const delta=(side==='left'?1:-1)*signedAngle(after.h,before.h);
   if(delta>0&&actual>0){turn+=delta;travel+=actual;}
   else if(delta<0){turn=travel=0;}
   if(turn>=TURN_GOAL&&travel>=.5){
    turn=travel=0;
    if(side==='left')side='right';
    else {step=1;view=input.lessonView==='cockpit'?'cockpit':'chase';}
   }
   return;
  }
  if(step===1){
   const v=input.lessonView;
   if((v==='chase'||v==='cockpit')&&view!==v){
    view=v;switched++;
    if(switched===2){step=2;baseline=energy?.activations??0;}
   }
   return;
  }
  if(step!==2||!energy)return;
  if(energy.activations>baseline){activated=true;}
  // Only count an actually active game bonus on a moving, unblocked actor.
  if(activated&&energy.mode==='active'&&energy.extra>.05&&!after.boundary&&Math.hypot(after.x-before.x,after.z-before.z)>.001)bonus=true;
  // Exhausted while still held is not a release. Neither pause nor losing
  // focus may manufacture completion: clearAirBoostRequest re-arms the task.
  if(bonus&&input.lessonBoostHeld===false&&energy.mode!=='active'&&energy.extra<=1e-7)step=3;
 }
 function read(){return {step,side,turnDegrees:degrees(turn),view,switched,activated,bonus,done:step===3};}
 return {observe,restartPartial,read};
}

export function flightControlLessonCopy(lesson,energy,keys,modern,mousePrimary=false){
 const side=lesson.side==='left'?'左':'右',turnKey=keys[lesson.side],switchKey=keys.view?'按 '+keys.view+' 或点视角按钮':'点击视角按钮';
 const pause=keys.pause||'Esc';
 if(lesson.step===0)return {info:'1/3 · '+(mousePrimary?'向'+side+'移动鼠标':'按住 '+turnKey)+' 自主向'+side+'转 '+Math.min(20,lesson.turnDegrees)+' / 20°',
  detail:mousePrimary?'先获取鼠标，左右都需实际改变机头航向并移动；仅观察视角不算。'+pause+' 暂停或重练。':'左右转向均需实际改变游戏航向并移动。不要同时按两个方向键；不需要拖动鼠标。'+pause+' 暂停或重练。'};
 if(lesson.step===1)return {info:'2/3 · '+switchKey+' · 切到'+(lesson.view==='cockpit'?'追尾':'座舱')+'视角（'+lesson.switched+' / 2）',
  detail:'切换后再切回原视角。镜头切换不代替飞行操作；两次都需真正切换。'};
 if(lesson.step===2){
  const key=keys.boost||'加力键',observed=lesson.bonus;
  const message=observed?(modern?'松开 '+key+'，等待实际加力自然消退':'松开 '+key+'，等待原短时加速结束'):
    energy?.mode==='active'?'等待当前加力结束，再试一次':(energy?.allowed===false||energy?.kind!=='held'&&energy?.available===false&&energy?.cooldown<=0)?'当前加力不可用 · 在可用空域自主操控':
    energy?.cooldown>0||energy?.requireRelease||energy?.kind==='held'&&!energy?.available?'松开 '+key+'，等加力重新可用':(modern?'按住 ':'按一次 ')+key+'，观察实际加力变化';
  return {info:'3/3 · '+message,detail:'若焦点仍在视角按钮，先回到游戏画布。只观察原游戏加力表和实际移动；不会自动加速或计分。'};
 }
 return {info:'3/3 · 入门操作完成',detail:'可自主再练一次或返回备战。'};
}

export class IslandsFlightControlPractice extends IslandsFlightPractice{
 constructor(options){super(options);this.controlLesson=true;}
 go(mode=this.preferredAirMode){
  if(!super.go(mode))return false;
  this.lesson=createFlightControlLesson();
  return true;
 }
 // This short controls lesson does not include any landing animation.
 requestAirLanding(){return false;}
 airTick(input){
  const before=this.flight.read();
  let packet=null;
  const next={...input,interact:false};
  if(input.airMousePrimary===true&&typeof input.readFlightPointer==='function')next.readFlightPointer=dt=>{packet=input.readFlightPointer(dt);return packet;};
  super.airTick(next);
  this.lesson.observe(before,this.flight.read(),input.airMousePrimary===true?{...input,lessonMouseTurn:packet?.mouseSteer??0}:input,this.readAirBoost());
  if(this.lesson.read().done){this.reason='practice-air-controls-complete';this.setStage('won');}
 }
 clearAirBoostRequest(){
  super.clearAirBoostRequest();
  this.lesson?.restartPartial(this.airBoost?.read());
 }
 pause(){
  if(this.stage==='air')this.lesson?.restartPartial(this.airBoost?.read());
  super.pause();
 }
 report(){return {airDrill:true,controlLesson:true,lesson:this.lesson?.read(),landed:false};}
}
