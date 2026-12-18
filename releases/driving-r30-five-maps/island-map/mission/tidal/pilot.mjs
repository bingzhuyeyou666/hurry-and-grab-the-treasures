import {DT} from './routes.mjs'
import {ATV} from './atv-course.mjs'
export function pilot(race,mode={}){
 const r=race,s=r.s;
 let aim=0;
 if(r.stage==='air'&&mode.signal)aim=s<-211?0:s<-143?6.4:-5.8;
 if(r.stage==='land'&&mode.land===1&&mode.avoid!==false&&r.options.atvTrial){
  aim=s<53?0:s<105?-.99:s<111?-.94:s<132?(r.landVehicle===ATV||mode.fitATV?-1.21:.96):s<166?.98:0;
  const e=aim-r.offset-r.steer*.107;
  return {gas:r.timeInStage>=(mode.delay||0),left:e<-.038,right:e>.038};
 }
 if(r.stage==='land'&&mode.land===1&&mode.avoid!==false)aim=s<60?0:s<123?-.99:s<170?.99:0;
 if(r.stage==='sea'&&mode.avoid!==false&&r.sea==='lock')aim=s<333?0:s<390?-1.65:0;
 if(r.stage==='sea'&&s>453)aim=3.55;
 if(r.stage==='sea'&&s>453&&r.options.atvTrial)return {gas:true,right:r.offset<3.49,left:r.offset>3.61};
 let err=aim-r.offset-r.steer*(r.stage==='air'?.136:.091)
 return {gas:!(r.stage==='land'&&r.timeInStage<(mode.delay||0)),left:err<-.09,right:err>.09}
}
export function play(r,m){
 r.reset();r.choose(m.land||2);let ymin=9,ymax=-9,minSea=99,maxDv=0,old=null;
 for(let i=0;i<75/DT&&!r.done;i++){
  if(r.stage==='dock')r.choose(m.sea||1);
  r.step(pilot(r,m));
  if(r.stage==='land'){ymin=Math.min(ymin,r.location.y);ymax=Math.max(ymax,r.location.y)}
  if(r.stage==='sea'){minSea=Math.min(minSea,r.location.y)}
  if(old&&old.stage===r.stage)maxDv=Math.max(maxDv,Math.abs(old.s-r.s)/DT);
  old={stage:r.stage,s:r.s};
 }
 return {...r.snapshot(),ymin,ymax,minSea,maxDv}
}

