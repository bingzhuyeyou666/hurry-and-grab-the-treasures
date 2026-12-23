// One optical reaction after the original route has already identified the
// target. A fixed-step observer drives art only; it writes no Race fields.
import {ease,target,decoy} from './routes.mjs'
const snapshots=new WeakMap()
const t0=.205,t1=.445,t2=.835
export const POLAR_LOOKBACK=Object.freeze({revealedAt:377,near:6.6,far:19.5,lateral:2.60,head:1.10,bank:.17,end:t2})
export function observePolarLookback(r){
 const old=snapshots.get(r)
 const st=(!old||r.ticks<old.tick)?{tick:r.ticks,started:null,side:0}:old
 st.tick=r.ticks;snapshots.set(r,st)
 if(st.started!==null||r.stage!=='sea'||r.done||!r.sea||!r.confirmed||r.s<=POLAR_LOOKBACK.revealedAt||!r.location)return
 const f=r.rival?.()??target(r.t,r.token),d=r.illusion?.()??decoy(r.t,r.token),dx=r.location.x-f.x,gap=f.s-r.s
 if(gap<POLAR_LOOKBACK.near||gap>POLAR_LOOKBACK.far||Math.abs(dx)>POLAR_LOOKBACK.lateral||
    Math.abs(r.location.x-d.x)<Math.abs(dx)+.52)return
 st.started=r.t
 st.side=Math.abs(dx)>.12?Math.sign(dx):f.x<0?1:-1
}
export function polarLookback(r,reduce=false){
 const st=snapshots.get(r)
 if(reduce||r.stage!=='sea'||r.done||!r.confirmed||!st||st.started===null)return 0
 const dt=r.t-st.started
 if(dt<0||dt>=t2)return 0
 return st.side*ease(dt/t0)*(1-ease((dt-t1)/(t2-t1)))
}
