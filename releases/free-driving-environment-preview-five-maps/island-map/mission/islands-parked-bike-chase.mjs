// View-only adaptation for original White Tower bike chase with the real
// parked models. No world actor, movement, input, camera mode or reward write.
// The old nominal view is identical when its actual lines are clear.
import * as T from 'three';
const lens=new T.PerspectiveCamera(55,1,.025,6200);
const ys=[0,.35,.70,1.05,1.4],xs=[0,-.45,.45,-.90,.90,-1.35,1.35,-1.80,1.80];
const v=()=>new T.Vector3();
export function parkedBikeChase({physical,nominal,aim,eye,look,previous,anchors,heading,weight=1,aspect=16/9,fov=55}){
 if(!physical?.cameraRay||!anchors?.length||!eye||!look)return null;
 const ray=(from,to,sweep=false)=>physical.cameraRay(from,to,sweep);
 const clear=(q,target)=>!anchors.some(a=>ray(q,a))&&!ray(q,target);
 const swept=q=>!previous||!ray(previous,q,true);
 // The caller has already run its original camera easing. Leave that
 // exact result alone whenever both the desired and eased lines are clear.
 if(clear(nominal,aim)&&clear(eye,look)&&swept(eye))return null;
 const from=previous??eye;
 lens.aspect=aspect;lens.fov=fov;lens.updateProjectionMatrix();
 const framed=(q,target)=>{
  lens.position.copy(q);lens.up.set(0,1,0);lens.lookAt(target);lens.updateMatrixWorld(true);
  return anchors.every(a=>{const p=a.clone().project(lens);return p.z>=-1&&p.z<=1&&Math.abs(p.x)<.97&&Math.abs(p.y)<.97;});
 };
 const valid=(q,target)=>clear(q,target)&&swept(q)&&framed(q,target);
 const side=new T.Vector3(Math.cos(heading),0,-Math.sin(heading));
 function choose(q,target){
  if(valid(q,target))return q.clone();
  const options=[];
  for(const y of ys)for(const x of xs){
   if(!x&&!y)continue;
   const p=q.clone().addScaledVector(side,x);p.y+=y;
   options.push({p,score:p.distanceTo(q)+.35*p.distanceTo(from)});
  }
  options.sort((a,b)=>a.score-b.score);
  return options.find(o=>valid(o.p,target))?.p??null;
 }
 const picked=choose(nominal,aim);
 if(!picked)return {eye:valid(from,look)?from.clone():null,unresolved:!valid(from,look)};
 let next=previous?from.clone().lerp(picked,weight):picked;
 if(!valid(next,look)){
  const original=next,safe=choose(original,look);
  if(safe){
   // An offset can be clear but larger than needed for one camera step.
   // Refine the requested interpolation toward the tested real clear
   // point, checking actual line and sweep each time; retain only a
   // confirmed clear value (no monotonic geometry assumption).
   let lo=0,hi=1;
   for(let i=0;i<9;i++){
    const m=(lo+hi)*.5,q=original.clone().lerp(safe,m);
    if(valid(q,look))hi=m;else lo=m;
   }
   const cushion=original.clone().lerp(safe,Math.min(1,hi+.06));
   next=valid(cushion,look)?cushion:original.clone().lerp(safe,hi);
  }else next=null;
 }
 if(!next)return {eye:valid(from,look)?from.clone():null,unresolved:!valid(from,look)};
 return {eye:next,unresolved:false};
}

