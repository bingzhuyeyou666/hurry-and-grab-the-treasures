import {DT,rings,arc,advisory,current} from './routes.mjs'
export function pilot(r,o={}){
 let gas=true,brake=false,left=false,right=false,climb=false,descend=false,x=0,y=0;
 const d=r.d,s=r.s;
 if(r.stage==='air'&&o.marks){
  const ring=rings[r.marks.length];
  if(ring){x=ring.lane;y=ring.h}
  else {x=0;y=0}
  climb=y-r.height-r.vertical*.18>.155;descend=y-r.height-r.vertical*.18<-.155
 }
 if(r.stage==='land'&&r.land==='switchback'&&o.brake!==false){
  const v=Math.min(advisory(r.branch,d),advisory(r.branch,d+2.1));brake=r.v>v-.22
 }
 if(r.stage==='sea'){
  if(r.sea==='quiet'&&o.avoid!==false){if(s>218&&s<274)x=-2.42}
  if(r.sea==='rapid'&&o.avoid!==false){
   if(s>238&&s<281)x=3.3;
   if(s>298&&s<342)x=-2.8;
  }
  if(s>392&&o.capture!==false)x=4.12;
  if(r.sea==='rapid'&&o.compensate!==false)x-=r.wind.across*.22
 }
 const e=x-r.offset-r.steer*(r.stage==='air'?.135:.094);
 left=e<-.155;right=e>.155;
 return {gas,brake,left,right,climb,descend}
}
export function play(r,o={}){
 r.reset();r.choose(o.land||2);
 let lo=1e9,high=-1e9,contact=0,frame=null,minYAM=0;
 for(let i=0;i<120*(91)&&!r.done;i++){
  if(r.stage==='dock')r.choose(o.sea||1);
  r.step(pilot(r,o));
  if(r.stage==='land'){
   const err=r.location.y-(o.sample?.(r)||r.location.y);
   if(lo>err){lo=err;frame=r.snapshot()}
   high=Math.max(high,err)
  }
  if(r.collider&&r.hit)r.world.contactPairsWith(r.collider,()=>contact++)
 }
 return {...r.snapshot(),floorError:[lo,high],lowest:frame?.d,contact}
}
