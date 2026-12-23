// Actual parking plane shared by the scene, the rule condition and the
// advisory HUD. This module never writes steering, braking or the chase.
export const ATV_DOCK=Object.freeze({first:237.95,last:240.65,half:1.55,max:3,minCos:.947,band:.07});
// Stable original pickup auto-transfer speed. Both game and read-only cue use it.
export const PICKUP_DOCK_MAX=2.58;
export function atvDockWindow(s,x,y,flat,h,v){
 const d=ATV_DOCK;
 return s>=d.first&&s<=d.last&&Math.abs(x)<=d.half&&
   Math.abs(y-flat)<=d.band&&Math.cos(h)>d.minCos&&v>=-.025;
}
export function atvDockAdvice({s,x,heading,v,edge,hit,pickup=false,realPickup=false}){
 const d=ATV_DOCK;
 if(!Number.isFinite(s)||!Number.isFinite(x)||!Number.isFinite(heading)||!Number.isFinite(v)||
    s<d.first-18||s>d.last+5||edge||hit)return null;
 const nose=Math.cos(heading),distance=d.first-s,speed=Math.max(0,v);
 const limit=pickup?PICKUP_DOCK_MAX:d.max,cap=Math.min(2.65,limit);
 const stopping=Math.max(0,(speed*speed-cap*cap)/(realPickup?20.8:34)); // advisory only; earlier braking for the physical chassis
 const room=stopping+.55+.09*speed;
 // The speedometer rounds to whole km/h: every speed that displays this
 // suggested number is below the same physical transfer threshold.
 const safeKmh=Math.floor(limit*3.6-.5);
 const read={distance,stopping,safeKmh,phase:'approach'};
 if(s>d.last)return {...read,phase:'passed'};
 if(nose<d.minCos||Math.abs(x)>d.half+Math.max(0,distance)*.24)return {...read,phase:'align'};
 if(speed>limit&&distance<=room)return {...read,phase:'brake'};
 if(v>=-.025&&speed<=limit&&distance<=Math.max(3,room))return {...read,phase:'enter'};
 return read;
}
export function atvDockStripes(y){
 const {first,last,half}=ATV_DOCK,w=.085,verts=[];
 function strip(l,r,near,far){
  for(const [x,s] of [[l,near],[r,near],[r,far],[l,near],[r,far],[l,far]])verts.push(x,y,-s);
 }
 strip(-half,-half+w,first,last);strip(half-w,half,first,last);
 strip(-half,half,first,first+w);strip(-half,half,last-w,last);
 return new Float32Array(verts);
}
