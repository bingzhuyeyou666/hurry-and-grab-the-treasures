import {DT,LIMIT,axis,point,target} from './routes.mjs';

// A deliberately abstract, one-use sea hazard. No dynamic Rapier object and no
// changes to hull, capture mesh, land geometry, clock, or route availability.
export const DEPLOY=Object.freeze({start:402,end:411,station:467.5,left:-2.6,right:2.6,warnTicks:270,liveTicks:760,minLeadTime:11.6,minTargetGap:16});
export const HAZARD=Object.freeze({
 barrier:Object.freeze({name:'横梁浮障',halfX:.825,halfZ:.39,slow:.72,glyph:'╫'}),
 pulse:Object.freeze({name:'低光缓流灯',radius:1.02,slow:.65,glyph:'◇'})
});
const hull=Object.freeze({x:.49,z:1.18}); // conservative hull/wake edge padding
const mk=(enabled=false,key='')=>({enabled,phase:'idle',kind:null,side:0,x:0,s:DEPLOY.station,key,marked:0,armed:0,lapsed:0,feedbackTick:-Infinity,contact:null,serial:0});
export const freshIntercept=mk;
export function capable(r){
 const cfg=DEPLOY;
 return r.stage==='sea'&&r.sea==='ocean'&&!r.hit&&r.s>=cfg.start&&r.s<=cfg.end&&
  LIMIT-r.t>=cfg.minLeadTime&&target(r.t).s-cfg.station>=cfg.minTargetGap;
}
function slab(a,b,x,z,hx,hz){
 let lo=0,hi=1;
 for(const [p,q,c,half] of [[a.x,b.x,x,hx],[a.z,b.z,z,hz]]){
  const d=q-p;if(Math.abs(d)<1e-9){if(Math.abs(p-c)>half)return false;continue;}
  const x1=(c-half-p)/d,x2=(c+half-p)/d;
  lo=Math.max(lo,Math.min(x1,x2));hi=Math.min(hi,Math.max(x1,x2));if(hi<lo)return false;
 }
 return true;
}
function ellipse(a,b,x,z,hx,hz){
 const p=(a.x-x)/hx,q=(a.z-z)/hz,u=(b.x-a.x)/hx,v=(b.z-a.z)/hz;
 const t=Math.max(0,Math.min(1,-(p*u+q*v)/Math.max(1e-12,u*u+v*v)));
 return (p+u*t)**2+(q+v*t)**2<=1;
}
export function sweepContact(kind,a,b,x,s){
 const z=-s,config=HAZARD[kind];
 return kind==='barrier'?slab(a,b,x,z,config.halfX+hull.x,config.halfZ+hull.z):
   ellipse(a,b,x,z,config.radius+hull.x,config.radius+hull.z);
}
const sum=key=>Array.from(key||'').reduce((n,c)=>n+c.charCodeAt(0),0);
export function tickIntercept(R,previous){
 const h=R.intercept;if(!h?.enabled||R.stage!=='sea'||R.sea!=='ocean')return;
 if(h.phase==='idle'){
  if(!capable(R)){if(R.s>DEPLOY.end)h.phase='skip';return;}
  h.kind=R.v>=15.25?'barrier':'pulse';
  h.side=Math.abs(R.offset)>.38?Math.sign(R.offset):sum(h.key)%2?1:-1;
  h.x=axis('ocean',h.s)+(h.side<0?DEPLOY.left:DEPLOY.right);
  h.marked=R.ticks;h.phase='warning';h.serial++;
  R.event('intercept-warning',{kind:h.kind,side:h.side,clear:-h.side,station:h.s,v:R.v});return;
 }
 if(h.phase==='warning'){
  if(R.ticks<h.marked+DEPLOY.warnTicks)return;
  // A frame jumped too far, or a prior impact holds this rider in place. Let
  // the hazard fizzle instead of solidifying under them (no timer reroll).
  if(h.s-R.s<14||R.hit||target(R.t).s-h.s<DEPLOY.minTargetGap){h.phase='skip';return;}
  h.phase='live';h.armed=R.ticks;R.event('intercept-ready',{kind:h.kind,side:h.side,station:h.s});return;
 }
 if(h.phase!=='live')return;
 if(R.s>h.s+3.4||R.ticks>h.armed+DEPLOY.liveTicks){
  h.phase='clear';h.feedbackTick=R.ticks;R.event('intercept-clear',{kind:h.kind,side:h.side});return;
 }
 if(!R.hit&&R.v>.60&&sweepContact(h.kind,previous,R.location,h.x,h.s)){
  const speed=R.v;R.v*=HAZARD[h.kind].slow;
  h.contact={before:speed,after:R.v,s:R.s,side:R.offset};h.phase='hit';h.feedbackTick=R.ticks;
  R.event('intercept-hit',{kind:h.kind,side:h.side,before:speed,after:R.v});
 }
}
export function interceptState(R){
 const h=R.intercept;
 if(!h?.enabled)return null;
 const active=R.stage==='sea'&&R.sea==='ocean';
 const phase=active?h.phase:'idle',beat=phase==='warning'?Math.max(0,(DEPLOY.warnTicks-(R.ticks-h.marked))*DT):0;
 return {phase,kind:h.kind,side:h.side,clear:-h.side,x:h.x,s:h.s,serial:h.serial,beat,
  distance:phase==='warning'||phase==='live'?Math.max(0,h.s-R.s):0,
  focus:phase==='warning'?1-beat/(DEPLOY.warnTicks*DT):0,
  result:phase==='hit'||phase==='clear'?R.ticks-h.feedbackTick<=Math.round(1.62/DT)?phase:null:null,
  contact:h.contact};
}
