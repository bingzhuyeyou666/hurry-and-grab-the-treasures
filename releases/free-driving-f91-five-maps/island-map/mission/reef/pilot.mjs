import {DT,pockets,rings,point,target} from './routes.mjs'
export function pilot(r,o={}){
 let x=0,gas=true,brake=false;
 const s=r.s;
 if(r.stage==='air'&&o.airSignal){const next=rings[r.marks.length];x=next?.lane||0}
 if(r.stage==='land'&&r.branch==='sand'&&o.brake!==false){brake=r.v>r.caution-.28;gas=!brake||r.v<r.caution+.9}
 if(r.stage==='sea'){
  if(r.sea==='reef'&&o.avoid!==false){
   const p=pockets.find(p=>s>=p.a-14&&s<p.d+2);
   if(p)x=-p.side*2.08;
  }
  if(s>450&&o.capture!==false)x=target(r.t).x;
  if(o.beach===true&&s>277&&s<=323)x=-2.85;
 }
 const e=x-r.offset-r.steer*(r.stage==='air'?.137:.082);
 return {gas,brake,left:e<-.10,right:e>.10}
}
export function play(r,o={}){
 r.reset();r.choose(o.air||1);
 let ground=[Infinity,-Infinity],depth=Infinity;
 for(let i=0;i<11500&&!r.done;i++){
  if(r.stage==='apron')r.choose(o.land||2);
  if(r.stage==='dock')r.choose(o.sea||2);
  if(r.land==='sand'&&o.escape!==undefined&&r.s>=o.escape&&r.esc===null&&!r.divert&&r.stage==='land')r.choose(2);
  r.step(pilot(r,o));
  if(r.stage==='land'){
   const gap=r.location.y-point(r.branch,r.s).y;
   ground=[Math.min(ground[0],gap),Math.max(ground[1],gap)]
  }
  if(r.stage==='sea')depth=Math.min(depth,r.depth);
 }
 return {...r.snapshot(),ground,depth}
}

