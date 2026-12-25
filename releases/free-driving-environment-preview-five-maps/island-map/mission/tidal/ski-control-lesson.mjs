// A no-score optional skills lesson. It observes the actual existing 120 Hz
// Rapier body only; it owns no motor, steering, collision, or reward logic.
const angularDifference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const limit=(x,m)=>Math.min(Math.max(0,x),m);
const sample=q=>({x:q.pos.x,z:q.pos.z,yaw:q.yaw});
const STOP_HOLD=36; // .30 game seconds of actual low planar speed.
const safeStop=(q,u)=>u.brake&&!u.gas&&q.reverseReady===true&&q.speed<=.086&&
 q.wetCells>=2&&Math.abs(q.angular.y)<=.25&&Math.abs(q.thrust)<1e-6&&!q.reverse;
export function createSkiControlLesson(initial){
 let step=0,outcome=null,previous=sample(initial),distance=0,stable=0,released=false,
  turnDirection=0,turnStart=0,turnAngle=0,turnDistance=0,dry=0;
 const next=()=>{step++;distance=stable=0;};
 const read=()=>({step,outcome,distance,stable,released,turnAngle,turnDistance,turnDirection});
 function observe(q,u={},strikes=0){
  if(outcome)return read();
  const p=sample(q),dx=p.x-previous.x,dz=p.z-previous.z;
  const forward=dx*(-Math.sin(q.yaw))+dz*(-Math.cos(q.yaw));
  const gas=u.gas===true,brake=u.brake===true,left=!!u.left,right=!!u.right;
  const wet=q.wetCells>=2,prop=q.thrust;
  const was=previous;previous=p;
  // A real contact event (same practice collision classification) or
  // persistent absence of water support ends only this optional lesson.
  // A wrong key by itself never fails the player.
  dry=q.wetCells===0&&q.jetWater<=1e-6?dry+1:0;
  if(strikes>0){outcome='collision';return read();}
  if(dry>=180){outcome='dry';return read();}
  switch(step){
   case 0:
    if(wet&&gas&&!brake&&prop>0&&q.signed>.25)distance+=Math.max(0,forward);
    if(distance>=3&&q.signed>=2.4&&wet&&gas&&!brake)next();
    break;
   case 1:
    stable=safeStop(q,u)?stable+1:0;
    if(stable>=STOP_HOLD)next();
    break;
   case 2:
    if(gas){released=false;distance=0;}
    // Require a real neutral fixed step while stopped, not a held service
    // brake or a display/frame callback. Existing brake intent still owns
    // the reverse bucket and may reject the next press.
    if(!released&&!brake&&!gas&&q.reverseReady&&wet){released=true;distance=0;}
    if(released&&brake&&!gas&&wet&&q.reverse&&prop<0&&q.signed<-.20){
     distance+=Math.max(0,-forward);
     if(distance>=1.2&&q.signed<=-.8)next();
    }
    break;
   case 3: {
    const dir=left===right?0:left?1:-1;
    // Rotation while reversing, unpowered drift, or both steering keys
    // never counts as a forward steering exercise.
    if(gas&&!brake&&wet&&prop>0&&q.signed>=.8&&!(left&&right)){
     if(dir&&turnDirection!==dir){turnDirection=dir;turnStart=was.yaw;turnDistance=0;turnAngle=0;}
     if(!turnDirection)break;
     // Once the actual steering gesture has changed heading, the learner
     // may release the steering key and continue forward, rather than
     // being forced to over-turn just to meet the travel criterion.
     if(dir)turnAngle=Math.max(turnAngle,dir*angularDifference(q.yaw,turnStart));
     turnDistance+=Math.max(0,forward);
     if(turnAngle>=.35&&turnDistance>=1.2&&q.signed>=1.5)next();
    }
    break;}
   case 4:
    stable=safeStop(q,u)?stable+1:0;
    if(stable>=STOP_HOLD){step=5;outcome='complete';}
    break;
  }
  return read();
 }
 return {observe,read};
}
const meters=(x,m)=>limit(x,m).toFixed(1)+'/'+m.toFixed(1)+' u';
export function skiControlLessonCue(a,key){
 const s=a.skiLesson;if(!s)return null;
 const gas=key('gas'),brake=key('brake'),left=key('left'),right=key('right');
 const headings=['起步','刹停','主动倒艇','前进转向','最后停稳'];
 const speed=Math.max(0,a.v)*3.6;
 const instructions=[
  '按 '+gas+' 平稳起步，向前实际行进 3 u。',
  '松开 '+gas+'，按住 '+brake+' 刹停，保持低速停稳约 0.3 秒；不倒艇。',
  s.released?'再长按 '+brake+'，自主倒艇 1.2 u。':'先完全松开 '+brake+'，在艇停稳后再长按；旧的刹车不能自动倒艇。',
  '松开 '+brake+'，按 '+gas+'，用 '+left+' 或 '+right+' 主动转艇艏至少 20°，继续前进 1.2 u。',
  '松开 '+gas+'，按住 '+brake+'，保持停稳约 0.3 秒。',
 ];
 const progress=[meters(s.distance,3),limit(s.stable/120,.3).toFixed(2)+'/0.30 秒',
  meters(s.distance,1.2),Math.min(20,Math.floor(s.turnAngle*180/Math.PI))+'/20° · '+meters(s.turnDistance,1.2),
  limit(s.stable/120,.3).toFixed(2)+'/0.30 秒'];
 return {status:'完成 '+s.step+'/5 · '+(headings[s.step]??'训练完成')+' · 无积分',
  figures:(progress[s.step]??'已达标')+' · 地速 '+speed.toFixed(1)+' km/h',
  hint:instructions[s.step]??'已完成全部五项真实操艇动作。',
  warning:a.practiceSki?.wet===0?'当前艇已离水 · 松开油门，等待水面支撑或暂停再练。':'',critical:true};
}
